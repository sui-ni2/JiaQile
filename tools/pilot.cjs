#!/usr/bin/env node
// Synthetic materials for voluntary, offline usability testing. No outside input.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { zip } = require('./release.cjs');
const { version } = require('../package.json');
require('../vendor/pdf-lib.js');
require('../core.js');
require('../pdf.js');

const cases = [
  {id:'A',folder:'A-社团招募',prefix:'青禾队',titles:['社团报名','活动审核'],
    labels:['报名表','培训记录','获奖证明','活动说明'], codes:['A-72','A-13','A-48','A-26'],
    legends:['Registration','Training record','Recognition','Event notes']},
  {id:'B',folder:'B-阅读计划',prefix:'白帆队',titles:['阅读申请','成果展示'],
    labels:['申请书','阅读记录','推荐意见','分享提纲'], codes:['B-49','B-83','B-21','B-14'],
    legends:['Application','Reading log','Recommendation','Discussion notes']}
];

async function material(code,title,count) {
  const doc = await PDFLib.PDFDocument.create({ updateMetadata:false });
  doc.setProducer(JQL_PDF.pilotProducer);
  const ink = PDFLib.rgb(.04,.28,.24);
  const mint = PDFLib.rgb(.86,.96,.82);
  const mid = PDFLib.rgb(.29,.4,.36);
  for (let i=1;i<=count;i++) {
    const page=doc.addPage([595,842]);
    const line=(s,x,y,size,color=ink)=>page.drawText(s,{x,y,size,color});
    page.drawRectangle({x:42,y:733,width:511,height:64,color:ink});
    line('JiaQile    /    OFFLINE STUDY',63,760,16,mint);
    line('PRACTICE ONLY',404,760,13,mint);
    line(title,52,658,27);
    line(code+'   /   '+i,50,556,62);
    line('Page '+i+' of '+count,54,512,18,mid);
    page.drawRectangle({x:52,y:387,width:491,height:78,color:mint});
    line('This document is fictional. Do not submit it.',69,419,17);
    page.drawLine({start:{x:52,y:111},end:{x:543,y:111},thickness:1,color:ink});
    line('Keep the entire file together. Compare the code on each page.',53,79,13,mid);
  }
  return doc.save({updateFieldAppearances:false});
}
const blank = c => '['+c.titles[0]+']\n'+c.labels.slice(0,3).join('\n')+'?\n\n['+
  c.titles[1]+']\n'+c.labels[1]+'\n'+c.labels[3];
const stem = c => c.prefix+'-'+c.titles[0]+'.pdf';
const second = c => c.prefix+'-'+c.titles[1]+'.pdf';
const sourceName = (c,i) => c.codes[i]+'-'+c.labels[i]+'.pdf';
const instructions = c => [
  c.folder+'  ·  虚构任务',
  '',
  '只用同一文件夹里的 PDF，整理出以下两份文件。不要添加封面、目录或页码。',
  '1. '+stem(c)+'  依次放入'+c.labels[0]+'、'+c.labels[1]+'。如有'+c.labels[2]+'，放在最后。本轮没有这一项。',
  '2. '+second(c)+'  依次放入'+c.labels[1]+'、'+c.labels[3]+'。',
  '',
  '保持每份原件完整。打开两份成品核对文件名与顺序。所有材料均为模拟件，不要提交或发送给任何机构。',
].join('\n');
const answer = c => [
  stem(c)+'   '+[c.codes[0]+'/1',c.codes[1]+'/1',c.codes[1]+'/2'].join(' → '),
  second(c)+'   '+[c.codes[1]+'/1',c.codes[1]+'/2',c.codes[3]+'/1'].join(' → '),
  '变更后第一份末尾多一页 '+c.codes[2]+'/1，第二份不变。',
].join('\n');

async function assets() {
  const files = {};
  const note = (name,text) => { files[name] = text+'\n'; };
  note('先读我.txt',[
    '交齐了 · 自愿试用材料包   '+version,
    '所有文件均为虚构。不要使用个人材料。软件另行打开，无需向任何人发送结果。',
    '',
    '自己体验：先打开交齐了，导入「核对用」中的 A-参考清单.txt，从 A 文件夹按材料名选件，',
    '填写要求里的队名并生成。对照「核对用」中的页码答案。B 也可独立完成。',
    '',
    '小组试用：主持人保留「核对用」和「一周后」两个目录，不提前给出答案。',
    '组织者只读当轮“要求.txt”，自行制作空白清单，只把清单 .txt 给参与者。',
    '参与者拿到本轮虚构件与要求，独立操作。手工组使用自己熟悉的离线方式。',
    'A、B 交替先后和工具分组。记录首次正确性、耗时、求助与返工，计入制表时间。',
    '一周后再提供改动要求与补充件，观察是否主动复用。不要将演练计入真实用户或采用量。',
    '参与自愿，可随时退出。只记汇总，不留原件、姓名、学校、联系信息或含路径的截图。'
  ].join('\n'));
  for (const c of cases) {
    note(c.folder+'/要求.txt',instructions(c));
    note('核对用/'+c.id+'-参考清单.txt',JQL.serialize(JQL.custom(blank(c))));
    for (const i of [0,1,3,2]) {
      const folder = (i === 2 ? '一周后/' : '')+c.folder;
      files[folder+'/'+sourceName(c,i)] = await material(c.codes[i],c.legends[i],i === 1 ? 2 : 1);
    }
    note('一周后/'+c.folder+'/要求变更.txt','上次的第一份「'+c.titles[0]+'」末尾现在必须加上'+
      c.labels[2]+'。本目录提供此件，其他文件和命名要求不变。请重新整理、核对。');
  }
  note('核对用/页码答案.txt',cases.map(answer).join('\n\n'));
  note('核对用/空白汇总.txt',[
    '每个小组、每种方法单独填写。只填自愿提供的匿名汇总，未知项留空。',
    '任务 A 或 B ____   先做的方法 ____   本轮方法 ____   参与人数 ____   完成人数 ____',
    '首次两份均正确人数 ____   全程无需帮助人数 ____   放弃人数 ____',
    '制表和答疑合计分钟 ____   参与者累计分钟（含返工）____   首次完成用时中位数 ____',
    '错误人数（可重叠）  文件名 ____   页序 ____   漏件 ____   版本 ____   其他 ____',
    '下轮有机会复用人数 ____   无提示主动复用人数 ____   更新后首次全对人数 ____',
    '主要障碍（不得记录个人信息）____   下一项值得验证的改动 ____'
  ].join('\n'));
  return files;
}

async function buildPilot() { return zip(await assets()); }
if (require.main === module) {
  const dest = path.resolve(process.argv[2] || 'work/pilot','JiaQile-'+version+'-pilot.zip');
  buildPilot().then(bytes => {
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,bytes,{flag:'wx'});
    console.log('Created',path.basename(dest),bytes.length,'bytes.');
  }).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports = { cases, assets, sourceName, buildPilot };
