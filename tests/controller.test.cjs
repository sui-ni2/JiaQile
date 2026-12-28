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
globalThis.window = {addEventListener(){}};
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
  const original=globalThis.confirm;
  globalThis.confirm=()=>false;
  try {
    get('load').files=[new File(['[替换清单]\n乙'],'x.txt')];
    await get('load').onchange();
    assert.equal(get('text').value,'[自制清单]\n甲');
    assert.equal(get('names').children[1].value,'合成别名');
    assert.equal(get('inputs').inert,false);
  } finally { globalThis.confirm=original; }
  get('reset').click();
  get('rename').click();
  assert.equal(get('names').children[1].value,'自制清单');
});
