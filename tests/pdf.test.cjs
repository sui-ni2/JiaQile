'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const bundled = path.join(__dirname, '../vendor/pdf-lib.js');
const library = fs.existsSync(bundled) ? require(bundled) : require('pdf-lib');
globalThis.PDFLib ??= library;
require('../pdf.js');
const { PDFDocument, PDFName, PDFRef } = globalThis.PDFLib;
const { assemble } = globalThis.JQL_PDF;

async function sample(widths, edit = () => {}, useObjectStreams = true) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  for (const width of widths) {
    const page = doc.addPage([width, 400]);
    page.drawRectangle({ x: 10, y: 10, width: 50, height: 50 });
  }
  edit(doc);
  return doc.save({ useObjectStreams, addDefaultPage: false, updateFieldAppearances: false });
}

function file(name, bytes, onRead = () => {}) {
  return Object.freeze({
    name, size: bytes.length,
    async arrayBuffer() {
      onRead();
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    }
  });
}

const single = [{ name: '材料.pdf', keys: ['a'] }];
const mergeOne = bytes => assemble(single, new Map([['a', file('原件.pdf', bytes)]]));

test('练习成品即使改名也不能当作正式原件，普通输出仍可再次使用', async () => {
  const files = new Map([['a',file('source.pdf',await sample([300]))]]);
  const [normal] = await assemble(single,files);
  assert.equal((await mergeOne(normal.bytes))[0].pages,1);
  const [marked] = await assemble(single,files,{practice:true});
  await assert.rejects(mergeOne(marked.bytes),{ materialKey:'a', message:/练习/ });
});

test('取消合并后不再读取下一份材料，不返回部分结果', async () => {
  const stop = new AbortController();
  let reads = 0;
  const files = new Map([
    ['one',file('one.pdf',await sample([200]),()=>reads++)],
    ['two',file('two.pdf',await sample([210]),()=>reads++)],
  ]);
  const jobs = [{name:'A.pdf',keys:['one']},{name:'B.pdf',keys:['two']}];
  const progress = [];
  const options = {
    signal:stop.signal,
    onProgress(done,total) { progress.push([done,total]); if (done === 1) stop.abort(); }
  };
  await assert.rejects(assemble(jobs,files,options),{name:'AbortError'});
  assert.deepEqual(progress,[[0,2],[1,2]]);
  assert.equal(reads,1);
  await assert.rejects(assemble(jobs,files,options),{name:'AbortError'});
  assert.equal(reads,1);
});

test('清空时正在读取的旧原件不会继续解析，恢复后可正常重试', async () => {
  const stop = new AbortController();
  const cancelled = file('old.pdf',Buffer.from('unreadable'),()=>stop.abort());
  await assert.rejects(assemble(single,new Map([['a',cancelled]]),{signal:stop.signal}),{name:'AbortError'});
  const [valid] = await mergeOne(await sample([200]));
  assert.equal(valid.pages,1);
});

test('按清单顺序输出多份材料，保留页序和内容，无封面，不读取无关文件', async () => {
  const id = await sample([111, 112]);
  const student = await sample([220], undefined, false);
  const original = id.slice();
  let otherReads = 0;
  const files = new Map([
    ['student', file('学籍.pdf', student)],
    ['unrelated', file('不应读取.pdf', id, () => otherReads++)],
    ['id', file('身份证.pdf', id)]
  ]);
  const plan = [
    { name: '甲校.pdf', keys: ['id', 'student'] },
    { name: '乙校.PDF', keys: ['student'] }
  ];
  const result = await assemble(plan, files);
  assert.deepEqual(result.map(r => [r.name, r.pages]), [['甲校.pdf', 3], ['乙校.PDF', 1]]);
  for (const [i, item] of result.entries()) {
    assert.ok(item.bytes instanceof Uint8Array);
    const restored = await PDFDocument.load(item.bytes);
    assert.deepEqual(restored.getPages().map(p => p.getWidth()), i ? [220] : [111, 112, 220]);
    assert.ok(restored.getPages().every(p => p.node.Contents()));
  }
  assert.equal(otherReads, 0);
  assert.deepEqual(original, id);
});

test('缺件、重名、空清单、路径和超限在读取前拒绝', async () => {
  let reads = 0;
  const fake = size => ({ name: '样本.pdf', size, async arrayBuffer() { reads++; } });
  const files = new Map([['a', fake(100)]]);
  await assert.rejects(assemble([], files), /选择/);
  await assert.rejects(assemble([...single, { name: '第二份.pdf', keys: ['bad'] }], files), /缺少/);
  await assert.rejects(assemble([...single, ...single], files), /重名/);
  await assert.rejects(assemble([{ name: '空.pdf', keys: [] }], files), /没有/);
  await assert.rejects(assemble([{ name: '../a.pdf', keys: ['a'] }], files), /文件名/);
  await assert.rejects(assemble(single, new Map([['a', fake(0)]])), /为空/);
  await assert.rejects(assemble(single, new Map([['a', fake(31 * 1024 ** 2)]])), /30 MiB/);
  const keys = Array.from({ length: 41 }, (_, i) => String(i));
  const many = new Map(keys.map(k => [k, fake(100)]));
  await assert.rejects(assemble([{ name: 'a.pdf', keys }], many), /40 份/);
  const large = new Map(keys.slice(0, 3).map(k => [k, fake(28 * 1024 ** 2)]));
  await assert.rejects(assemble([{ name: 'a.pdf', keys: [...large.keys()] }], large), /80 MiB/);
  assert.equal(reads, 0);
});

test('同一输出中拒绝重复的键、文件和改名副本', async () => {
  const bytes = await sample([100]);
  const original = file('a.pdf', bytes);
  const files = new Map([['a', original], ['alias', original], ['copy', file('copy.pdf', bytes.slice())]]);
  for (const key of files.keys()) {
    await assert.rejects(assemble([{ name: '结果.pdf', keys: ['a', key] }], files), /重复/);
  }
});

test('跨组同内容但标签不同需复核，共用标签不重复提示，结果不嵌入提示内容', async () => {
  const data = await sample([310,311]);
  let reads=0;
  const original=file('源件.pdf',data,()=>reads++);
  const copy=file('另一版.pdf',data.slice(),()=>reads++);
  const plan = [
    {name:'资格.pdf',keys:['原件']},
    {name:'审核.pdf',keys:['匿名件']},
    {name:'留存.pdf',keys:['原件']}
  ];
  const inputs=new Map([['原件',original],['匿名件',copy]]);
  const results=await assemble(plan,inputs);
  assert.equal(reads,2);
  assert.deepEqual(results.flatMap(row=>row.sameInputs),[['原件','匿名件']]);
  assert.ok(results.every(r=>Buffer.from(r.bytes).equals(results[0].bytes)));
  const shared=await assemble([plan[0],plan[2]],inputs);
  assert.deepEqual(shared.flatMap(row=>row.sameInputs),[]);
  assert.equal(reads,3);
  inputs.set('匿名件',original);
  assert.deepEqual((await assemble(plan,inputs)).flatMap(row=>row.sameInputs),[['原件','匿名件']]);
  assert.equal(reads,4);
});

test('跨组同名同大小但内容不同不预警，只按实际选择的字节比较',async()=>{
  const a=await sample([200],undefined,false), b=await sample([201],undefined,false);
  assert.equal(a.length,b.length);
  const results=await assemble([{name:'甲.pdf',keys:['a']},{name:'乙.pdf',keys:['b']}],
    new Map([['a',file('材料.pdf',a)],['b',file('材料.pdf',b)]]));
  assert.deepEqual(results.flatMap(row=>row.sameInputs),[]);
});

test('同名、同大小的两份扫描件内容不同时均保留', async () => {
  const first = await sample([100], undefined, false);
  const second = await sample([101], undefined, false);
  assert.equal(first.length, second.length);
  const files = new Map([['a', file('扫描件.pdf', first)], ['b', file('扫描件.pdf', second)]]);
  const [result] = await assemble([{ name: '结果.pdf', keys: ['a', 'b'] }], files);
  const restored = await PDFDocument.load(result.bytes);
  assert.deepEqual(restored.getPages().map(page => page.getWidth()), [100, 101]);
});

test('拒绝非 PDF、截断、缺页、空文档与页数超限', async () => {
  await assert.rejects(mergeOne(new Uint8Array([42, 1])), /原件.pdf.*损坏/);
  await assert.rejects(mergeOne((await sample([100])).slice(0, -12)), /不完整/);
  await assert.rejects(mergeOne(await sample([])), /页面/);
  const broken = await sample([100], d => d.getPage(0).node.set(PDFName.of('Contents'), PDFRef.of(999)));
  await assert.rejects(mergeOne(broken), /损坏/);
  await assert.rejects(mergeOne(await sample(Array(301).fill(100))), /300 页/);
});

test('拒绝加密标记、数字签名、交互表单、附件和活动脚本', async () => {
  const encrypted = await sample([100], d => {
    d.context.trailerInfo.Encrypt = d.context.register(d.context.obj({ Filter: 'Standard' }));
  }, false);
  await assert.rejects(mergeOne(encrypted), /加密/);
  const signed = await sample([100], d => {
    const signature = d.context.obj({ Type: 'Sig', ByteRange: [0, 10, 22, 33] });
    d.catalog.set(PDFName.of('Perms'), d.context.obj({ DocMDP: signature }));
  });
  await assert.rejects(mergeOne(signed), /数字签名/);
  await assert.rejects(mergeOne(await sample([100], d => d.getForm().createTextField('name'))), /交互表单/);
  await assert.rejects(mergeOne(await sample([100], d => {
    d.catalog.set(PDFName.of('Collection'), d.context.obj({}));
  })), /附件/);
  await assert.rejects(mergeOne(await sample([100], d => d.addJavaScript('empty', ''))), /交互动作/);
});

test('共用材料只读一次，每份输出的实际页码从 1 开始，跨次生成不缓存', async () => {
  let reads = 0;
  const shared = file('shared.pdf', await sample([110, 111]), () => reads++);
  const files = new Map([
    ['shared', shared],
    ['first', file('front.pdf', await sample([210]))],
    ['last', file('last.pdf', await sample([310, 311, 312]))]
  ]);
  const jobs = [
    { name: '甲.pdf', keys: ['first', 'shared'] },
    { name: '乙.pdf', keys: ['shared', 'last'] }
  ];
  const results = await assemble(jobs, files);
  assert.equal(reads, 1);
  assert.deepEqual(results.map(r => r.ranges), [
    [{ key: 'first', start: 1, end: 1 }, { key: 'shared', start: 2, end: 3 }],
    [{ key: 'shared', start: 1, end: 2 }, { key: 'last', start: 3, end: 5 }]
  ]);
  const ordered = [[210, 110, 111], [110, 111, 310, 311, 312]];
  for (const [index, result] of results.entries()) {
    const restored = await PDFDocument.load(result.bytes);
    assert.deepEqual(restored.getPages().map(p => p.getWidth()), ordered[index]);
  }
  await assemble(jobs, files);
  assert.equal(reads, 2);
});

test('共用材料按次数累计总字节与总页数，允许正好 300 页', async () => {
  let reads = 0;
  const jobs = [1, 2, 3].map(i => ({ name: i + '.pdf', keys: ['shared'] }));
  const shared = file('repeated.pdf', await sample(Array(100).fill(100)), () => reads++);
  const files = new Map([['shared', { ...shared, size: 27 * 1024 ** 2 }]]);
  await assert.rejects(assemble(jobs, files), { materialKey: 'shared', message: /80 MiB/ });
  assert.equal(reads, 0);
  files.set('shared', shared);
  assert.deepEqual((await assemble(jobs, files)).map(r => r.pages), [100, 100, 100]);
  files.set('extra', file('extra.pdf', await sample([120])));
  await assert.rejects(assemble([...jobs, { name: '4.pdf', keys: ['extra'] }], files),
    { materialKey: 'extra', message: /300 页/ });
});

test('报错标明具体材料，文件已移动时给出重选建议且不暴露系统错误', async () => {
  const data = await sample([100]);
  const first = file('first.pdf', data);
  const files = new Map([['first', first]]);
  const jobs = [{ name: 'out.pdf', keys: ['first', 'bad'] }];
  const fails = message => assert.rejects(assemble(jobs, files), { materialKey: 'bad', message });
  await fails(/缺少/);
  files.set('bad', first);
  await fails(/重复/);
  files.set('bad', file('copy.pdf', data.slice()));
  await fails(/重复/);
  files.set('bad', file('empty.pdf', new Uint8Array()));
  await fails(/为空/);
  files.set('bad', file('cut.pdf', data.slice(0, -12)));
  await fails(/不完整/);
  files.set('bad', file('moved.pdf', data, () => {
    throw new DOMException('PRIVATE_PATH_MARKER', 'NotReadableError');
  }));
  await assert.rejects(assemble(jobs, files), error => {
    assert.equal(error.materialKey, 'bad');
    assert.match(error.message, /重新选择/);
    assert.doesNotMatch(error.message, /PRIVATE_PATH_MARKER/);
    return true;
  });
});

test('普通页保留旋转与裁切，材料键名、源文件名及文档作者不会写入新文件', async () => {
  const data = await sample([300], doc => {
    doc.setAuthor('Synthetic Author');
    doc.setTitle('Synthetic Title');
    const page = doc.getPage(0);
    page.setRotation(PDFLib.degrees(90));
    page.setCropBox(5, 7, 280, 380);
  });
  const [result] = await assemble([{ name: 'result.pdf', keys: ['local-label-only'] }],
    new Map([['local-label-only', file('local-file-only.pdf', data)]]));
  const restored = await PDFDocument.load(result.bytes, { updateMetadata: false });
  assert.equal(restored.getPage(0).getRotation().angle, 90);
  assert.deepEqual(restored.getPage(0).getCropBox(), { x: 5, y: 7, width: 280, height: 380 });
  assert.equal(restored.getAuthor(), undefined);
  assert.equal(restored.getTitle(), undefined);
  const plain = await restored.save({ useObjectStreams: false });
  assert.doesNotMatch(Buffer.from(plain).toString('latin1'), /local-label-only|local-file-only/);
});

test('空表单壳和已扁平化的静态页面可合并，交互域和签名仍拒绝', async () => {
  const blank = await sample([200], doc => doc.getForm());
  const flattened = await sample([200], doc => {
    const form = doc.getForm();
    const text = form.createTextField('Synthetic');
    text.setText('SAMPLE');
    text.addToPage(doc.getPage(0), { x: 20, y: 92, width: 120, height: 25 });
    form.flatten();
  });
  for (const data of [blank, flattened]) {
    const [result] = await mergeOne(data);
    const restored = await PDFDocument.load(result.bytes);
    assert.equal(restored.getPageCount(), 1);
    assert.equal(restored.catalog.has(PDFName.of('AcroForm')), false);
    const annotations = restored.getPage(0).node.Annots();
    assert.equal(annotations?.size() ?? 0, 0, '已移除的表单部件不能残留无效引用');
  }
  for (const edit of [
    d => d.catalog.set(PDFName.of('AcroForm'), d.context.obj({ Fields: [], XFA: [] })),
    d => d.getPage(0).node.set(PDFName.of('Annots'), d.context.obj([{ Subtype: 'Widget' }])),
    d => d.catalog.set(PDFName.of('AcroForm'), d.context.obj({ Fields: [PDFRef.of(900)] }))
  ]) {
    await assert.rejects(mergeOne(await sample([200], edit)), /交互表单/);
  }
  await assert.rejects(mergeOne(await sample([200], d => {
    d.catalog.set(PDFName.of('AcroForm'), d.context.obj({ Fields: [{ FT: 'Sig' }] }));
  })), /数字签名/);
  await assert.rejects(mergeOne(await sample([200], d => {
    d.catalog.set(PDFName.of('AcroForm'), d.context.obj({ Fields: [], SigFlags: 3 }));
  })), /数字签名/);
});

test('去掉无效批注引用时仍保留同页有效的普通批注', async () => {
  const source = await sample([200], d => {
    const note = d.context.register(d.context.obj({ Type: 'Annot', Subtype: 'Text', Rect: [0, 0, 10, 10] }));
    d.getPage(0).node.set(PDFName.of('Annots'), d.context.obj([PDFRef.of(777), note, PDFRef.of(888)]));
  });
  const [result] = await mergeOne(source);
  const restored = await PDFDocument.load(result.bytes);
  const annotations = restored.getPage(0).node.Annots();
  assert.equal(annotations.size(), 1);
  assert.equal(annotations.lookup(0).lookup(PDFName.of('Subtype')).decodeText(), 'Text');
});

test('拦截不可见的裁切区域、文件附件批注与页面自动动作', async () => {
  for (const x of [0, 400]) {
    await assert.rejects(mergeOne(await sample([200], d => d.getPage(0).setCropBox(x, 0, x ? 50 : 0, 50))), /裁切/);
  }
  await assert.rejects(mergeOne(await sample([200], d => {
    d.getPage(0).node.set(PDFName.of('Annots'), d.context.obj([{ Subtype: 'FileAttachment' }]));
  })), /附件/);
  await assert.rejects(mergeOne(await sample([200], d => {
    d.getPage(0).node.set(PDFName.of('AA'), d.context.obj({ O: { S: 'Named', N: 'NextPage' } }));
  })), /交互动作/);
});

test('裁切框可用对角线的任一端作为起点，不改写正常显示的页面', async () => {
  const data = await sample([200], d => d.getPage(0).setCropBox(170, 350, -160, -340));
  const [result] = await mergeOne(data);
  const restored = await PDFDocument.load(result.bytes);
  assert.deepEqual(restored.getPage(0).getCropBox(), { x: 170, y: 350, width: -160, height: -340 });
});

test('跨平台可能失效的输出名在读取前拒绝', async () => {
  let reads = 0;
  const files = new Map([['a', file('source.pdf', await sample([200]), () => reads++)]]);
  for (const name of ['NUL.pdf', 'con.test.pdf', 'a\u202eb.pdf', 'a\u200bb.pdf', 'a\u007fb.pdf', '文'.repeat(84) + '.pdf']) {
    await assert.rejects(assemble([{ name, keys: ['a'] }], files), /文件名/);
  }
  assert.equal(reads, 0);
});
