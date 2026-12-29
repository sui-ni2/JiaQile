#!/usr/bin/env node
// Exercises the actual offline UI in fresh browser processes. All inputs are synthetic.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const { unzipSync } = require('fflate');
const playwright = require('playwright');
const axe = require('axe-core');
const { version } = require('../package.json');
require('../vendor/pdf-lib.js');

const { values } = parseArgs({ options:{
  release:{ type:'string' }, browsers:{ type:'string', default:'chromium,firefox' }
}});
const engines = values.browsers.split(',');
const root = path.resolve(__dirname,'..');
const work = path.join(root,'work');
fs.mkdirSync(work,{recursive:true});
const dir = fs.mkdtempSync(path.join(work,'browser-'));
const sha = data => createHash('sha256').update(data).digest('hex');
const report = {
  version, startedUTC:new Date().toISOString(), platform:process.platform, node:process.version,
  artifacts:{}, runs:[], documents:[], transfers:[], status:'running'
};
const writeReport = () => fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
function put(filename,data) {
  const dest = path.join(dir,filename);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,data,{flag:'wx'});
  return dest;
}
function targets() {
  if (!values.release) return [['source',path.join(root,'index.html')]];
  const dist = path.resolve(values.release);
  const { build } = require('./release.cjs');
  const expected = build();
  const zip = 'JiaQile-' + version + '-offline.zip';
  const html = 'JiaQile-' + version + '.html';
  for (const [name,bytes] of expected) {
    const data = fs.readFileSync(path.join(dist,name));
    assert(data.equals(bytes),'Unexpected release artifact: '+name);
    report.artifacts[name] = sha(data);
  }
  // Only unpack the byte-verified release. The HTML must also work alone.
  const extracted = unzipSync(fs.readFileSync(path.join(dist,zip)));
  for (const [name,bytes] of Object.entries(extracted)) {
    assert(/^[a-z0-9_./-]+$/i.test(name) && !name.startsWith('/') && !name.includes('..'));
    put('offline/'+name,bytes);
  }
  return [
    ['zip',path.join(dir,'offline','index.html')],
    ['html',put('standalone/'+html,fs.readFileSync(path.join(dist,html)))]
  ];
}

const example = '[报名材料]\n报名表\n在读证明\n获奖证书?\n\n[资格复核]\n在读证明\n参赛声明';
const codeFor = text => sha(text).slice(0,10).toUpperCase().replace(/^(.{5})/,'$1-');
const sharedName = text => '交齐了-空白清单-'+codeFor(text)+'.txt';
const revised = fs.readFileSync(path.join(root,'examples','competition-revised.txt'),'utf8').replace(/\r/g,'').trim();
const schoolFiles = ['企业管理-模拟同学-报名材料.pdf','企业管理-模拟同学-学术成果.pdf','2027推免生+模拟同学.pdf'];
const sampleFiles = ['模拟同学-报名材料.pdf','模拟同学-资格复核.pdf'];
const historyOrder = [[1,2,3,4,5,6,7,8,9],[10],[11,3,2,12,13,14]];
const inputs = new Map();
async function synthetic(ids,variant) {
  const doc = await PDFLib.PDFDocument.create({updateMetadata:false});
  doc.setAuthor('SYNTHETIC-AUTHOR');
  for (const id of ids) {
    const page = doc.addPage([400 + id,560]);
    page.drawText('CHECK '+String(id).padStart(2,'0'),{x:38,y:430,size:32});
    page.drawText('Synthetic file for offline checks only.',{x:38,y:380,size:14});
    page.drawRectangle({x:40,y:80,width:100 + id,height:35,color:PDFLib.rgb(0.08,0.4,0.3)});
  }
  if (variant === 'form') doc.getForm().createTextField('test');
  if (variant === 'signed') doc.catalog.set(PDFLib.PDFName.of('Perms'),doc.context.obj({DocMDP:{Type:'Sig'}}));
  return doc.save({useObjectStreams:ids[0] % 2 === 0,updateFieldAppearances:false});
}
async function createInputs() {
  for (let id = 1; id <= 15; id++) {
    const data = await synthetic([id]);
    const name = '虚构件-' + String(90-id) + '.pdf';
    inputs.set(id,put('inputs/'+name,data));
  }
  inputs.set('multi',put('inputs/two.pdf',await synthetic([31,32])));
  inputs.set('broken',put('inputs/broken.pdf','Not a PDF'));
  inputs.set('form',put('inputs/form.pdf',await synthetic([40],'form')));
  inputs.set('signed',put('inputs/signed.pdf',await synthetic([41],'signed')));
  inputs.set('blank',put('inputs/blank.pdf',''));
  inputs.set('other',put('inputs/wrong.txt','plain text'));
  inputs.set('oversize',put('inputs/over.pdf',''));
  fs.truncateSync(inputs.get('oversize'),30*1024*1024+1);
  inputs.set('invalidList',put('inputs/not-utf8.txt',Buffer.from([255,254,0,0])));
  inputs.set('wrongRevision',put('inputs/duplicate.txt','[报名材料]\n报名表\n证明\n证明'));
}

async function pick(page,button,filename) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'),button.click()]);
  await chooser.setFiles(filename);
}
const row = (page,i) => page.locator('.row').nth(i);
const choose = (page,i,key) => pick(page,row(page,i).locator('.pick'),inputs.get(key));
const readList = (page,file) => pick(page,page.locator('#read'),file);
async function getDownload(page,button,folder,name) {
  const [download] = await Promise.all([page.waitForEvent('download'),button.click()]);
  assert.equal(download.suggestedFilename().normalize('NFC'),name);
  const filename = path.join(dir,folder,name);
  fs.mkdirSync(path.dirname(filename),{recursive:true});
  assert(!fs.existsSync(filename));
  await download.saveAs(filename);
  assert.equal(await download.failure(),null);
  return filename;
}
async function generate(page,n) {
  assert(await page.locator('#go').isEnabled(),'Generation disabled: '+await page.locator('#hint').innerText());
  await page.click('#go');
  await page.locator('.download').first().waitFor();
  assert.equal(await page.locator('.download').count(),n);
}
async function gone(page) {
  assert.equal(await page.locator('#links a').count(),0,'Stale output link');
}
async function collect(page,folder,names,order,practice=false) {
  for (const [i,name] of names.entries()) {
    const link = page.locator('.download').nth(i);
    const filename = await getDownload(page,link,folder,name);
    const bytes = fs.readFileSync(filename);
    const pdf = await PDFLib.PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});
    assert.equal(pdf.getPageCount(),order[i].length);
    assert.equal(pdf.getAuthor(),undefined);
    if (!practice) assert.deepEqual(pdf.getPages().map(p=>p.getWidth()-400),order[i]);
    assert((await link.innerText()).includes(bytes.length.toLocaleString('zh-CN')+' 字节'));
    report.documents.push({folder,name,bytes:bytes.length,sha256:sha(bytes),pageCount:pdf.getPageCount(),
      expectedIds:order[i],marker:practice?'SAMPLE':'CHECK'});
  }
}
async function capture(page,file) {
  // Playwright 1.62 inserts a temporary inline style for WebKit screenshots,
  // which violates our CSP. Keep runtime error checks strict and omit those PNGs.
  if (page.context().browser().browserType().name() === 'webkit') return;
  await page.screenshot({path:path.join(dir,file+'.png'),fullPage:true,animations:'disabled'});
}
async function widthCheck(page,width) {
  await page.setViewportSize({width,height:820});
  const dimensions = await page.locator('html').evaluate(el=>[el.clientWidth,el.scrollWidth]);
  assert.equal(dimensions[1],dimensions[0],'Horizontal overflow at '+width);
  const offscreen = await page.locator('button:visible,a.download:visible,input:visible').evaluateAll(controls =>
    controls.filter(c => {
      const box = c.getBoundingClientRect();
      return box.left < -1 || box.right > document.documentElement.clientWidth + 1;
    }).map(c => c.id || c.className));
  assert.deepEqual(offscreen,[]);
}
async function accessibility(page,run,state) {
  // The test library is injected by browser automation, never bundled in the app.
  if (!await page.evaluate(()=>!!window.axe)) await page.evaluate(axe.source);
  const issues = await page.evaluate(async() => {
    // Stay within connect-src 'none'. Axe's optional stylesheet prefetch uses XHR.
    const result = await window.axe.run(document,{preload:false,runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
    return result.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]);
  });
  run.a11y.push({state,issues});
  assert.deepEqual(issues,[],'Automated accessibility violations on '+state+' '+JSON.stringify(issues));
}

async function organizer(page,run) {
  assert.equal(await page.innerText('#appVersion'),'交齐了 '+version);
  assert.equal(await page.locator('#progress').innerText(),'必交 0 / 3');
  await capture(page,run.id+'-home');
  for (const width of [320,375,390,640,768,865,1024,1365]) await widthCheck(page,width);
  await accessibility(page,run,'home');
  await page.locator('#help').press('Enter');
  assert(await page.locator('#guide').isVisible());
  await page.keyboard.press('Escape');
  await page.locator('#guide').waitFor({state:'hidden'});
  await page.click('#fill');
  await page.locator('#go:enabled').waitFor();
  await generate(page,2);
  await collect(page,run.id+'/demo',sampleFiles,[[1,2],[2,3]],true);
  await capture(page,run.id+'-demo');
  await accessibility(page,run,'downloads');
  await page.fill('#name','私有前缀');
  await gone(page);
  await page.click('#rename');
  await page.fill('#filename-0','专用文件名');
  await page.click('#save');
  assert.equal((await page.locator('#shareText').textContent()),example);
  const handoff = await page.innerText('#handoff');
  assert(handoff.includes(codeFor(example)) && !/私有前缀|专用文件名|模拟材料|\.pdf/i.test(handoff));
  assert.match(handoff,/rc\.2.*rc\.1/);
  assert(handoff.includes('交齐了 '+version));
  assert.match(handoff,/同名.*必交.*选填/);
  assert(await page.locator('#legacyWarning').isHidden());
  // Exercise both paths without ever reading or writing the system clipboard.
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async text=>{ window.testNote=text; }
  }}));
  await page.click('#copyHandoff');
  await page.locator('#copyStatus').getByText(/已复制/).waitFor();
  assert.equal(await page.evaluate(()=>window.testNote),handoff);
  await page.evaluate(()=>{ navigator.clipboard.writeText=async()=>{throw Error('unavailable');}; });
  await page.click('#copyHandoff');
  await page.locator('#copyStatus').getByText(/Ctrl/).waitFor();
  assert.equal(await page.evaluate(()=>window.getSelection().toString()),handoff);
  await page.evaluate(()=>{delete navigator.clipboard;delete window.testNote;});
  const shared = await getDownload(page,page.locator('#downloadList'),run.id+'/transfer',sharedName(example));
  assert.equal(fs.readFileSync(shared,'utf8'),example);
  await page.click('#reset');
  await gone(page);
  assert.equal(await page.inputValue('#name'),'');
  await page.click('#edit');
  await page.fill('#text',revised);
  await page.click('#apply');
  await page.click('#save');
  const update = await getDownload(page,page.locator('#downloadList'),run.id+'/transfer',sharedName(revised));
  assert.equal(fs.readFileSync(update,'utf8'),revised);
  const qualified = '[参赛]\n证明【盖章】\n申请表';
  await page.click('#edit');
  await page.fill('#text',qualified);
  await page.click('#apply');
  await page.click('#save');
  await page.locator('#legacyWarning').waitFor();
  await page.locator('#downloadList:enabled').waitFor();
  assert(!/证明|盖章|申请表|参赛/.test(await page.innerText('#handoff')));
  await widthCheck(page,320);
  await accessibility(page,run,'share with rc.1 compatibility notice');
  const filename = '交齐了-空白清单-请用rc.2或新版-'+codeFor(qualified)+'.txt';
  const flagged = await getDownload(page,page.locator('#downloadList'),run.id+'/transfer',filename);
  assert.equal(fs.readFileSync(flagged,'utf8'),qualified);
  await widthCheck(page,1365);
  run.checks.push('legacy reader warning, required qualifier, unchanged blank text and safe note');
  run.checks.push('practice pages, edit invalidation, blank share, reset, responsive layout');
  return {file:shared,update,id:run.id};
}
async function receiver(page,run,source) {
  // First change the checklist so that a failed import cannot look like success.
  await page.click('#edit');
  await page.fill('#text','[旧清单]\n旧项目');
  await page.click('#apply');
  assert.equal(await page.locator('.row').count(),1);
  await readList(page,source.file);
  await page.locator('#review').waitFor();
  assert.match(await page.innerText('#reviewLoss'),/尚未下载/);
  await page.click('#acceptList');
  await page.locator('#origin').getByText('已导入').waitFor();
  await page.locator('#codeLine').waitFor();
  assert.equal(await page.innerText('#listCode'),codeFor(example));
  assert.equal(await page.locator('.row').count(),4);
  await page.fill('#name','测试组');
  for (const [index,id] of [[3,3],[1,2],[0,1]]) await choose(page,index,id);
  assert.equal(await page.locator('.selected').count(),3);
  await generate(page,2);
  const names = ['测试组-报名材料.pdf','测试组-资格复核.pdf'];
  await collect(page,run.id+'/received',names,[[1,2],[2,3]]);
  assert.match(await page.locator('#links').innerText(),/第 2 页\s*在读证明[\s\S]*第 1 页\s*在读证明/);
  await capture(page,run.id+'-received');
  report.transfers.push({from:source.id,to:run.id,textBytes:fs.statSync(source.file).size});
  await page.click('#save');
  const copy = await getDownload(page,page.locator('#downloadList'),run.id+'/reshared',sharedName(example));
  assert.equal(fs.readFileSync(copy,'utf8'),example);
  await page.getByRole('button',{name:'移除在读证明',exact:true}).click();
  await gone(page);
  assert(await page.locator('#go').isDisabled());
  assert.equal(await page.locator('#progress').innerText(),'必交 2 / 3');
  await choose(page,1,'multi');
  await choose(page,2,4);
  await page.click('#rename');
  await page.fill('#filename-0','资格复核');
  await page.fill('#filename-1','资格复核.pdf');
  assert(await page.locator('#go').isDisabled());
  await page.fill('#filename-0','报名-001.pdf');
  await page.click('#rename');
  await page.click('#rename');
  assert.equal(await page.inputValue('#filename-0'),'报名-001.pdf');
  await generate(page,2);
  await collect(page,run.id+'/many',['报名-001.pdf','资格复核.pdf'],[[1,31,32,4],[31,32,3]]);
  assert.match(await page.locator('#links').innerText(),/第 2–3 页\s*在读证明[\s\S]*第 1–2 页\s*在读证明/);
  await page.fill('#filename-0','CON.pdf');
  await gone(page);
  assert(await page.locator('#go').isDisabled());
  await page.click('#rename');
  await page.click('#edit');
  await page.fill('#text','[改动后]\n材料\n材料');
  await page.click('#apply');
  assert.match(await page.locator('#editError').innerText(),/第 3 行/);
  await page.click('#cancelEdit');
  assert.equal(await page.locator('.selected').count(),4);
  const accept = page.listeners('dialog')[0];
  page.off('dialog',accept);
  page.once('dialog',dialog => dialog.dismiss());
  await page.click('#reset');
  page.on('dialog',accept);
  assert.equal(await page.locator('.selected').count(),4,'Cancelling must retain selections');
  run.checks.push('import from separate browser, reverse selection, actual 2+2 and 4+3 page downloads, reuse, manual names, stale results');
}
async function revisionCheck(page,run,source) {
  await generate(page,2);
  await readList(page,inputs.get('wrongRevision'));
  await page.locator('#listError').getByText(/第 4 行/).waitFor();
  await page.fill('#name','合成新版');
  await gone(page);
  assert(await page.isDisabled('#go') && await page.isDisabled('#save'));
  assert.match(await page.innerText('#listError'),/第 4 行/);
  await accessibility(page,run,'failed import');
  await readList(page,source.update);
  await page.locator('#review').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#review').waitFor({state:'hidden'});
  assert(await page.isDisabled('#go'));
  assert.equal(await page.locator('.selected').count(),4);
  await readList(page,source.update);
  await page.locator('#reviewCodes').getByText(codeFor(revised),{exact:false}).waitFor();
  assert((await page.innerText('#reviewCodes')).includes(codeFor(example)));
  assert.match(await page.innerText('#reviewSummary'),/新增必交.*安全承诺.*改为必交.*获奖证书.*顺序调整/);
  await widthCheck(page,320);
  await accessibility(page,run,'replacement dialog');
  await page.click('#acceptList');
  await page.locator('#codeLine').waitFor();
  assert.equal(await page.innerText('#listCode'),codeFor(revised));
  assert.equal(await page.inputValue('#name'),'');
  assert.equal(await page.locator('.selected,.download').count(),0);
  assert.equal(await page.innerText('#progress'),'必交 0 / 5');
  assert.equal(await page.locator('.badge.changed').count(),2);
  await widthCheck(page,320);
  await widthCheck(page,1365);
  await accessibility(page,run,'revised checklist');
  await capture(page,run.id+'-revised');
  await page.fill('#name','补件组');
  for (const [row,id] of [[4,3],[3,5],[2,4],[1,1],[0,'multi']]) {
    assert(await page.isDisabled('#go'));
    await choose(page,row,id);
  }
  await generate(page,2);
  await collect(page,run.id+'/revision',['补件组-报名材料.pdf','补件组-资格复核.pdf'],[[31,32,1,4,5],[31,32,3]]);
  assert.match(await page.innerText('#message'),/旧成品/);
  await readList(page,source.update);
  await page.locator('#review').waitFor();
  assert.match(await page.innerText('#reviewTitle'),/相同/);
  await gone(page);
  await page.click('#acceptList');
  assert.equal(await page.locator('.selected').count(),0);
  await page.reload();
  await page.locator('#workspace').waitFor();
  run.checks.push('failed revision persists, cancel and retry, independent checklist codes, new proof, changed order, 5+3 pages, identical reimport');
}

async function negative(page,run) {
  await page.click('#reset');
  await readList(page,inputs.get('invalidList'));
  await page.locator('#listError').getByText(/UTF-8/).waitFor();
  assert(await page.isDisabled('#save'));
  await page.click('#keepList');
  assert.equal(await page.locator('.row').count(),4);
  await page.fill('#name','退回测试');
  await choose(page,3,3);
  await choose(page,1,2);
  for (const id of ['other','blank','oversize']) {
    await choose(page,0,id);
    assert(await page.locator('#go').isDisabled());
    assert.match(await page.locator('#alert').innerText(),/30 MiB/);
  }
  inputs.set('demo',path.join(dir,run.id,'demo',sampleFiles[0]));
  for (const [id,reason] of [['broken',/不完整/],['form',/交互表单/],['signed',/数字签名/],[2,/重复/],['demo',/练习/]]) {
    await choose(page,0,id);
    await page.click('#go');
    await page.locator('#message .fix').waitFor();
    assert.match(await page.locator('#message').innerText(),reason);
    await gone(page);
  }
  await pick(page,page.locator('#message .fix'),inputs.get(1));
  await choose(page,2,'blank');
  await page.fill('#name','改名测试');
  assert(await page.isDisabled('#go'));
  await widthCheck(page,320);
  await page.getByRole('button',{name:'跳过获奖证书',exact:true}).click();
  assert(await page.isEnabled('#go'));
  await widthCheck(page,1365);
  await choose(page,2,4);
  await generate(page,2);
  await choose(page,2,'blank');
  await gone(page);
  assert.equal(await page.locator('.selected').count(),4);
  assert(await page.locator('#go').isDisabled());
  await row(page,2).drop({files:[inputs.get(4),inputs.get(5)]});
  assert(await page.locator('#go').isDisabled());
  await row(page,2).drop({files:inputs.get(5)});
  assert(await page.locator('#go').isEnabled());
  assert.match(await row(page,2).innerText(),/虚构件-85/);
  await page.getByRole('button',{name:'移除获奖证书',exact:true}).click();
  await generate(page,2);
  await page.click('#reset');
  await gone(page);
  await page.click('#fill');
  await page.locator('#go:enabled').waitFor();
  await choose(page,0,1);
  assert(await page.locator('#go').isDisabled());
  assert.match(await page.locator('#hint').innerText(),/不能混合/);
  await choose(page,1,2);
  await choose(page,3,3);
  assert.equal(await page.inputValue('#name'),'');
  assert(await page.locator('#go').isDisabled());
  run.checks.push('bad encoding, extension, empty, oversized, corrupt, form, signature, duplicate, practice re-import, drops, replacement and recovery');
}
async function differentLabels(page,run) {
  await page.click('#reset');
  await page.click('#edit');
  await page.fill('#text','[资格材料]\n作品原件\n[匿名评审]\n作品匿名版');
  await page.click('#apply');
  await page.fill('#name','练习组');
  await choose(page,0,1);
  await row(page,1).locator('input').setInputFiles({
    name:'改名后.pdf',mimeType:'application/pdf',buffer:fs.readFileSync(inputs.get(1))
  });
  await page.click('#go');
  await page.locator('#message').getByText(/内容相同/).waitFor();
  await gone(page);
  assert.match(await page.innerText('#message'),/前缀/);
  await page.getByRole('button',{name:'返回检查选件'}).click();
  assert(await row(page,1).locator('.pick').evaluate(el=>el===document.activeElement));
  await page.click('#go');
  await page.getByRole('button',{name:'已核对匿名要求，显示下载'}).click();
  assert.equal(await page.locator('a.download').count(),2);
  await page.click('#rename');
  await page.fill('#filename-1','评审稿');
  await gone(page);
  await page.click('#go');
  await page.getByRole('button',{name:'确认共用，显示下载'}).click();
  assert.equal(await page.locator('a.download').count(),2);
  await choose(page,1,2);
  await gone(page);
  await generate(page,2);
  assert(!/内容相同/.test(await page.innerText('#message')));
  run.checks.push('copy with different label blocked until review, replacement, deliberate reuse');
}

async function anonymousReview(page,run) {
  await page.reload();
  await page.locator('#workspace').waitFor();
  await page.click('#edit');
  const title = '[匿名版（不署名）]';
  await page.fill('#text','[实名版]\n封面\n'+title+'\n封面');
  await page.click('#apply');
  await page.click('#save');
  assert.match(await page.innerText('#sharedRows'),/匿名.*共用/);
  await page.click('#closeShare');
  await page.fill('#name','练习甲');
  await choose(page,0,1);
  await page.click('#go');
  const edit = page.getByRole('button',{name:'编辑清单，分开选件'});
  await edit.waitFor();
  await gone(page);
  assert.match(await page.innerText('#message'),/共用.*封面.*前缀/);
  await widthCheck(page,320);
  await accessibility(page,run,'anonymous output review');
  await widthCheck(page,1365);
  await edit.press('Enter');
  await page.fill('#text','[实名版]\n实名封面\n'+title+'\n匿名封面');
  await page.click('#apply');
  await page.click('#acceptList');
  await gone(page);
  assert.equal(await page.locator('.row').count(),2);
  assert.equal(await page.inputValue('#name'),'');
  assert(await page.isDisabled('#go'));
  await choose(page,1,2);
  await choose(page,0,1);
  await page.fill('#name','练习甲');
  for (const second of [null,'练习甲【评审稿】','02-练习甲-评审稿','评审稿（练习甲）']) {
    if (second) await page.fill('#filename-1',second);
    await page.click('#go');
    const rename = page.getByRole('button',{name:'修改文件名',exact:true});
    await rename.waitFor();
    await gone(page);
    assert.doesNotMatch(await page.innerText('#message'),/共用/);
    await rename.press('Enter');
    assert(await page.locator('#filename-1').evaluate(el=>el===document.activeElement));
  }
  await page.fill('#filename-1','评审稿');
  await generate(page,2);
  assert.deepEqual(await page.locator('a.download').evaluateAll(links=>links.map(a=>a.download)),
    ['练习甲-实名版.pdf','评审稿.pdf']);
  run.checks.push('anonymous review, shared input split, reselect, prefix retained, edit and regenerate');
}

async function redactedReview(page,run) {
  await page.reload();
  await page.locator('#workspace').waitFor();
  await page.click('#edit');
  await page.fill('#text','[非脱敏版]\n封面\n[报告（脱敏版）]\n封面');
  await page.click('#apply');
  await page.click('#save');
  assert.match(await page.innerText('#sharedRows'),/脱敏.*共用/);
  await page.click('#closeShare');
  await page.fill('#name','编号甲');
  await choose(page,0,1);
  await page.click('#rename');
  await page.fill('#filename-1','02-编号甲-报告');
  await page.click('#go');
  const confirm = page.getByRole('button',{name:'已核对版本要求，显示下载',exact:true});
  await confirm.waitFor();
  await gone(page);
  const text = await page.innerText('#message');
  assert.match(text,/共用.*封面.*前缀.*按通知/);
  assert.doesNotMatch(text,/匿名件|已脱敏|编号甲/);
  await widthCheck(page,320);
  await accessibility(page,run,'redacted output review');
  await widthCheck(page,1365);
  await confirm.press('Enter');
  assert.deepEqual(await page.locator('a.download').evaluateAll(links=>links.map(a=>a.download)),
    ['编号甲-非脱敏版.pdf','02-编号甲-报告.pdf']);
  await page.fill('#filename-1','02-报告');
  await gone(page);
  await page.click('#go');
  await confirm.waitFor();
  await gone(page);
  assert.match(await page.innerText('#message'),/共用.*封面/);
  assert.doesNotMatch(await page.innerText('#message'),/前缀/);
  run.checks.push('redacted and original headings, numbered output, user confirmation, shared pages after rename');
}

async function history(page,run) {
  await page.click('#schools');
  await gone(page);
  const indexes = [0,1,2,3,4,5,8,9,10,11,12,13,14,15];
  assert.equal(await page.locator('.row').count(),16);
  for (const [id,index] of [...indexes.entries()].reverse()) await choose(page,index,id+1);
  await generate(page,3);
  await collect(page,run.id+'/history',schoolFiles,historyOrder);
  await page.check('#phd');
  await gone(page);
  await generate(page,2);
  await collect(page,run.id+'/conditional',schoolFiles.slice(0,2),historyOrder.slice(0,2));
  await page.check('#exception');
  await gone(page);
  assert(await page.locator('#go').isDisabled());
  await page.uncheck('#phd');
  await generate(page,1);
  assert.equal(await page.locator('.download').getAttribute('download'),schoolFiles[2]);
  await page.click('#custom');
  await gone(page);
  assert.equal(await page.locator('.selected').count(),0);
  run.checks.push('14 separate PDFs, actual 9/1/6 page order, conditional groups, mode switch');
}

async function narrow(page,run) {
  await page.locator('#edit').press('Enter');
  await page.fill('#text','[中文组名]\n输入项');
  await page.click('#cancelEdit');
  await widthCheck(page,320);
  await page.click('#edit');
  await page.fill('#text','[A]\nB\nB');
  await page.click('#apply');
  await page.locator('#editError:not(:empty)').waitFor();
  await page.click('#example');
  await page.click('#apply');
  await widthCheck(page,375);
  await capture(page,run.id+'-narrow');
  await page.click('#fill');
  await page.locator('#go:enabled').waitFor();
  await generate(page,2);
  await widthCheck(page,320);
  await getDownload(page,page.locator('.download').first(),run.id+'/narrow',sampleFiles[0]);
  await page.click('#reset');
  await gone(page);
  await widthCheck(page,390);
  await page.click('#edit');
  const long = '件'.repeat(50);
  await page.fill('#text','['+long+']\n'+long);
  await page.click('#apply');
  await choose(page,0,1);
  await page.fill('#name','预览');
  await widthCheck(page,320);
  await page.reload();
  await page.locator('#workspace').waitFor();
  assert.equal(await page.inputValue('#name'),'');
  assert.equal(await page.locator('.selected').count(),0);
  await gone(page);
  run.checks.push('320px editor and download, long labels, reload');
}

async function cancelAndRetry(page,run) {
  await widthCheck(page,1365);
  await page.click('#edit');
  const many = Array.from({length:8},(_,i)=>'['+(i+1)+']\n甲\n乙\n丙\n丁\n戊').join('\n\n');
  await page.fill('#text',many);
  await page.click('#apply');
  await page.click('#fill');
  await page.locator('#go:enabled').waitFor();
  await page.locator('#go').press('Enter');
  await page.locator('#cancelBuild').press('Enter');
  assert.match(await page.locator('#message').innerText(),/已取消/);
  assert.equal(await page.locator('.selected').count(),5);
  await gone(page);
  await generate(page,8);
  assert.equal(await page.locator('.ranges li').count(),40);
  await page.click('#reset');
  await gone(page);
  run.checks.push('cancel a 40-item batch, retry and check all eight results');
}

async function longRevision(page,run) {
  const makeLong = char=>'[清单]\n'+Array.from({length:40},(_,i)=>char.repeat(48)+String(i).padStart(2,'0')).join('\n');
  await page.click('#edit');
  await page.fill('#text',makeLong('甲'));
  await page.click('#apply');
  await page.fill('#name','虚构前缀');
  await page.click('#edit');
  await page.fill('#text',makeLong('乙'));
  await page.click('#apply');
  await page.locator('#review').waitFor();
  await widthCheck(page,320);
  assert((await page.innerText('#reviewSummary')).length < 100);
  assert((await page.innerText('#reviewRows')).includes('乙'.repeat(48)+'39'));
  assert(await page.locator('#review').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await page.click('#acceptList');
  await widthCheck(page,320);
  assert.equal(await page.innerText('#progress'),'必交 0 / 40');
  assert(await page.locator('#changeDetail').evaluate(el=>!el.open));
  await page.click('#changeDetail summary');
  await widthCheck(page,320);
  run.checks.push('40 maximum-length replacements, 320px summary and details');
}

async function sharedAndRenamed(page,run) {
  await page.reload();
  await page.locator('#workspace').waitFor();
  await widthCheck(page,1365);
  const original = '[报名]\n申请表\n在读证明\n\n[复核]\n作品\n在读证明';
  for (const text of [original,original+'?']) {
    await page.click('#edit');
    await page.fill('#text',text);
    await page.click('#apply');
    if (text === original) await page.fill('#name','甲队');
  }
  await page.locator('#review').waitFor();
  assert.match(await page.innerText('#reviewSummary'),/同步加入.*在读证明/);
  assert.match(await page.innerText('#reviewRows'),/在读证明.*报名.*必交.*复核.*同步加入/);
  await page.click('#acceptList');
  const review = page.locator('.order').nth(1);
  assert.match(await review.innerText(),/在读证明.*同步加入/);
  assert.doesNotMatch(await review.innerText(),/跳过/);
  await page.click('#save');
  await page.locator('#sharedWarning').waitFor();
  assert.match(await page.innerText('#sharedRows'),/在读证明.*报名.*必交.*复核.*同步加入/);
  assert.doesNotMatch(await page.innerText('#handoff'),/甲队|申请表|在读证明|作品|复核/);
  await widthCheck(page,320);
  await accessibility(page,run,'mixed requirements');
  await widthCheck(page,1365);
  const file = await getDownload(page,page.locator('#downloadList'),run.id+'/mixed',sharedName(original+'?'));
  assert.equal(fs.readFileSync(file,'utf8'),original+'?');
  await page.fill('#name','甲队');
  await choose(page,0,1);
  await choose(page,2,3);
  assert(await page.isDisabled('#go'));
  await choose(page,1,2);
  await page.click('#rename');
  await page.fill('#filename-0','甲队-正式报名');
  await generate(page,2);
  await collect(page,run.id+'/team-a',['甲队-正式报名.pdf','甲队-复核.pdf'],[[1,2],[3,2]]);
  await page.click('#rename');
  await gone(page);
  await page.fill('#name','乙队');
  assert.match(await page.innerText('#prefixTip'),/清除/);
  assert.match(await page.innerText('#prefixTip'),/3 项.*上次.*清空材料/);
  await widthCheck(page,320);
  await accessibility(page,run,'changed prefix');
  await widthCheck(page,1365);
  for (const i of [0,1,2]) {
    await choose(page,i,i+6);
    const tip=await page.innerText('#prefixTip');
    if (i<2) assert(tip.includes((2-i)+' 项仍沿用'));
    else assert.doesNotMatch(tip,/沿用/);
  }
  await generate(page,2);
  assert.equal(await page.locator('.download').first().getAttribute('download'),'乙队-报名.pdf');
  await page.click('#rename');
  await page.fill('#filename-1','乙队-复核资料');
  await gone(page);
  assert.equal(await page.inputValue('#filename-0'),'乙队-报名');
  await generate(page,2);
  await collect(page,run.id+'/team-b',['乙队-报名.pdf','乙队-复核资料.pdf'],[[6,7],[8,7]]);
  run.checks.push('required in one group, optional in another, blank sharing and two teams with new files and names');
}

async function contributorExercise(page,run) {
  await page.reload();
  await page.locator('#workspace').waitFor();
  await page.click('#fill');
  await page.locator('#go:enabled').waitFor();
  await generate(page,2);
  await page.click('#edit');
  const text=await page.inputValue('#text');
  assert.equal(text,example);
  await page.fill('#text',text+'?');
  await page.click('#apply');
  assert(!await page.isVisible('#review'));
  await gone(page);
  assert.match(await page.innerText('#changeSummary'),/现可不选.*参赛声明/);
  assert.match(await page.innerText('#changeRows'),/改为可选「参赛声明」/);
  await page.click('#fill');
  await page.locator('#go:enabled').waitFor();
  await generate(page,2);
  await collect(page,run.id+'/practice-change',sampleFiles,[[1,2],[2]],true);
  const labels=await page.locator('.ranges li span:last-child').allTextContents();
  assert.deepEqual(labels,['报名表','在读证明','在读证明']);
  run.checks.push('one-character exercise with default sample, only the declaration page drops');
}

async function filenameCheck(page,run,source) {
  await page.reload();
  await page.locator('#workspace').waitFor();
  await page.setViewportSize({width:1280,height:900});
  // Use the sender's original bytes under their revised filename. A fresh tab
  // has no older checklist to compare against and the text matches the demo.
  const wrong = put(run.id+'/mismatch/'+sharedName(revised),fs.readFileSync(source.file));
  const copy = put(run.id+'/mismatch/'+sharedName(revised).replace('.txt',' (1).txt'),fs.readFileSync(source.file));
  await readList(page,wrong);
  await page.locator('#review[open]').waitFor();
  assert.match(await page.innerText('#reviewTitle'),/文件名.*不一致/);
  assert.equal(await page.textContent('#reviewText'),example);
  const codes = await page.innerText('#reviewCodes');
  assert(codes.includes(codeFor(example)) && codes.includes(codeFor(revised)));
  assert(await page.isDisabled('#go') && await page.isDisabled('#save'));
  assert(await page.isHidden('#importFailure'));
  await capture(page,run.id+'-mismatch');
  await accessibility(page,run,'suggested filename disagrees with text');
  await widthCheck(page,320);
  assert(await page.locator('#review').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await page.keyboard.press('Escape');
  await page.locator('#importFailure').waitFor();
  assert(await page.isDisabled('#go') && await page.isDisabled('#save') && await page.isDisabled('#fill'));
  assert.equal(await page.innerText('#keepList'),'返回参赛示例');
  assert.match(await page.innerText('#hint'),/返回参赛示例/);
  assert.doesNotMatch(await page.innerText('#hint'),/原清单/);
  await pick(page,page.locator('#retryList'),copy);
  await page.locator('#review[open]').waitFor();
  assert.equal(await page.innerText('#reviewCodes'),codes);
  await pick(page,page.locator('#cancelList'),source.update);
  await page.locator('#origin').getByText('已导入').waitFor();
  await page.locator('#listCode').getByText(codeFor(revised)).waitFor();
  assert(await page.isHidden('#importFailure'));
  await page.setViewportSize({width:1280,height:900});
  await page.fill('#name','核对组');
  for (const [index,id] of [[4,3],[3,5],[2,4],[1,1],[0,2]]) await choose(page,index,id);
  await generate(page,2);
  await collect(page,run.id+'/checked-revision',['核对组-报名材料.pdf','核对组-资格复核.pdf'],[[2,1,4,5],[2,3]]);
  await capture(page,run.id+'-checked-revision');

  // Deliberate text edits can be accepted in the existing replacement review.
  await readList(page,wrong);
  await page.locator('#review[open]').waitFor();
  assert.equal(await page.locator('.selected').count(),5);
  assert.match(await page.innerText('#reviewLoss'),/选件和命名/);
  assert.match(await page.innerText('#reviewSummary'),/安全承诺/);
  await gone(page);
  await page.click('#acceptList');
  await page.locator('#listCode').getByText(codeFor(example)).waitFor();
  assert.equal(await page.locator('.selected').count(),0);
  assert.equal(await page.inputValue('#name'),'');
  await page.click('#save');
  const saved = await getDownload(page,page.locator('#downloadList'),run.id+'/renamed-list',sharedName(example));
  assert.equal(fs.readFileSync(saved,'utf8'),example);
  run.checks.push('mismatched filename and text, Esc, browser copy, retry, 4+2 pages, deliberate edit and corrected export');
}
async function start(engine,format,entry,from) {
  const channel = ['chrome','msedge'].includes(engine);
  assert(channel || ['chromium','firefox','webkit'].includes(engine),'Unknown browser');
  const browser = await (channel ? playwright.chromium : playwright[engine]).launch(channel ? {channel:engine} : {});
  const run = {
    id:engine+'-'+format, browser:engine, version:browser.version(), format,
    requests:0, externalRequests:0, browserInternal:0, origins:{}, errors:[], checks:[], a11y:[],
    isolation:engine === 'webkit' ? 'http(s) routes blocked' : 'context offline'
  };
  report.runs.push(run);
  console.log('Testing',run.id,run.version);
  let page;
  try {
    const context = await browser.newContext({
      offline:engine !== 'webkit',acceptDownloads:true,viewport:{width:1365,height:850},locale:'zh-CN'
    });
    // Playwright WebKit's simulated offline mode rejects even a blank file: URL on
    // Windows. Block HTTP(S) explicitly there and fail the run on any network attempt.
    if (engine === 'webkit') {
      await context.route(/^https?:/i,route=>route.abort('internetdisconnected'));
    }
    page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('dialog',dialog => dialog.accept());
    page.on('pageerror',e => run.errors.push('Script: '+e.message.slice(0,120)));
    page.on('console',msg => {
      if (msg.type() === 'error') run.errors.push('Console: '+msg.text().slice(0,120));
    });
    context.on('request',request => {
      run.requests++;
      if (!/^(file:|blob:|data:|about:)/.test(request.url())) {
        const url = new URL(request.url());
        const host = /^https?:$/.test(url.protocol) ? url.hostname : '';
        let origin = 'other';
        try { if (request.frame().page() === page) origin = 'page'; } catch { /* background requests */ }
        const group = [origin,url.protocol,host,request.resourceType()].join(' ');
        run.origins[group] = (run.origins[group] || 0) + 1;
        // Edge can open its own internal downloads UI. Count it separately only
        // when it is an edge: resource outside the tested page. No HTTP exemptions.
        if (origin === 'other' && url.protocol === 'edge:') run.browserInternal++;
        else run.externalRequests++;
      }
    });
    page.on('websocket',()=>run.externalRequests++);
    await page.goto(pathToFileURL(entry).href);
    await page.locator('#workspace').waitFor();
    const shared = await organizer(page,run);
    await receiver(page,run,from || shared);
    await revisionCheck(page,run,from || shared);
    await negative(page,run);
    await differentLabels(page,run);
    await history(page,run);
    await narrow(page,run);
    await cancelAndRetry(page,run);
    await longRevision(page,run);
    await sharedAndRenamed(page,run);
    await contributorExercise(page,run);
    await filenameCheck(page,run,from || shared);
    await anonymousReview(page,run);
    await redactedReview(page,run);
    assert.equal(run.externalRequests,0);
    assert.deepEqual(run.errors,[]);
    run.passed = true;
    console.log('PASS',run.id);
    return shared;
  } catch (e) {
    run.passed = false;
    console.error('FAIL',run.id,run.errors,run.origins);
    if (page) await capture(page,run.id+'-failure').catch(()=>{});
    throw e;
  } finally {
    await browser.close();
    writeReport();
  }
}

async function main() {
  console.log('Evidence:',path.relative(root,dir));
  const entries = targets();
  await createInputs();
  let previous;
  for (const [format,entry] of entries) for (const engine of engines) {
    previous = await start(engine,format,entry,previous);
  }
  report.status = 'passed';
  console.log(report.runs.length+' browser/format runs, '+report.documents.length+' verified PDF downloads.');
}
main().catch(error=>{
  report.status = 'failed';
  console.error(error);
  process.exitCode = 1;
}).finally(()=>{
  report.endedUTC = new Date().toISOString();
  writeReport();
});
