'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../rules.js');
require('../core.js');
require('../vendor/pdf-lib.js');
require('../pdf.js');

const {custom,plan,fields} = JQL;
const [west,south] = JQL_RULES;
const data = {name:'模拟同学',major:'企业管理'};
const minimum = rules => new Map(fields(rules,{}).filter(i => !i.optional).map(i => [i.key,true]));

test('清单能共享，同名材料只选一次，选填项可略', () => {
  const spec = '[一]\r\n学校证明\r\n获奖证明？\r\n[二]\n报名表\n学校证明';
  const rule = custom(spec);
  assert.equal(fields([rule],{}).length,3);
  const p = plan(rule,data,minimum([rule]));
  assert.deepEqual(p.outputs,[{name:'模拟同学-一.pdf',keys:['local_学校证明']},
    {name:'模拟同学-二.pdf',keys:['local_报名表','local_学校证明']}]);
  assert.deepEqual(p.missing,[]);
  assert.ok(!JSON.stringify(rule).includes(data.name));
});

test('清单拦截重复项、空组、路径、异常文件名和超限', () => {
  for(const v of ['', '[a]\nb\nb', '[a]\nb\n[A]\nc', '[a]\n[b]\nc', '[../路径]\n项目',
    '材料', '[材料]\n成绩单?', '[abc]\n<script>', '[a]\n'+Array.from({length:41},(_,i)=>i).join('\n')]) {
    assert.throws(()=>custom(v));
  }
  assert.throws(()=>plan(custom(JQL.example),{name:'..\\路径'},new Map()));
});

test('历史样本支持分组、可选和有条件的项目，隔离两所院校的专用表格',()=>{
  const files = minimum(JQL_RULES);
  assert.equal(files.size,14);
  assert.ok(JQL_RULES.every(r=>r.historical && r.source.startsWith('https://')));
  const p = plan(west,data,files);
  assert.equal(p.subject,'2025西财工商推免生-企业管理-模拟同学');
  assert.deepEqual(p.outputs,[
    {name:'企业管理-模拟同学-报名材料.pdf',keys:['swufe_application','identity','student','swufe_enrollment','swufe_transcript','swufe_language','swufe_letter_1','swufe_letter_2','swufe_politics']},
    {name:'企业管理-模拟同学-学术成果.pdf',keys:['swufe_research']}
  ]);
  const g = plan(south,data,files);
  assert.equal(g.outputs[0].name,'2027推免生+模拟同学.pdf');
  assert.equal(g.subject,'2027推免生+模拟同学');
  assert.deepEqual(g.outputs[0].keys,['guet_application','student','identity','guet_politics','guet_evidence','guet_pledge']);
  assert.equal(plan(south,{...data,phd:true},files).missing.length,2);
  const exception = {...data,exception:true};
  assert.equal(plan(west,exception,files).missing.length,1);
  files.set('swufe_exception',true);
  assert.equal(plan(west,exception,files).outputs[0].keys.at(-1),'swufe_exception');
  files.delete('swufe_research');
  assert.deepEqual(plan(west,data,files).outputs,[]);
  assert.equal(plan(south,data,files).outputs.length,1);
  files.delete('student');
  assert.equal(plan(south,data,files).outputs.length,0);
});

test('离线生成 14 份独立的虚拟源文件，重读三份成品，核对每一页的顺序',async()=>{
  const files = minimum(JQL_RULES);
  let num=0;
  const widths = new Map();
  for(const [key] of files){
    const doc = await PDFLib.PDFDocument.create();
    widths.set(key,400+(++num));
    const page = doc.addPage([widths.get(key),540]);
    page.drawText('SAMPLE '+key,{x:30,y:400,size:14});
    files.set(key,new File([await doc.save()],key+'.pdf',{type:'application/pdf'}));
  }
  const jobs = JQL_RULES.flatMap(r=>plan(r,data,files).outputs);
  const results = await JQL_PDF.assemble(jobs,files);
  assert.deepEqual(results.map(r=>r.pages),[9,1,6]);
  for(let i=0;i<results.length;i++) {
    const doc = await PDFLib.PDFDocument.load(results[i].bytes);
    assert.deepEqual(doc.getPages().map(p=>p.getWidth()),jobs[i].keys.map(k=>widths.get(k)));
  }
});
