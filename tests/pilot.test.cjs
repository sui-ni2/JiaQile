'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {assets,cases,sourceName,buildPilot}=require('../tools/pilot.cjs');

test('两套虚构试用件可重复构建，首轮与追加材料的顺序均正确',async()=>{
  const files = await assets();
  assert.equal(Object.keys(files).length,17);
  const first = await buildPilot();
  assert(first.equals(await buildPilot()));
  for (const c of cases) {
    const spec = files['核对用/'+c.id+'-参考清单.txt'];
    const required = JQL.custom(spec.replace('?',''));
    const base = JQL.custom(spec);
    const chosen = new Map();
    const info = {name:c.prefix};
    for (const i of [3,1,0]) {
      const name = sourceName(c,i);
      chosen.set('local_'+c.labels[i],new File([files[c.folder+'/'+name]],name));
    }
    assert.deepEqual(JQL.plan(required,info,chosen).missing,[c.labels[2]]);
    const original = await JQL_PDF.assemble(JQL.plan(base,info,chosen).outputs,chosen);
    assert.deepEqual(original.map(r=>r.pages),[3,3]);
    assert(original.every(doc=>doc.practice));
    assert.deepEqual(original.map(doc=>doc.ranges.map(r=>[r.start,r.end])),[[[1,1],[2,3]],[[1,2],[3,3]]]);
    const extra = sourceName(c,2);
    chosen.set('local_'+c.labels[2],new File([files['一周后/'+c.folder+'/'+extra]],extra));
    const changed = await JQL_PDF.assemble(JQL.plan(required,info,chosen).outputs,chosen);
    assert.deepEqual(changed.map(r=>r.pages),[4,3]);
    assert.deepEqual(changed[1].bytes,original[1].bytes);
  }
});

test('试用包材料不可混入普通选件，练习成品不能重新作为输入',async()=>{
  const files = await assets();
  const c = cases[0];
  const fixture = new File([files[c.folder+'/'+sourceName(c,0)]],'renamed.pdf');
  const other = await PDFLib.PDFDocument.create();
  other.addPage();
  const docs = new Map([['test',fixture],['external',new File([await other.save()],'test.pdf')]]);
  const job = {name:'a.pdf',keys:['test']};
  await assert.rejects(JQL_PDF.assemble([job,{name:'b.pdf',keys:['external']}],docs),/试用包/);
  const [out] = await JQL_PDF.assemble([job],docs);
  await assert.rejects(JQL_PDF.assemble([job],new Map([['test',new File([out.bytes],'renamed.pdf')]])),/练习/);
});
