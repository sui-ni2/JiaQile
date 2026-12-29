'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { build } = require('../tools/release.cjs');
const { buildTrial,trialFiles } = require('../tools/trial.cjs');
const { checkTrialPair,trialNote } = require('../trial/check.js');
const { collect,snapshot } = require('../tools/prepare-preview.cjs');
const path = require('node:path');
const { version } = require('../package.json');
const files = trialFiles();
const app = 'JiaQile-'+version+'.html';
const manifest = async () => JSON.parse((await files)['START.html'].match(/const trial = (\{[^\n]+\});/)[1]);
const fixtures = expected => expected.map(d=>new File([Buffer.from(d.data,'base64')],d.name));

test('自助试用按文件名定位下载，不需要按界面颜色猜测',async()=>{
  const start=(await files)['START.html'];
  const step=start.split('点「生成 2 份 PDF」')[1]?.split('</p>')[0];
  assert.ok(step);
  assert.match(step,/两(个|份).*文件名.*下载/);
  assert.doesNotMatch(step,/色|绿字|蓝字/);
});

test('候选快照可独立阅读，Markdown 本地链接与依赖齐全，排除工作记录',()=>{
  const entries = snapshot();
  for (const [key,contents] of Object.entries(entries)) {
    assert(!/(?:^|\/)(?:\.git|\.env[^/]*|work|node_modules|dist|\.npmrc)(?:\/|$)/i.test(key));
    assert(!/\.(?:pdf|zip|log|pem|pfx|sqlite)$/i.test(key));
    if (!key.endsWith('.md')) continue;
    for (const [,dest] of contents.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(?:https?:|#|mailto:)/.test(dest)) continue;
      const target = path.posix.join(path.posix.dirname(key),decodeURIComponent(dest.split('#')[0]));
      assert(Object.hasOwn(entries,target),key+' -> '+target);
    }
  }
  assert(entries['JiaQile/.github/workflows/ci.yml'].includes('tools/check-trial.cjs'));
  assert(entries['JiaQile/docs/PRERELEASE.md'].includes(version));
  for (const file of ['README.md','README.en.md','LICENSE','package-lock.json','tools/prepare-preview.cjs']) {
    assert(Object.hasOwn(entries,'JiaQile/'+file));
  }
});

test('公开规则和虚构场景各有一个可离线阅读的模板，双语入口按意图直达',()=>{
  const entries=snapshot();
  const file=name=>entries['JiaQile/'+name];
  const issues='https://github.com/sui-ni2/JiaQile/issues';
  const template=id=>issues+'/new?template='+id+'.md';
  const doc=file('CONTRIBUTING.md');
  const sections=doc.split('\n## English\n');
  assert.equal(sections.length,2);
  for (const id of ['checklist','scenario']) {
    const name='.github/ISSUE_TEMPLATE/'+id+'.md';
    const content=file(name);
    assert(content,name);
    assert.match(content,/^---\nname: .+\nabout: .+\ntitle: .+\n---\n/);
    assert.match(content,/账号.*公开/);
    assert.match(content,/account.*public/i);
    assert.match(content,/截图/);
    assert.match(content,/screenshots/i);
    assert.equal((content.match(/^- /gm)||[]).length,3);
    for(const section of sections){
      assert(section.includes(']('+template(id)+')'),id);
      assert(section.includes(']('+name+')'),name);
    }
  }
  assert.match(file('.github/ISSUE_TEMPLATE/checklist.md'),/Public URL.*deadline/i);
  assert.doesNotMatch(file('.github/ISSUE_TEMPLATE/scenario.md'),/Public URL/i);
  assert.match(file('.github/ISSUE_TEMPLATE/scenario.md'),/untested.*practice.*automati/i);
  for(const path of ['README.md','README.en.md','docs/COURSE.md']){
    const text=file(path);
    const lines=text.split('\n').filter(l=>l.includes(']('+template('checklist')+')'));
    assert.equal(lines.length,path==='docs/COURSE.md'?2:1,path);
    for(const line of lines){
      assert(line.includes(']('+issues+'?q=is%3Aissue)'));
      assert.match(line,/账号.*公开|account.*public/i);
      assert.match(line,/截图|screenshots/i);
    }
  }
});

test('预发布五项下载与本地审阅件分开，清单覆盖所有交付文件',async()=>{
  const items = await collect();
  const stem = 'JiaQile-'+version;
  const published = [...items.keys()].filter(key=>key.startsWith('assets/')).sort();
  assert.deepEqual(published,[
    stem+'.html',stem+'-offline.zip',stem+'-trial.zip','SHA256SUMS.txt','TRIAL-SHA256.txt'
  ].map(n=>'assets/'+n).sort());
  const hashes = items.get('REVIEW-SHA256.txt').toString('utf8').trim().split('\n');
  assert.equal(hashes.length,items.size-1);
  const checked = new Set();
  for (const row of hashes) {
    const [hash,key] = row.split('  ');
    assert(!checked.has(key) && items.has(key));
    assert.equal(hash,createHash('sha256').update(items.get(key)).digest('hex'));
    checked.add(key);
  }
  assert(items.get('assets/'+stem+'-trial.zip').equals(await buildTrial()));
});

test('独立试用包只含原版、说明、许可和虚构练习件，重复构建一致',async()=>{
  const entries = await files;
  assert.deepEqual(Object.keys(entries).sort(),[
    'START.html',app,'先读我.txt','LICENSE','练习/社团清单.txt','练习/A-72-报名表.pdf',
    '练习/A-13-培训记录.pdf','练习/A-26-活动说明.pdf','补件/A-48-获奖证明.pdf','补件/社团清单-新版.txt'
  ].sort());
  assert.deepEqual(entries[app],build().get(app));
  assert.deepEqual(await buildTrial(),await buildTrial());
  const spec = entries['练习/社团清单.txt'];
  assert.match(spec,/获奖证明\?/);
  assert.equal(entries['补件/社团清单-新版.txt'],spec.replace('获奖证明?','获奖证明'));
  assert(!spec.includes('青禾队'));
});

test('试用页严格限定本地脚本与样式，禁用上传、外部资源和持久存储',async()=>{
  const html = (await files)['START.html'];
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  for (const key of ['default-src','connect-src','form-action','base-uri','object-src']) {
    assert(csp.includes(key+" 'none'"));
  }
  for (const tag of ['script','style']) {
    const blocks = Array.from(html.matchAll(new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>','g')));
    assert.equal(blocks.length,1);
    const hash = createHash('sha256').update(blocks[0][1]).digest('base64');
    assert(csp.includes(tag+"-src 'sha256-"+hash+"'"));
  }
  assert(!/https?:\/\/|unsafe-inline|unsafe-eval|@@[A-Z_]+@@|<form\b|fetch\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|sendBeacon|document\.cookie|clipboard\.read/i.test(html));
  assert(html.includes('href="'+app+'" target="_blank" rel="noopener noreferrer"'));
});

test('只读练习成品，先检查两个文件名及大小，再核对每个字节',async()=>{
  const {first,update} = await manifest();
  assert.deepEqual(first.map(r=>r.name),['青禾队-社团报名.pdf','青禾队-活动审核.pdf']);
  const originals = fixtures(first);
  const revised = fixtures(update);
  assert.equal(await checkTrialPair(originals.toReversed(),first),'');
  assert.equal(await checkTrialPair(revised,update),'');
  assert(await checkTrialPair(originals,update));
  assert(await checkTrialPair(revised,first));
  assert(await checkTrialPair([originals[0],originals[0]],first));
  assert(await checkTrialPair([originals[0]],first));
  const data = Buffer.from(first[0].data,'base64');
  data[Math.floor(data.length/2)] ^= 1;
  assert(await checkTrialPair([new File([data],first[0].name),originals[1]],first));
  const mock = (name,size) => ({name,size,arrayBuffer:()=>assert.fail('Should reject before reading')});
  const initial = mock(first[0].name,first[0].size);
  assert(await checkTrialPair([initial,mock(first[1].name,90000000)],first));
  const err = await checkTrialPair([initial,mock('unrelated.pdf',first[1].size)],first);
  assert(err && !err.includes('unrelated'));
});

test('默认同一目录先报名再补件，四个文件名不同，无须覆盖或去掉浏览器序号',async()=>{
  const {first,update} = await manifest();
  const names = [...first,...update].map(r=>r.name);
  assert.equal(new Set(names).size,4);
  assert.deepEqual(names.slice(2),['青禾队补件-社团报名.pdf','青禾队补件-活动审核.pdf']);
  const stored = new Map();
  for(const round of [first,update]) {
    const saved = fixtures(round).map(f=>{
      const selected = stored.has(f.name) ? new File([f],f.name.replace(/\.pdf$/,' (1).pdf')) : f;
      stored.set(selected.name,selected);
      return selected;
    });
    assert.equal(await checkTrialPair(saved,round),'');
  }
  assert.equal(stored.size,4);
});

test('第二轮仍要严格核对两份成品，错名或混轮不读文件、不输出本机文件名',async()=>{
  const {first,update} = await manifest();
  const unreadable = name=>({name,size:update[1].size,arrayBuffer:()=>assert.fail('An unexpected pair must not be read')});
  for(const name of [first[1].name,'模拟的外部名字.pdf',update[1].name.replace(/\.pdf$/,' (1).pdf')]){
    const message=await checkTrialPair([unreadable(update[0].name),unreadable(name)],update);
    assert.match(message,/青禾队补件/);
    assert(!message.includes(name));
  }
  const pair=fixtures(update);
  const oldBytes=Buffer.from(first[0].data,'base64');
  assert(await checkTrialPair([new File([oldBytes],pair[0].name),pair[1]],update));
  assert.equal(await checkTrialPair(pair.toReversed(),update),'');
});

test('两次核对的答案页数分别为 3+3 与 4+3，第二份只改文件名',async()=>{
  const {first,update} = await manifest();
  assert.notEqual(first[1].name,update[1].name);
  assert.deepEqual({...first[1],name:update[1].name},update[1]);
  for (const [i,d] of [...first,...update].entries()) {
    const data = Buffer.from(d.data,'base64');
    assert.equal(data.length,d.size);
    const pdf = await PDFLib.PDFDocument.load(data,{updateMetadata:false});
    assert.equal(pdf.getPageCount(),[3,3,4,3][i]);
  }
});

test('自愿反馈只有固定选项，允许未完成和退出，不接受未定义的值',()=>{
  assert.equal(trialNote(version,'first','','choose',''),'');
  assert.equal(trialNote(version,'first','done','',''),'');
  assert.match(trialNote(version,'update','stuck','generate','unknown'),/遇到问题没完成/);
  assert.match(trialNote(version,'first','quit','open',''),/中途退出/);
  assert.equal(trialNote(version,'first','done','verify','right'),
    '交齐了 '+version+' · 自助练习\n任务　初次报名\n结果　已完成并核对\n关注步骤　核对成品\n首次结果　名称和内容都正确');
  for (const key of ['__proto__','constructor','toString','unrelated.pdf','x\nabc',null,{},undefined]) {
    assert.equal(trialNote(version,'first',key,'other',''),'');
    assert.equal(trialNote(version,'first','done','other',key),'');
  }
});
