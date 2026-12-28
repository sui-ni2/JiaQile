'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../core.js');
const { custom, fields, plan, serialize, decodeList } = JQL;
const fixture = fs.readFileSync(path.resolve(__dirname,'../examples/competition.txt'),'utf8');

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
