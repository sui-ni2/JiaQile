'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../core.js');
const { custom, fields, plan, serialize, decodeList } = JQL;
const fixture = fs.readFileSync(path.resolve(__dirname,'../examples/competition.txt'),'utf8');

test('按清单组名识别实名与匿名版本，标题中的否定、混合称呼和普通共用不推断',()=>{
  const inspect=(a,b)=>JQL.identityReview(custom('['+a+']\n报告\n['+b+']\n报告'));
  for(const [a,b]of [['实名版','匿名版'],['作品署名稿','论文盲审'],['具名申请','盲评稿'],['Named copy','Anonymous copy'],['Identified','Blind review']]){
    const pair=inspect(a,b);
    assert.deepEqual(pair.anonymous,[1]);
    assert.equal(pair.shared.length,1);
    assert.deepEqual(inspect(b,a).anonymous,[0]);
  }
  for(const a of ['非匿名版','不匿名','实名匿名对照','Non-anonymous','Not anonymous','对照版']){
    assert.equal(inspect('实名',a),null);
  }
  assert.equal(JQL.identityReview(custom('[报名]\n匿名材料\n[资格]\n实名材料')),null);
  assert.equal(JQL.identityReview({historical:true}),null);
  assert.deepEqual(inspect('资格核验','匿名评审').shared,['local_报告']);
  assert.deepEqual(inspect('匿名附录','匿名评审').shared,[]);
});

test('脱敏版本只看明确的组名，区分非脱敏版、说明、否定和普通标签',()=>{
  const inspect=title=>JQL.identityReview(custom('[非脱敏版]\n封面\n['+title+']\n封面'));
  for(const title of ['脱敏版','项目报告（脱敏版）','证明【脱敏版】','2-项目报告脱敏版',
    '脱敏版（保留学生姓名）','脱敏版-参赛文件','报告 ( 脱敏版 )','2-脱敏版（保留学生姓名）',
    '2-项目报告（脱敏版）（保留学生姓名）','项目报告脱敏版【仅隐去院系】','① 脱敏版（按要求处理）']) {
    const cue=inspect(title);
    assert.deepEqual(cue?.redacted,[1],title);
    assert.deepEqual(cue.anonymous,[],title);
    assert.deepEqual(cue.shared,['local_封面'],title);
  }
  for(const title of ['未脱敏版','无需脱敏版','不脱敏版','原始（非脱敏版）','有名（未脱敏版）',
    '不提供脱敏版','无需提交脱敏版','非-脱敏版','非 脱敏版','原版与脱敏版对照','脱敏版本说明',
    '脱敏版式规范','普通材料','涉密附件','已脱敏','脱敏说明','原版和脱敏版',
    '未脱敏版（保留学生姓名）','2-非脱敏版（含院系）','普通材料（未脱敏版）（含院系）']) {
    assert.equal(inspect(title),null,title);
  }
  assert.equal(JQL.identityReview(custom('[普通材料]\n脱敏版\n[非脱敏版]\n脱敏版')),null);
});

test('匿名件与脱敏版可能要求不同，保留跨类共用提醒且只计实际选件',()=>{
  const rule=custom('[匿名版]\n论文\n附页?\n[脱敏版]\n报告\n附页?\n[报告（脱敏版）]\n报告\n[未脱敏版]\n原件');
  const cue=JQL.identityReview(rule);
  assert.deepEqual(cue.anonymous,[0]);
  assert.deepEqual(cue.redacted,[1,2]);
  assert.deepEqual(cue.shared,['local_附页']);
  const results=rule.outputs.map(o=>({name:'样例-'+o.title+'.pdf',ranges:o.items.filter(i=>!i.optional)}));
  const selected=()=>JQL.identityReview(rule,results,'样例');
  assert.deepEqual(selected().shared,[]);
  assert.deepEqual(selected().prefixed,[0,1,2]);
  results[0].ranges.push(rule.outputs[0].items[1]);
  results[1].ranges.push(rule.outputs[1].items[1]);
  assert.deepEqual(selected().shared,['local_附页']);
  assert.deepEqual(JQL.identityReview(custom('[匿名版]\n封面\n[脱敏版]\n封面')).shared,['local_封面']);
});

test('逐份加编号或调换顺序仍检查完整前缀片段，避免命中词内片段',()=>{
  const rule=custom('[匿名版]\n一\n[脱敏版]\n二\n[非脱敏版]\n三');
  const inspect=(name,base='青禾队')=>JQL.identityReview(rule,
    rule.outputs.map(()=>({name:name+'.pdf',ranges:[]})),base).prefixed;
  for(const value of ['02-青禾队-评审稿','匿名版-青禾队','评审稿（青禾队）','02_青禾队－匿名版',
    '原青禾队伍-青禾队','材料📄青禾队📄'])assert.deepEqual(inspect(value),[0,1],value);
  for(const value of ['原青禾队-匿名版','青禾队伍','02-青禾队伍-评审稿','岗位青禾队','原青禾队伍']) {
    assert.deepEqual(inspect(value),[],value);
  }
  assert.deepEqual(inspect('02-ＴｅＡｍ＋Ａ-附件','team+a'),[0,1]);
  assert.deepEqual(inspect('02-青禾队-评审稿',''),[]);
});

test('匿名标题附加的禁止署名提示不应抵消匿名要求',()=>{
  const inspect=(a,b)=>JQL.identityReview(custom('['+a+']\n封面\n['+b+']\n封面'));
  for (const title of ['匿名版（不署名）','匿名版（请勿署名）','匿名版（不含实名信息）',
      '盲审稿（不得署名）','Anonymous (not named)','Blind_review (not identified)']) {
    assert.deepEqual(inspect('实名版（非匿名）',title)?.shared,['local_封面'],title);
  }
  for (const title of ['无需匿名','请勿匿名','不要求盲评','Non-blind review','Not_anonymous']) {
    assert.equal(inspect('实名版',title),null,title);
  }
  assert.deepEqual(inspect('De-identified','匿名')?.anonymous,[0,1]);
});

test('前缀紧跟标点、符号或组名仍需核对，保留无关词的边界',()=>{
  const rule=custom('[实名版]\n实名封面\n[匿名版]\n匿名封面');
  const inspect=value=>JQL.identityReview(rule,[{ranges:[]},{ranges:[],name:value+'.pdf'}],'青禾队').prefixed;
  for (const sep of ['+','＋','【','［','：','·','　','—','']) {
    assert.deepEqual(inspect('青禾队'+sep+'匿名版'),[1],sep);
  }
  assert.deepEqual(inspect('青禾队'),[1]);
  assert.deepEqual(inspect('青禾队伍'),[]);
  assert.deepEqual(inspect('原青禾队-匿名版'),[]);
});

test('只核对实际两组都使用的键，并在逐份命名后按最终文件名检查统一前缀',()=>{
  const rule=custom('[实名版]\n登记表\n报告?\n[无关]\n单据\n[匿名版]\n匿名表\n报告?\n[匿名附录]\n附页');
  const key=rule.outputs[0].items[1].key;
  const results=['组-实名版','组-无关','其他名称','组-匿名附录'].map(n=>({name:n+'.pdf',ranges:[]}));
  results[0].ranges=[{key}];results[1].ranges=[{key}];
  assert.deepEqual(JQL.identityReview(rule).shared,[key]);
  assert.deepEqual(JQL.identityReview(rule,results,'组').shared,[]);
  results[2].ranges=[{key}];results[3].ranges=[{key}];
  const r=JQL.identityReview(rule,results,'组');
  assert.deepEqual(r.shared,[key]);assert.deepEqual(r.prefixed,[3]);
  results[3].name='组别.pdf';
  assert.deepEqual(JQL.identityReview(rule,results,'组').prefixed,[]);
  results[2].name='TEAM_review.pdf';
  assert.deepEqual(JQL.identityReview(rule,results,'team').prefixed,[2]);
  assert.deepEqual(JQL.identityReview(rule,results,'').prefixed,[]);
});

test('只认交齐了自己的带码下载名，兼容版本提示和另存的编号',()=>{
  for (const suffix of ['.txt',' (1).txt','(12).TXT']) {
    assert.equal(JQL.fileListCode('交齐了-空白清单-F3FAE-53118'+suffix),'F3FAE-53118');
    assert.equal(JQL.fileListCode('交齐了-空白清单-请用rc.2或新版-f3fae-53118'+suffix),'F3FAE-53118');
  }
  for (const name of ['交齐了-空白清单.txt','交齐了-空白清单-请用rc.2或新版.txt','F3FAE-53118.txt',
    '社团-交齐了-空白清单-F3FAE-53118.txt','交齐了-空白清单-F3FAE-53118-改.txt',
    '交齐了-空白清单-G3FAE-53118.txt','交齐了-空白清单-F3FAE-53118.txt.pdf',
    '交齐了-空白清单-请用rcx2或新版-F3FAE-53118.txt','交齐了-空白清单-F3FAE-53118 (甲).txt']) {
    assert.equal(JQL.fileListCode(name),'',name);
  }
});

test('默认、附带与分享清单一致，3 个必交项按清单顺序生成 2 份，缺件只计一次', () => {
  assert.equal(JQL.example, fixture.replace(/\r/g,'').trim());
  const rule = custom(JQL.example);
  const items = fields([rule], {});
  assert.equal(items.length, 4);
  const required = items.filter(item => !item.optional);
  assert.equal(required.length, 3);
  assert.deepEqual(plan(rule,{name:'测试'},new Map()).missing, ['报名表','在读证明','参赛声明']);
  const files = new Map(required.reverse().map(i => [i.key, true]));
  assert.deepEqual(plan(rule,{name:'测试'},files).outputs,[
    {name:'测试-报名材料.pdf', keys:['local_报名表','local_在读证明']},
    {name:'测试-资格复核.pdf', keys:['local_在读证明','local_参赛声明']},
  ]);
  assert.equal(serialize(rule), JQL.example);
});

test('导入支持 UTF-8 BOM、旧换行及中文括号；不悄悄把乱码当作项目', () => {
  const text = '\ufeff【一】\r表\r可选？\r\r［二］\r表\r';
  const cleaned = serialize(custom(decodeList(new TextEncoder().encode(text))));
  assert.equal(cleaned,'[一]\n表\n可选?\n\n[二]\n表');
  assert.deepEqual(custom(cleaned),custom(text));
  assert.equal(serialize(custom('[材料.PDF]\n项')), '[材料]\n项');
  assert.throws(() => custom('[材料.PDF]\n项\n[材料]\n其他'), /第 3 行/);
  assert.throws(() => custom('[材料.pdf.pdf]\n项'), /重复/);
  assert.throws(() => decodeList(Uint8Array.from([0xff,0xfe,0,0])),/UTF-8/);
  assert.throws(() => decodeList(new Uint8Array(16385)), /16/);
  for (const bad of ['\0','\u202e','\u200b','\u2066','\ufffd','\u2028']) {
    assert.throws(() => custom('[A]\n借'+bad+'条'),/第 2 行/);
  }
});

test('反馈指出具体行和修正方式，清单条目逐次计数', () => {
  for (const [spec,reason] of [
    ['[申请]\n证明\n证明',/第 3 行.*重复/],
    ['[a]\n材料\n[A]\n别的',/第 3 行.*名称/],
    ['[空组]\n只有这个？\n[下一组]\n必交',/第 1 行.*必交/],
    ['[组]\n[下一个]\n文件',/第 1 行.*必交/],
    ['[组]\n?.pdf?',/第 2 行/],
    ['[组]\n可选？？',/第 2 行/],
    ['[组]\n原件\n[半个括号',/第 3 行/],
    ['[A]\n第一项\n../file',/第 3 行/],
    ['[A]\n'+ '长'.repeat(51),/第 2 行/],
    ['a'.repeat(4097),/清单太长/],
  ]) assert.throws(() => custom(spec),reason);
  const forty=Array.from({length:8},(_,i)=>'['+i+']\na\nb\nc\nd\ne').join('\n');
  assert.equal(fields([custom(forty)],{}).length,5);
  assert.throws(() => custom(forty+'\nf'),/40/);
  assert.throws(() => custom(forty+'\n[9]\ng'),/8/);
});

test('本地改名、美元符号与扩展名只改变输出，保留纯文本分享和前缀模式', () => {
  const rule=custom(JQL.example);
  const all=new Map(fields([rule],{}).map(i=>[i.key,true]));
  assert.equal(plan(rule,{name:'$&'},all).outputs[0].name,'$&-报名材料.pdf');
  assert.deepEqual(plan(rule,{name:'',filenames:['甲','乙.PDF']},all).outputs.map(o=>o.name), ['甲.pdf','乙.pdf']);
  assert.equal(serialize(rule),JQL.example);
  for (const filenames of [['同','同.PDF'],['A','a'],['../甲','乙'],['con','乙'],['.pdf','乙'],['甲',''],['甲.pdf.pdf','乙']]) {
    assert.throws(()=>plan(rule,{name:'',filenames},all));
  }
  const long=custom('['+'长'.repeat(50)+']\n项');
  assert.throws(()=>plan(long,{name:'长'.repeat(50)},all),/过长/);
  assert.throws(()=>plan(rule,{name:'con.abc'},all),/文件名/);
});

test('标准化后共享同一份文件，任一组必填优先，选填加入清单指定位置', () => {
  const rule=custom('[第一份]\nA\ne\u0301?\nB\n[第二份]\né');
  const items=fields([rule],{});
  assert.equal(items.length,3);
  assert.ok(items.every(i=>!i.optional));
  const all=new Map(items.map(i=>[i.key,true]));
  assert.deepEqual(plan(rule,{name:'测试'},all).outputs[0].keys,['local_A','local_é','local_B']);
  assert.deepEqual(plan(rule,{name:'测试'},all).outputs[1].keys,['local_é']);
});

test('拒绝用空白隔开的双后缀，导出再导入不会更名或撞名', () => {
  for (const separator of [' ', '\t', '　']) {
    const bad = '报名.PDF' + separator + '.pdf';
    assert.throws(() => custom('[报名]\n表\n['+bad+']\n证'),/第 3 行.*重复/);
    assert.throws(() => JQL.filenames(custom('[组]\n表'),{filenames:[bad]}),/重复/);
  }
  const normal = custom('[报名 .pdf]\n表');
  assert.deepEqual(custom(serialize(normal)),normal);
});

test('补件按共用关系计算一次，插入新项与已有项目换序分开显示',()=>{
  const first = custom('[报名]\n甲\n乙\n奖项?\n旧件\n[审核]\n甲\n奖项?');
  const second = custom('[报名]\n乙\n丙\n甲\n奖项\n[审核]\n甲\n丙\n奖项?');
  const diff = JQL.changes(first,second);
  assert.deepEqual(diff.addedRequired,['丙']);
  assert.deepEqual(diff.promoted,['奖项']);
  assert.deepEqual(diff.removed,['旧件']);
  assert.deepEqual(diff.reordered,['报名']);
  assert.deepEqual(diff.details,[
    '报名 · 新增「丙」必交，改为必交「奖项」，移除「旧件」',
    '报名 · 顺序调整为 乙 → 丙 → 甲 → 奖项',
    '审核 · 新增「丙」必交',
    '「奖项」在「报名」必交，在「审核」虽为选填，也会同步加入。'
  ]);
});

test('跨组改为可选、迁移和增删整组，不把已有必交项误报为需补交',()=>{
  const a=custom('[甲组]\n甲\n乙?\n移\n[乙组]\n乙\n丙\n[取消组]\n旧');
  const b=custom('[乙组]\n丙\n乙?\n移\n[新增组]\n丙\n[甲组]\n甲\n乙\n丁?');
  const diff=JQL.changes(a,b);
  assert.deepEqual(diff.addedRequired,[]);
  assert.deepEqual(diff.promoted,[]);
  assert.deepEqual(diff.reordered,['乙组']);
  assert.deepEqual(diff.removed,['旧']);
  assert.match(diff.details.join('\n'),/分组顺序/);
  assert.match(diff.details.join('\n'),/移除分组「取消组」/);
  assert.match(diff.details.join('\n'),/新增分组「新增组」/);
  assert.match(diff.details.join('\n'),/乙组 · 改为可选「乙」，新增「移」必交/);
  assert.match(diff.details.join('\n'),/甲组 · 改为必交「乙」，新增「丁」可选，移除「移」/);
  assert.deepEqual(JQL.changes(a,custom(serialize(a))).details,[]);
});

test('区分本组改可选与整项可不选，跨组必交改变时也解释未改文字的去向',()=>{
  const mixed=custom('[审核]\n表\n证明\n[展示]\n作品\n证明?');
  const optional=custom('[审核]\n表\n证明?\n[展示]\n作品\n证明?');
  const first=JQL.changes(optional,mixed);
  assert.deepEqual(first.alsoIncluded,['证明']);
  assert.deepEqual(first.nowOptional,[]);
  assert.match(first.details.join('\n'),/证明.*审核.*必交.*展示.*同步加入/);
  const second=JQL.changes(mixed,optional);
  assert.deepEqual(second.alsoIncluded,[]);
  assert.deepEqual(second.nowOptional,['证明']);
  const dropped=JQL.changes(mixed,custom('[展示]\n作品\n证明?'));
  assert.deepEqual(dropped.nowOptional,['证明']);
  const unchanged=JQL.changes(mixed,custom(serialize(mixed)+'\n附录?'));
  assert.deepEqual(unchanged.alsoIncluded,[]);
  assert.deepEqual(unchanged.nowOptional,[]);
  const fresh=JQL.changes(mixed,custom(serialize(mixed)+'\n[检查]\n说明\n证明?'));
  assert.deepEqual(fresh.alsoIncluded,['证明']);
  assert.match(fresh.details.join('\n'),/检查.*同步加入/);
});

test('核对码只用标准化空白清单，换行与括号等价，改顺序或选填状态则变化',async()=>{
  const a=custom('[报名]\né\n乙?');
  const code=await JQL.listCode(a);
  const hash=require('node:crypto').createHash('sha256').update(serialize(a)).digest('hex').toUpperCase();
  assert.equal(code,hash.slice(0,5)+'-'+hash.slice(5,10));
  assert.equal(await JQL.listCode(custom('\ufeff【报名】\r\ne\u0301\r\n 乙？\n')),code);
  assert.notEqual(await JQL.listCode(custom('[报名]\n乙?\né')),code);
  assert.notEqual(await JQL.listCode(custom('[报名]\né\n乙')),code);
  assert.equal(await JQL.listCode(a,null),'');
});

test('可复用的补件清单与首轮对照，缺任一项不能生成，顺序和共用位置符合说明',()=>{
  const text=fs.readFileSync(path.join(__dirname,'../examples/competition-revised.txt'),'utf8');
  const revised=custom(text);
  assert.equal(serialize(revised),text.replace(/\r/g,'').trim());
  const diff=JQL.changes(custom(fixture),revised);
  assert.deepEqual(diff.addedRequired,['安全承诺']);
  assert.deepEqual(diff.promoted,['获奖证书']);
  assert.deepEqual(diff.reordered,['报名材料']);
  const all=new Map(fields([revised],{}).map(({key},i)=>[key,i+1]));
  assert.equal(all.size,5);
  const result=plan(revised,{name:'虚构组'},all);
  assert.deepEqual(result.outputs.map(o=>o.keys.map(k=>all.get(k))),[[1,2,3,4],[1,5]]);
  for (const key of all.keys()) {
    const partial=new Map(all);
    partial.delete(key);
    assert.deepEqual(plan(revised,{name:'虚构组'},partial).outputs,[]);
  }
});

test('带配对中文说明的材料从选填转必交可以回读，拒绝残缺标题及 UTF-8 无法表示的文字',()=>{
  for (const label of ['证书【已盖章】','证书［盖章页］','参赛证明【第一轮】【已核验】']) {
    const first=custom('[报名]\n表\n'+label+'?');
    const updated=custom(serialize(first).slice(0,-1));
    assert.deepEqual(JQL.changes(first,updated).promoted,[label]);
    assert.deepEqual(custom(decodeList(new TextEncoder().encode(serialize(updated)))),updated);
  }
  for(const broken of ['材料】','［残缺','半个【标题］','表\ud800','表\udfff']) {
    assert.throws(()=>custom('[报名]\n'+broken),/第 2 行/);
  }
  assert.equal(serialize(custom('[组]\n表📄')),'[组]\n表📄');
});

test('两份过期课程汇编场景使用与指南一致的清单，区分目录、另交课件和汇编内课件',()=>{
  const guide=fs.readFileSync(path.join(__dirname,'../docs/COURSE.md'),'utf8').replace(/\r/g,'');
  const blocks=[...guide.matchAll(/```text\n([\s\S]*?)\n```/g)].map(m=>m[1]);
  assert.equal(blocks.length,2);
  const start=['教学大纲',...Array.from({length:6},(_,i)=>'第'+(i+1)+'学时设计')];
  const cases=[
    ['course-directory.txt','练习甲课程汇编',[...start,'六个节段目录']],
    ['course-handouts.txt','练习乙课程汇编',[...start,...Array.from({length:6},(_,i)=>'第'+(i+1)+'节段课件（已排版）')]]
  ];
  for (const [n,[file,title,labels]] of cases.entries()) {
    const raw=fs.readFileSync(path.join(__dirname,'../examples',file));
    const rule=custom(decodeList(raw)), text=serialize(rule);
    assert.equal(blocks[n],text);
    const code=require('node:crypto').createHash('sha256').update(text).digest('hex').slice(0,10)
      .toUpperCase().replace(/^(.{5})/,'$1-');
    assert(guide.includes('清单码 `'+code+'`'));
    assert(guide.includes('../examples/'+file));
    const items=fields([rule],{});
    assert.deepEqual(items.map(f=>f.label),labels);
    assert(items.every(f=>!f.optional));
    const chosen=new Map(items.map(f=>[f.key,true]).reverse());
    const result=plan(rule,{name:'模拟'},chosen);
    assert.deepEqual(result.outputs,[{name:'模拟-'+title+'.pdf',keys:labels.map(x=>'local_'+x)}]);
    chosen.delete(items.at(-1).key);
    const failed=plan(rule,{name:'模拟'},chosen);
    assert.deepEqual(failed.missing,[labels.at(-1)]);
    assert.deepEqual(failed.outputs,[]);
  }
});

test('双语对照练习只共用核对过的两项，匿名组需逐项重选，清单码与页序可复验',async()=>{
  const guide=fs.readFileSync(path.join(__dirname,'../docs/PAIRS.md'),'utf8').replace(/\r/g,'');
  const lists=[...guide.matchAll(/```text\n([\s\S]+?)\n```/g)].map(m=>m[1]);
  assert.equal(lists.length,4);
  const codes=['0DF31-ADF38','DBFBE-0E6DA','B3C6B-FBDBF','43EAD-54C9D'];
  for (const [i,text] of lists.entries()){
    const r=custom(text);
    assert.equal(serialize(r),text);
    assert.equal(await JQL.listCode(r),codes[i]);
    assert(guide.includes(codes[i]));
    const separate=i%2===1;
    const inputs=fields([r],{});
    assert.equal(inputs.length,separate?10:6);
    const picked=new Map(inputs.map((x,n)=>[x.key,n+1]).reverse());
    const output=plan(r,{name:'练习组'},picked).outputs;
    const ids=output.map(x=>x.keys.map(k=>picked.get(k)));
    assert.deepEqual(ids,separate?[[1,2,3,4,5],[6,7,8,9,10]]:[[1,2,3,4],[5,6,3,4]]);
    if(separate){
      const review=JQL.identityReview(r,output.map(o=>({...o,ranges:o.keys.map(key=>({key}))})),'练习组');
      assert.deepEqual(review.anonymous,[1]);
      assert.deepEqual(review.shared,[]);
      assert.deepEqual(review.prefixed,[1]);
    }else{
      assert.equal(JQL.identityReview(r),null);
    }
    for (const {key,label} of inputs){
      const partial=new Map(picked);
      partial.delete(key);
      const blocked=plan(r,{name:'练习组'},partial);
      assert.deepEqual(blocked.outputs,[]);
      assert.deepEqual(blocked.missing,[label]);
    }
  }
});

test('贡献指南的虚构示例把原件和匿名版分开，漏选匿名件不能用原件替代',()=>{
  const guide=fs.readFileSync(path.join(__dirname,'../CONTRIBUTING.md'),'utf8').replace(/\r/g,'');
  const block=guide.match(/```text\n(\[资格核验\][\s\S]*?)\n```/);
  assert(block);
  const rule=custom(block[1]);
  const selected=new Map([['local_报名表',true],['local_作品原件',true]]);
  const blocked=plan(rule,{name:'合成'},selected);
  assert.deepEqual(blocked.missing,['作品匿名版']);
  assert.deepEqual(blocked.outputs,[]);
  selected.set('local_作品匿名版',true);
  assert.deepEqual(plan(rule,{name:'合成'},selected).outputs,[
    {name:'合成-资格核验.pdf',keys:['local_报名表','local_作品原件']},
    {name:'合成-匿名评审.pdf',keys:['local_作品匿名版']}
  ]);
});
