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
  // Setting textContent removes old action buttons in the browser.
  get textContent(){return this.text;}
  set textContent(value){this.children.length=0;this.text=value;}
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
get('appVersion').textContent='交齐了 '+require('../package.json').version;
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

async function markedSheet(n) {
  const doc=await PDFLib.PDFDocument.create({updateMetadata:false});
  doc.addPage([380+n,571]);
  return new File([await doc.save()],'sheet-'+n+'.pdf');
}

test('实名匿名组同名项即使一处可选也需核对，修改前缀后旧按钮不能放行',async()=>{
  await startList('[实名版]\n封面\n报告\n[匿名版]\n封面?\n匿名报告');
  assert.match(get('prefixTip').textContent,/匿名/);
  get('save').click();
  assert(!get('sharedWarning').hidden);
  assert.match(get('sharedRows').children[0].textContent,/匿名.*共用/);
  assert.doesNotMatch(get('handoff').textContent,/封面|匿名报告/);
  get('closeShare').click();
  for(let i=0;i<3;i++)selectItem(i,await markedSheet(i));
  setName('样本甲');
  await get('go').click();
  assert.equal(get('links').children.length,0);
  assert.match(get('message').textContent,/匿名.*共用.*封面/);
  assert.match(get('message').textContent,/前缀/);
  assert.doesNotMatch(get('message').textContent,/样本甲/);
  const stale=get('message').children.at(-1);
  setName('样本乙');stale.click();assert.equal(get('links').children.length,0);
  await get('go').click();
  const controls=get('message').children;
  const old=controls.at(-1);
  controls.find(b=>b.textContent.includes('编辑清单')).click();
  assert.equal(get('editor').hidden,false);
  old.click();assert.equal(get('links').children.length,0);
  get('cancelEdit').click();
});

test('按通知核对脱敏版，页和文件名都不代改，原核对按钮在选件变化后失效',async()=>{
  const list='[非脱敏版]\n封面\n\n[项目报告（脱敏版）]\n封面';
  await startList(list);
  assert.match(get('prefixTip').textContent,/脱敏.*共用/);
  get('save').click();
  assert.match(get('sharedRows').children[0].textContent,/脱敏.*共用/);
  assert.equal(get('shareText').textContent,list);
  get('closeShare').click();
  selectItem(0,await markedSheet(1));setName('练习编号');
  await get('go').click();
  assert.equal(get('links').children.length,0);
  const msg=get('message').textContent;
  assert.match(msg,/共用.*封面.*前缀/);
  assert.match(msg,/按通知/);assert.match(msg,/脱敏/);
  assert.doesNotMatch(msg,/匿名件|练习编号|已脱敏/);
  const allow=get('message').children.at(-1);
  selectItem(0,await markedSheet(2));allow.click();
  assert.equal(get('links').children.length,0);
  await get('go').click();get('message').children.at(-1).click();
  assert.equal(get('links').children.length,2);
  assert.equal(get('links').children[1].children[0].download,'练习编号-项目报告（脱敏版）.pdf');
  await startList(list);await get('fill').click();await get('go').click();
  assert.equal(get('links').children.length,2);
});

test('原件、匿名、脱敏三组中只指出实际共用同一页的文件序号',async()=>{
  for (const owner of [2,3]){
    const a=owner===2?'封面':'独立稿',b=owner===3?'封面':'独立稿';
    await startList('[原件]\n封面\n[匿名版]\n'+a+'\n[2-脱敏版（保留学生姓名）]\n'+b);
    assert.doesNotMatch(get('prefixTip').textContent,/匿名件和脱敏版涉及/);
    selectItem(0,await markedSheet(1));selectItem(1,await markedSheet(2));
    get('rename').click();await get('go').click();
    assert.equal(get('links').children.length,0);
    assert(get('message').textContent.includes('第 1、'+owner+' 份共用「封面」'));
    assert.doesNotMatch(get('message').textContent,/独立稿|前缀/);
  }
});

test('给预填文件名加序号或调换位置仍提醒，只改掉对应片段后可下载',async()=>{
  for(const title of ['匿名版','脱敏版']){
    await startList('[原件]\n原表\n['+title+']\n另一版');
    selectItem(0,await markedSheet(1));selectItem(1,await markedSheet(2));
    setName('青禾队');get('rename').click();
    const name=get('names').children[3];
    for(const value of ['02-'+name.value,title+'（青禾队）']){
      name.value=value;name.oninput();await get('go').click();
      assert.equal(get('links').children.length,0);
      assert.match(get('message').textContent,/前缀/);
      assert.doesNotMatch(get('message').textContent,/青禾队|共用/);
    }
    name.value='02-'+title;name.oninput();await get('go').click();
    assert.equal(get('links').children.length,2);
  }
});

test('逐份命名仍保留实名前缀时定位匿名件改名，改掉后直接下载',async()=>{
  await startList('[实名版]\n原表\n[匿名版]\n匿名表');
  selectItem(0,await markedSheet(1));selectItem(1,await markedSheet(2));
  setName('小队');get('rename').click();await get('go').click();
  assert.equal(get('links').children.length,0);
  assert.match(get('message').textContent,/匿名.*前缀/);
  assert.doesNotMatch(get('message').textContent,/共用/);
  get('message').children.find(b=>b.textContent.includes('修改文件名')).click();
  const input=get('names').children[3];assert.equal(input.value,'小队-匿名版');
  input.value='复核稿';input.oninput();
  await get('go').click();
  assert.equal(get('links').children.length,2);
  assert.equal(get('links').children[1].children[0].download,'复核稿.pdf');
});

test('只有一份匿名件也检查前缀，资格材料组的共用项不能漏过',async()=>{
  await startList('[盲审稿（请勿署名）]\n论文');
  selectItem(0,await markedSheet(3));setName('练习组');await get('go').click();
  assert.match(get('message').textContent,/前缀/);
  assert.equal(get('links').children.length,0);
  await startList('[资格材料]\n论文\n[匿名评审]\n论文');
  selectItem(0,await markedSheet(1));get('rename').click();await get('go').click();
  assert.match(get('message').textContent,/共用.*论文/);
  assert.equal(get('links').children.length,0);
});

test('未选的共用选填不拦截，补选后拦截，只有一次有效的明确确认',async()=>{
  await startList('[实名版]\n实名正文\n附页?\n[匿名版]\n匿名正文\n附页?');
  selectItem(0,await markedSheet(1));selectItem(2,await markedSheet(2));
  get('rename').click();await get('go').click();
  assert.equal(get('links').children.length,2);
  selectItem(1,await markedSheet(3));await get('go').click();
  assert.equal(get('links').children.length,0);
  assert.match(get('message').textContent,/共用.*附页/);
  const allow=get('message').children.at(-1);
  allow.click();allow.click();
  assert.equal(get('links').children.length,2);
  selectItem(1,await markedSheet(4));allow.click();
  assert.equal(get('links').children.length,0);
});

test('同名跨版本共用和不同标签同内容合并核对，普通共用与内置模拟保持原流程',async()=>{
  await startList('[实名版]\n封面\n作品\n[匿名版]\n封面\n匿名作品');
  const copy=await markedSheet(2);
  selectItem(0,await markedSheet(1));selectItem(1,copy);selectItem(2,new File([await copy.arrayBuffer()],'copy.pdf'));
  setName('演练');await get('go').click();
  assert.equal(get('links').children.length,0);
  assert.match(get('message').textContent,/共用/);
  assert.match(get('message').textContent,/内容相同/);
  assert.match(get('message').textContent,/前缀/);
  await startList('[实名版]\n稿件\n[匿名版]\n稿件');
  await get('fill').click();await get('go').click();
  assert.equal(get('links').children.length,2);
  await startList('[报名]\n材料\n[复核]\n材料');
  selectItem(0,await markedSheet(3));setName('合成');await get('go').click();
  assert.equal(get('links').children.length,2);
  assert.doesNotMatch(get('prefixTip').textContent,/匿名/);
});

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

async function syntheticItem(row,width) {
  const doc=await PDFLib.PDFDocument.create({updateMetadata:false});
  doc.addPage([width,530]);
  selectItem(row,new File([await doc.save()],'模拟-'+width+'.pdf'));
}
function renameOutput(index,value) {
  const input=get('names').children[2*index+1];
  input.value=value;
  input.oninput();
}
async function outputs() {
  assert.equal(get('go').disabled,false);
  await get('go').click();
  return Promise.all(get('links').children.map(async block=>{
    const link=block.children[0];
    const doc=await PDFLib.PDFDocument.load(await urls.get(link.href).arrayBuffer());
    return [link.download,doc.getPages().map(p=>p.getWidth())];
  }));
}

test('换队后改第二份名，第一份不得带旧队名，文件内容与命名一起核实',async()=>{
  await startList('[报名]\n报名表\n[复核]\n复核表');
  setName('甲队');
  await syntheticItem(0,300);
  await syntheticItem(1,310);
  get('rename').click();
  renameOutput(0,'甲队-正式报名');
  assert.deepEqual(await outputs(),[['甲队-正式报名.pdf',[300]],['甲队-复核.pdf',[310]]]);
  get('rename').click();
  setName('乙队');
  await syntheticItem(0,450);
  await syntheticItem(1,460);
  assert.deepEqual(await outputs(),[['乙队-报名.pdf',[450]],['乙队-复核.pdf',[460]]]);
  get('rename').click();
  renameOutput(1,'乙队-复核资料');
  assert.deepEqual(await outputs(),[['乙队-报名.pdf',[450]],['乙队-复核资料.pdf',[460]]]);
  get('rename').click();
  setName('甲队');
  get('rename').click();
  assert.deepEqual(get('names').children.filter(e=>e.tag==='input').map(e=>e.value),['甲队-报名','甲队-复核']);
});

test('未生成直接换前缀与还原默认名，临时输入后撤销不丢同前缀别名',async()=>{
  await startList('[报名]\n报名表\n[复核]\n复核表');
  setName('é队');
  get('rename').click();
  renameOutput(0,'保留');
  renameOutput(1,'改后撤销');
  renameOutput(1,'é队-复核');
  get('rename').click();
  setName('临时');
  setName(' e\u0301队 ');
  get('rename').click();
  assert.equal(get('names').children[1].value,'保留');
  get('rename').click();
  setName('乙队');
  get('rename').click();
  assert.deepEqual(get('names').children.filter(e=>e.tag==='input').map(e=>e.value),['乙队-报名','乙队-复核']);
  get('rename').click();
  assert.equal(get('prefixTip').textContent,'');
});

test('新前缀生成成功后即使再填回旧前缀也不自动恢复别名',async()=>{
  await startList('[报名]\n表');
  await syntheticItem(0,305);
  setName('甲队');
  get('rename').click();
  renameOutput(0,'上次的名称');
  get('rename').click();
  setName('乙队');
  assert.deepEqual(await outputs(),[['乙队-报名.pdf',[305]]]);
  setName('甲队');
  get('rename').click();
  assert.equal(get('names').children[1].value,'甲队-报名');
});

function previewItems(group) {
  const order=get('status').children[0].children[group].children[1];
  return order.children.filter(e=>e.className!=='arrow').map(e=>e.textContent);
}

test('选填处因其他组必交而同步加入，替换前、应用后与实际共用页相符',async()=>{
  const base='[资格复核]\n参赛表\n在读证明\n[评审]\n作品\n在读证明';
  await startList(base);
  setName('合成组');
  await loadList(base+'?');
  assert(get('review').open);
  const summary=get('reviewSummary').textContent;
  const detail=get('reviewRows').children.map(row=>row.textContent).join('\n');
  get('acceptList').click();
  assert.match(previewItems(1)[1],/在读证明.*同步加入/);
  assert.doesNotMatch(previewItems(1)[1],/跳过/);
  assert.match(summary,/同步加入.*在读证明/);
  assert.match(detail,/在读证明.*资格复核.*必交.*评审.*同步加入/);
  assert.equal(get('changeSummary').textContent,summary);
  await syntheticItem(0,471);
  await syntheticItem(2,473);
  setName('合成组');
  assert(get('go').disabled);
  await syntheticItem(1,472);
  assert.deepEqual(await outputs(),[['合成组-资格复核.pdf',[471,472]],['合成组-评审.pdf',[473,472]]]);
});

test('全可选的共用项只有确实未选时才显示跳过，失败与明确跳过分开',async()=>{
  await startList('[一]\n甲\n证?\n[二]\n乙\n证?');
  for (const i of [0,1]) assert.equal(previewItems(i)[1],'证（跳过）');
  selectItem(1,new File(['bad'],'bad.txt'));
  for (const i of [0,1]) assert.match(previewItems(i)[1],/未添加/);
  get('list').children[1].children[1].children[2].click();
  for (const i of [0,1]) assert.equal(previewItems(i)[1],'证（跳过）');
  await syntheticItem(1,480);
  for (const i of [0,1]) assert.equal(previewItems(i)[1],'证');
  selectItem(1,new File(['bad'],'bad.txt'));
  for (const i of [0,1]) assert.match(previewItems(i)[1],/更换失败/);
  assert(get('go').disabled);
});

test('分享前可核实同名项自动加入哪些组，说明和下载仍仅含规定内容',async()=>{
  const mixed='[复核]\n证明\n\n[展示]\n作品\n证明?';
  await startList(mixed);
  setName('虚构前缀');
  get('rename').click();
  renameOutput(0,'测试别名');
  await syntheticItem(0,409);
  get('save').click();
  assert.equal(get('sharedWarning').hidden,false);
  assert.match(get('sharedRows').children[0].textContent,/证明.*复核.*必交.*展示.*同步加入/);
  assert.doesNotMatch(get('handoff').textContent,/证明|复核|展示|作品|测试别名|虚构前缀|模拟-409/);
  assert.equal(get('shareText').textContent,mixed);
  get('downloadList').click();
  assert.equal(await urls.get(lastDownload.href).text(),mixed);
  assert(get('sharedWarning').hidden);
  assert.equal(get('sharedRows').children.length,0);
  await startList('[一]\n表\n证?\n[二]\n图\n证?');
  get('save').click();
  assert(get('sharedWarning').hidden);
  get('closeShare').click();
});

test('统一前缀改名后只计仍在沿用的选件，正常改名不增加确认步骤',async()=>{
  await startList('[报名]\n表\n证明\n[复核]\n证明');
  setName('甲队');
  await syntheticItem(0,320);
  await syntheticItem(1,330);
  await outputs();
  setName('乙队');
  assert.match(get('prefixTip').textContent,/2 项.*上次.*清空材料/);
  assert(!get('go').disabled);
  await syntheticItem(0,420);
  assert.match(get('prefixTip').textContent,/1 项.*上次/);
  await syntheticItem(1,430);
  assert.equal(get('prefixTip').textContent,'');
  assert.deepEqual(await outputs(),[['乙队-报名.pdf',[420,430]],['乙队-复核.pdf',[430]]]);
  get('rename').click();
  renameOutput(1,'自定义');
  assert.match(get('prefixTip').textContent,/2 项.*上次/);
  get('reset').click();
  assert.equal(get('prefixTip').textContent,'');
});

test('只删整组导致四项降为选填和四项消失时，确认窗与应用后详情均可查到每个名称',async()=>{
  const shared=['报名表','参赛承诺','培训记录','资格证明'];
  const removed=['页一','页二','页三','页四'];
  const next='[展示]\n作品\n'+shared.map(x=>x+'?').join('\n');
  await startList('[资格复核]\n'+[...shared,...removed].join('\n')+'\n'+next);
  setName('本地测试');
  await loadList(next);
  const before=get('reviewRows').children.map(row=>row.textContent).join('\n');
  const summary=get('reviewSummary').textContent;
  get('acceptList').click();
  assert.match(summary,/现可不选 4 项（见详情）.*未列出 4 项（见详情）/);
  assert.equal(get('changeRows').children.map(row=>row.textContent).join('\n'),before);
  for (const label of shared) assert(before.includes(label+'（现可不选）'),label);
  for (const label of removed) assert(before.includes(label+'（未列出）'),label);
});

test('说明采用界面版本并解释混合共用，仍不带具体标签',async()=>{
  await startList('[复核]\n证明\n[展示]\n作品\n证明?');
  get('save').click();
  const note=get('handoff').textContent;
  get('closeShare').click();
  assert(note.includes('交齐了 '+require('../package.json').version));
  assert.match(note,/同名.*必交.*选填/);
  assert.doesNotMatch(note,/证明|复核|展示|作品/);
});

test('无需下载其他清单的贡献练习，参赛声明变为可选后只少复核末页',async()=>{
  await startList(JQL.example);
  const practice=async()=>{
    await get('fill').click();
    const files=await outputs();
    const labels=get('links').children.map(block=>block.children[1].children.map(li=>li.children[1].textContent));
    return {pages:files.map(([,sizes])=>sizes.length),labels};
  };
  assert.deepEqual(await practice(),{pages:[2,2],labels:[['报名表','在读证明'],['在读证明','参赛声明']]});
  get('edit').click();
  get('text').value+='?';
  get('text').oninput();
  get('apply').click();
  assert(!get('review').open);
  assert.equal(get('links').children.length,0);
  assert.match(get('changeSummary').textContent,/现可不选.*参赛声明/);
  assert.deepEqual(await practice(),{pages:[2,1],labels:[['报名表','在读证明'],['在读证明']]});
  // Continue from the last exercise, in the same tab. Keep one required item per group.
  get('edit').click();
  const first=get('text').value;
  assert(first.endsWith('参赛声明?'));
  const restored=first.slice(0,-1);
  const share=restored.replace('[资格复核]\n在读证明','[资格复核]\n在读证明?');
  get('text').value=share;
  get('text').oninput();
  get('apply').click();
  assert.equal(get('links').children.length,0);
  assert.deepEqual(await practice(),{pages:[2,2],labels:[['报名表','在读证明'],['在读证明','参赛声明']]});
  get('edit').click();
  get('text').value=get('text').value.replace('在读证明?\n','');
  get('text').oninput();
  get('apply').click();
  assert.equal(get('links').children.length,0);
  assert.deepEqual(await practice(),{pages:[2,1],labels:[['报名表','在读证明'],['参赛声明']]});
});

const newerList=fs.readFileSync(path.resolve(__dirname,'../examples/competition-revised.txt'),'utf8').trim();
const newerName='交齐了-空白清单-F3FAE-53118.txt';
async function receiveAs(text,name=newerName) {
  get('load').files=[new File([text],name)];
  await get('load').onchange();
}

test('正文仍是旧版却带修订码，首次打开也要先核对，退出暂停，重选正确清单后恢复',async()=>{
  listeners.pagehide();
  listeners.pageshow({persisted:true});
  await receiveAs(JQL.example);
  assert.ok(get('review').open);
  assert.match(get('reviewTitle').textContent,/文件名.*不一致/);
  assert.match(get('reviewCodes').textContent,/F3FAE-53118.*3D6C9-1A173/);
  assert.match(get('reviewText').textContent,/获奖证书\?/);
  assert.doesNotMatch(get('reviewText').textContent,/安全承诺/);
  assert.doesNotMatch(get('reviewLoss').textContent,/将清除。/);
  assert(get('go').disabled && get('save').disabled);
  get('review').close();
  assert.match(get('listError').textContent,/F3FAE-53118.*3D6C9-1A173/);
  assert.equal(get('origin').textContent,'参赛示例');
  assert.match(get('keepList').textContent,/参赛示例/);
  assert(get('hint').textContent.includes(get('keepList').textContent));
  assert.doesNotMatch(get('hint').textContent,/原清单/);
  assert(get('go').disabled && get('save').disabled && get('fill').disabled);
  await receiveAs(newerList);
  assert(!get('review').open && !get('fill').disabled);
  assert.equal(get('listError').textContent,'');
  assert.equal(get('progress').textContent,'必交 0 / 5');
  await get('fill').click();
  assert.deepEqual((await outputs()).map(([,pages])=>pages.length),[4,2]);
});

test('有意改写可确认使用正文，合并现有替换提示，重新导出时使用正文码',async()=>{
  await startList(newerList);
  setName('合成队名');
  selectItem(0,new File(['fixture'],'本机文件.pdf'));
  await receiveAs(JQL.example,newerName.replace('.txt',' (1).txt'));
  assert(get('review').open);
  assert.match(get('reviewCodes').textContent,/F3FAE-53118.*3D6C9-1A173/);
  assert.match(get('reviewLoss').textContent,/选件和命名/);
  assert.match(get('reviewSummary').textContent,/安全承诺/);
  assert.match(get('acceptList').textContent,/正文/);
  assert.equal(get('name').value,'合成队名');
  get('acceptList').click();
  assert(!get('review').open && !get('save').disabled);
  assert.equal(get('name').value,'');
  assert.equal(get('progress').textContent,'必交 0 / 3');
  await waitForCode();
  get('save').click();
  assert.equal(get('shareText').textContent,JQL.example);
  assert.doesNotMatch(get('handoff').textContent,/F3FAE-53118|合成队名|本机文件/);
  get('downloadList').click();
  assert.equal(lastDownload.download,'交齐了-空白清单-3D6C9-1A173.txt');
});

async function waitForCode(){
  for(let i=0;get('downloadList').disabled && i<100;i++)await new Promise(r=>original(r,2));
  assert(!get('downloadList').disabled);
}

test('两码不同时另选不会清除之前的材料。撤销后不能通过改名恢复生成',async()=>{
  await startList(initial);
  setName('原批次');
  selectItem(0,new File(['fixture'],'表.pdf'));
  await receiveAs(JQL.example);
  assert.match(get('cancelList').textContent,/另选|重新打开/);
  let picks=0;
  const previous=get('load').onclick;
  try {
    get('load').onclick=()=>{picks++;};
    get('cancelList').click();
  } finally { get('load').onclick=previous; }
  assert.equal(picks,1);
  assert(!get('review').open);
  assert.equal(get('name').value,'原批次');
  assert.match(get('hint').textContent,/继续使用原清单/);
  assert.equal(get('progress').textContent,'必交 1 / 1');
  setName('修改后');
  assert(get('go').disabled && get('save').disabled);
  get('keepList').click();
  assert(!get('go').disabled && !get('save').disabled);
  await receiveAs(newerList);
  assert(get('review').open);
  assert.doesNotMatch(get('reviewTitle').textContent,/文件名/);
  assert.equal(get('reviewText').textContent,'');
  get('cancelList').click();
  assert(!get('go').disabled);
});

test('普通文件、规范化后同码、取不到码和格式错误各走原流程',async()=>{
  await startList(initial);
  await receiveAs('\ufeff'+JQL.example.replace(/\n/g,'\r\n').replace('?','？')+'\r\n','交齐了-空白清单-3D6C9-1A173 (2).txt');
  assert(!get('review').open && !get('save').disabled);
  await receiveAs(JQL.example,'自制-F3FAE-53118.txt');
  assert(!get('review').open && !get('save').disabled);
  const code=JQL.listCode;
  try {
    JQL.listCode=async()=>'';
    await receiveAs(JQL.example);
    assert(!get('review').open && !get('save').disabled);
    assert(get('codeLine').hidden);
  } finally { JQL.listCode=code; }
  await receiveAs('[报名]\n表\n表');
  assert(!get('review').open);
  assert.match(get('listError').textContent,/第 3 行/);
  assert.doesNotMatch(get('listError').textContent,/F3FAE/);
  get('keepList').click();
});

test('慢速清单码核对仍锁定选件，清空或离开页面后旧结果不弹窗、不覆盖新要求',async()=>{
  for (const leave of [false,true]) {
    await startList(initial);
    await waitForCode();
    const compute=JQL.listCode;
    let finish;
    let entered;
    const checking=new Promise(r=>{entered=r;});
    JQL.listCode=rule=>JQL.serialize(rule)===JQL.example?new Promise(r=>{finish=r;entered();}):compute(rule);
    try {
      const pending=receiveAs(JQL.example);
      await Promise.race([checking,pending]);
      assert.equal(typeof finish,'function');
      assert(get('inputs').inert && get('naming').inert && get('save').disabled && get('go').disabled);
      JQL.listCode=compute;
      if (leave) { listeners.pagehide();listeners.pageshow({persisted:true}); }
      else get('reset').click();
      await receiveAs(newerList);
      assert(!get('review').open);
      finish('3D6C9-1A173');
      await pending;
      assert(!get('review').open && !get('save').disabled && !get('inputs').inert);
      assert.equal(get('progress').textContent,'必交 0 / 5');
      assert.equal(get('listError').textContent,'');
    } finally { JQL.listCode=compute; }
  }
});

test('同正文也保留两码警告。已选材料和命名必须核对，退出页面清空预览',async()=>{
  await startList(JQL.example);
  setName('模拟前缀');
  selectItem(0,new File(['fixture'],'表.pdf'));
  await receiveAs(JQL.example,'交齐了-空白清单-请用rc.2或新版-F3FAE-53118 (2).txt');
  await Promise.all([JQL.listCode(JQL.custom(JQL.example)),JQL.listCode(JQL.custom(newerList))]);
  assert.match(get('reviewTitle').textContent,/不一致/);
  assert.match(get('reviewCodes').textContent,/F3FAE-53118.*3D6C9-1A173/);
  assert.match(get('reviewLoss').textContent,/选件和命名/);
  assert(get('importFailure').hidden);
  assert(get('save').disabled && get('go').disabled);
  listeners.pagehide();
  assert.equal(get('reviewCodes').textContent,'');
  assert.equal(get('reviewText').textContent,'');
  assert(!get('review').open);
  listeners.pageshow({persisted:true});
  assert.equal(get('name').value,'');
  assert(!get('save').disabled && get('importFailure').hidden);
});

test('旧取码晚于下一次文件选择时，不得提前解除新读取的锁',async()=>{
  await startList(initial);
  await waitForCode();
  let finish,started;
  const checking=new Promise(resolve=>{started=resolve;});
  const compute=JQL.listCode;
  JQL.listCode=()=>new Promise(resolve=>{finish=resolve;started();});
  try {
    const first=receiveAs(JQL.example);
    await Promise.race([checking,first]);
    assert.equal(typeof finish,'function');
    JQL.listCode=compute;
    get('reset').click();
    let settle;
    get('load').files=[{name:newerName,size:100,arrayBuffer:()=>new Promise(resolve=>{settle=resolve;})}];
    const second=get('load').onchange();
    finish('3D6C9-1A173');
    await first;
    assert(!get('review').open && get('inputs').inert && get('save').disabled);
    settle(new TextEncoder().encode(newerList).buffer);
    await second;
    assert.equal(get('progress').textContent,'必交 0 / 5');
    assert(!get('review').open && !get('inputs').inert && !get('save').disabled);
  } finally { JQL.listCode=compute; }
});
