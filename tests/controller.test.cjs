// Unit-level harness for the controller. Does not automate a browser or test rendering.
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
let lastDownload = null;
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.value='';this.checked=false;this.textContent='';}
  append(...nodes){this.children.push(...nodes);}
  showModal(){this.open=true;}
  close(){this.open=false;this.onclose?.();}
  focus(){}
  setSelectionRange(start,end){this.selection=[start,end];}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(name,value){this[name]=value;}
  click(){if(this.tag==='a') lastDownload=this;return this.onclick?.();}
}
const nodes = new Map(Array.from(html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g),m=>[m[2],new Element(m[1])]));
const get = id=>nodes.get(id);
globalThis.document = {
  getElementById:get,createElement:tag=>new Element(tag),
  createElementNS:(_,tag)=>new Element(tag),addEventListener(){}
};
const listeners = {};
globalThis.window = {addEventListener(type,handler){listeners[type]=handler;}};
globalThis.confirm = () => true;
const urls = new Map();
let serial = 0;
URL.createObjectURL = b=>{const id=String(serial++);urls.set(id,b);return id;};
URL.revokeObjectURL = k=>urls.delete(k);
const original = setTimeout;
globalThis.setTimeout = (fn,delay,...args)=>delay===30000 ? undefined : original(fn,delay,...args);
for(const m of html.matchAll(/<script defer src="([^"]+)"/g)) require('../'+m[1]);

test('分享文本只包含整理要求，改动后旧结果失效，不能把虚拟与真实材料混用', async()=>{
  assert.ok(get('go').disabled);
  await get('fill').click();
  assert.equal(get('go').disabled,false);
  await get('go').click();
  assert.equal(get('links').children.length,2);
  get('save').click();
  assert.ok(get('share').open);
  assert.equal(get('shareText').textContent,JQL.example);
  get('downloadList').click();
  assert.equal(await urls.get(lastDownload.href).text(),JQL.example);
  get('name').value='核验同学';
  get('name').oninput();
  assert.equal(get('links').children.length,0);
  const choose=get('list').children[0].children[1].children[0];
  choose.files = [new File(['placeholder'],'real.pdf')];
  choose.onchange();
  assert.equal(get('go').disabled,true);
  get('edit').click();
  get('text').value='[新清单]\n申请表';
  get('text').oninput();
  get('apply').click();
  if (get('review')?.open) get('acceptList').click();
  assert.equal(get('go').disabled,true);
  assert.equal(get('list').children.length,1);
  get('reset').click();
});

test('学校切换、生成、设置直博、清空分别使可导出的结果同步变化',async()=>{
  get('schools').click();
  await get('fill').click();
  await get('go').click();
  assert.equal(get('links').children.length,3);
  assert.deepEqual(get('links').children.map(block=>block.children[0].download),['企业管理-模拟同学-报名材料.pdf','企业管理-模拟同学-学术成果.pdf','2027推免生+模拟同学.pdf']);
  get('phd').checked=true;
  get('phd').onchange();
  assert.equal(get('links').children.length,0);
  await get('go').click();
  assert.equal(get('links').children.length,2);
  get('reset').click();
  assert.equal(get('links').children.length,0);
  assert.equal(get('go').disabled,true);
});

test('清单读取期间锁定分享与生成，清空可取消慢读取，旧异常不回填',async()=>{
  get('custom').click();
  await get('fill').click();
  await get('go').click();
  const old = get('links').children.map(block=>block.children[0].href);
  let reject;
  get('load').files=[{name:'slow.txt',size:30,arrayBuffer:()=>new Promise((_,no)=>{reject=no;})}];
  const pending=get('load').onchange();
  assert.ok(get('go').disabled && get('save').disabled && get('inputs').inert);
  assert.equal(get('links').children.length,0);
  assert(old.every(id=>!urls.has(id)));
  get('reset').click();
  reject(new Error('STALE'));
  await pending;
  assert.equal(get('alert').textContent,'');
  assert.equal(get('save').disabled,false);
  assert.equal(get('inputs').inert,false);
  assert.equal(get('name').value,'');
});

test('异步合并结束时若命名已变更，旧结果与链接均不得复活',async()=>{
  await get('fill').click();
  const original=JQL_PDF.assemble;
  let finish;
  JQL_PDF.assemble=()=>new Promise(resolve=>{finish=resolve;});
  try {
    const pending=get('go').click();
    get('name').value='改名';
    get('name').oninput();
    finish([{name:'stale.pdf',bytes:new Uint8Array(5),pages:1,ranges:[]}]);
    await pending;
    assert.equal(get('links').children.length,0);
    assert.equal(get('go').disabled,false);
  } finally { JQL_PDF.assemble=original; }
  get('reset').click();
});

test('切换命名模式保留个人改名，导入不同清单前可取消，清空后不留这些名字',async()=>{
  get('edit').click();
  get('text').value='[自制清单]\n甲';
  get('apply').click();
  get('rename').click();
  const field=get('names').children[1];
  field.value='合成别名';
  field.oninput();
  get('rename').click();
  get('rename').click();
  assert.equal(get('names').children[1].value,'合成别名');
  get('load').files=[new File(['[替换清单]\n乙'],'x.txt')];
  await get('load').onchange();
  assert.ok(get('review').open);
  get('cancelList').click();
  assert.equal(get('text').value,'[自制清单]\n甲');
  assert.equal(get('names').children[1].value,'合成别名');
  assert.equal(get('inputs').inert,false);
  get('reset').click();
  get('rename').click();
  assert.equal(get('names').children[1].value,'自制清单');
});

async function loadList(text) {
  get('load').files=[new File([text],'空白.txt')];
  await get('load').onchange();
}
function selectItem(row,file) {
  const input=get('list').children[row].children[1].children[0];
  input.files=[file];
  input.onchange();
}
function setName(value) {
  get('name').value=value;
  get('name').oninput();
}
async function startList(text) {
  get('reset').click();
  await loadList(text);
  if (get('review')?.open) get('acceptList').click();
}
const initial='[报名]\n报名表\n证明?';

test('分享时提示 rc.1 无法读取的必交尾注，下载名标注版本，正文和说明不泄露本机信息',async()=>{
  for (const [label,incompatible] of [['证明【盖章】?',false],['证明【盖章】',true],
    ['证明［附页］',true],['证明（盖章）',false],['证明【盖章】原本',false]]) {
    const text='[参赛]\n登记表\n'+label;
    await startList(text);
    setName('本机前缀');
    get('save').click();
    assert.equal(get('legacyWarning').hidden,!incompatible);
    assert.match(get('handoff').textContent,/rc\.2.*rc\.1/);
    assert.doesNotMatch(get('handoff').textContent,/证明|登记表|本机前缀|参赛/);
    get('downloadList').click();
    assert.equal(lastDownload.download.includes('请用rc.2或新版'),incompatible);
    assert.equal(await urls.get(lastDownload.href).text(),text);
  }
});

test('新版导入失败后，改名、选件、清空均不能按旧要求生成或转发，须明确恢复',async()=>{
  await startList(initial);
  await get('fill').click();
  await get('go').click();
  const saved=get('links').children[0].children[0].href;
  await loadList('[报名]\n报名表\n证明\n证明');
  assert(!urls.has(saved));
  assert.match(get('listError').textContent,/第 4 行/);
  setName('新批次');
  assert.equal(get('go').disabled,true);
  assert.equal(get('save').disabled,true);
  assert.equal(get('edit').disabled,true);
  assert.match(get('listError').textContent,/第 4 行/);
  assert.match(get('hint').textContent,/清单未导入/);
  get('save').click();
  assert(!get('share').open);
  get('keepList').click();
  assert.equal(get('save').disabled,false);
  assert.equal(get('go').disabled,false);
  assert.equal(get('links').children.length,0);
  await loadList('错误');
  get('reset').click();
  selectItem(0,new File(['fixture'],'表.pdf'));
  setName('其他队');
  assert(get('go').disabled);
  await loadList('[报名]\n报名表\n证明');
  get('acceptList').click();
  assert.equal(get('save').disabled,false);
  assert.equal(get('listError').textContent,'');
  assert.equal(get('progress').textContent,'必交 0 / 2');
});

test('首次选填件失败必须重选或明确跳过，不能因改名被当成主动放弃',async()=>{
  await startList(initial);
  const valid=new File(['fixture'],'有效.pdf');
  selectItem(0,valid); setName('组');
  assert.equal(get('go').disabled,false);
  selectItem(1,new File([],'空.pdf'));
  setName('改名');
  assert(get('go').disabled);
  assert.match(get('hint').textContent,/跳过/);
  get('list').children[1].children[1].children[2].click();
  assert.equal(get('go').disabled,false);
  selectItem(1,new File([],'空.pdf'));
  selectItem(1,valid);
  assert.equal(get('go').disabled,false);
  selectItem(1,new File([],'空.pdf'));
  assert(get('go').disabled);
  get('list').children[1].children[1].children[2].click();
  assert.equal(get('go').disabled,false);
});

test('同正文重导需要决定是否继续原清单，已填命名也受保护，确认重选后旧件和别名均清空',async()=>{
  await startList(initial);
  setName('仅命名');
  await loadList('[复核]\n证明');
  assert(get('review').open);
  get('cancelList').click();
  assert.equal(get('name').value,'仅命名');
  selectItem(0,new File(['fixture'],'合成.pdf'));
  await loadList('【报名】\r\n报名表\r\n证明？');
  assert(get('review').open);
  assert.match(get('reviewTitle').textContent,/相同/);
  get('cancelList').click();
  assert.equal(get('go').disabled,false);
  await loadList(initial);
  get('acceptList').click();
  assert.equal(get('progress').textContent,'必交 0 / 1');
  assert.equal(get('name').value,'');
  assert(get('go').disabled);
  assert.equal(get('links').children.length,0);
});

test('编辑的变更先预览，返回不丢草稿，接受后标记新增和改为必交且清单不带命名',async()=>{
  await startList(initial);
  setName('不可分享');
  get('edit').click();
  const updated='[报名]\n证明\n补件\n报名表';
  get('text').value=updated;
  get('apply').click();
  assert(get('review').open);
  get('cancelList').click();
  assert.equal(get('text').value,updated);
  assert.equal(get('name').value,'不可分享');
  get('apply').click();
  get('acceptList').click();
  assert.equal(get('name').value,'');
  assert.equal(get('progress').textContent,'必交 0 / 3');
  assert.equal(get('changes').hidden,false);
  assert.match(get('changeSummary').textContent,/新增必交.*补件.*改为必交.*证明/);
  get('save').click();
  assert.equal(get('shareText').textContent,updated);
  get('closeShare').click();
});

test('贴入相同或格式等价的文字仍可按批次重选，仅打开编辑器再应用则不丢选件',async()=>{
  for (const text of [initial,'【报名】\n报名表\n证明？']) {
    await startList(initial);
    selectItem(0,new File(['fixture'],'原表.pdf'));
    setName('上次');
    get('edit').click();
    get('apply').click();
    assert(!get('review').open);
    assert.equal(get('progress').textContent,'必交 1 / 1');
    get('edit').click();
    get('text').value=text;
    get('text').oninput();
    get('apply').click();
    assert(get('review').open);
    get('acceptList').click();
    assert.equal(get('progress').textContent,'必交 0 / 1');
    assert.equal(get('name').value,'');
  }
});

test('失败重试后取消替换，继续阻断且不暗示已启用；反向导入无免交承诺',async()=>{
  await startList('[报名]\n报名表\n证明\n补件');
  setName('虚构');
  await loadList('无效');
  await loadList(initial);
  assert(get('review').open);
  assert.match(get('reviewSummary').textContent,/未列出.*补件/);
  get('cancelList').click();
  assert.equal(get('message').textContent,'');
  assert.equal(get('origin').textContent,'原清单');
  assert(get('go').disabled && get('save').disabled);
  get('keepList').click();
  assert.equal(get('save').disabled,false);
});

test('跨组改名副本在明确核对前不显示下载，重新选件后旧确认失效',async()=>{
  await startList('[资格]\n原件\n[评审]\n匿名件');
  const doc=await PDFLib.PDFDocument.create({updateMetadata:false});
  doc.addPage([402,560]);
  const bytes=await doc.save();
  selectItem(0,new File([bytes],'a.pdf'));
  selectItem(1,new File([bytes],'b.pdf'));
  setName('组');
  await get('go').click();
  assert.equal(get('links').children.length,0);
  assert.match(get('message').textContent,/原件.*匿名件.*内容相同/);
  const oldButton=get('message').children.at(-1);
  setName('组二');
  oldButton.click();
  assert.equal(get('links').children.length,0);
  await get('go').click();
  get('message').children.at(-1).click();
  assert.equal(get('links').children.length,2);
  assert.equal(get('links').children[0].children[0].download,'组二-资格.pdf');
});

test('迟到的选择或拖放不能打断读清单，也不能把旧件写回同名新行',async()=>{
  await startList('[甲]\n同名项');
  const row=get('list').children[0];
  const old=row.children[1].children[0];
  old.files=[new File(['old'],'上次.pdf')];
  let complete;
  get('load').files=[{name:'新.txt',size:32,arrayBuffer:()=>new Promise(resolve=>{complete=resolve;})}];
  const pending=get('load').onchange();
  old.onchange();
  assert.equal(get('progress').textContent,'必交 0 / 1');
  complete(new TextEncoder().encode('[乙]\n同名项'));
  await pending;
  assert.equal(get('workspace')['aria-busy'],'false');
  assert.equal(get('inputs').inert,false);
  assert.equal(get('text').value,'[乙]\n同名项');
  old.onchange();
  row.classList={remove(){}};
  row.ondrop({preventDefault(){},dataTransfer:{files:old.files}});
  setName('组');
  assert.equal(get('progress').textContent,'必交 0 / 1');
  assert(get('go').disabled);
});

test('从页面缓存返回后，旧的清单、标签、命名与确认窗均不恢复',async()=>{
  await startList('[自定义]\n旧项');
  setName('原前缀');
  await loadList('[替换]\n新项');
  assert(get('review').open);
  listeners.pagehide();
  listeners.pageshow({persisted:true});
  assert.equal(get('name').value,'');
  assert.equal(get('origin').textContent,'参赛示例');
  assert.equal(get('text').value,JQL.example);
  assert(get('changes').hidden);
  assert(!get('review').open);
  assert.equal(get('reviewRows').children.length,0);
  assert.equal(get('go').disabled,true);
});
