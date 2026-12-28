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
  if (!run.a11y.length) await page.evaluate(axe.source);
  const issues = await page.evaluate(async() => {
    // Stay within connect-src 'none'. Axe's optional stylesheet prefetch uses XHR.
    const result = await window.axe.run(document,{preload:false,runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
    return result.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]);
  });
  run.a11y.push({state,issues});
  assert.deepEqual(issues,[],'Automated accessibility violations on '+state+' '+JSON.stringify(issues));
}

async function organizer(page,run) {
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
  const shared = await getDownload(page,page.locator('#downloadList'),run.id+'/transfer','交齐了-空白清单.txt');
  assert.equal(fs.readFileSync(shared,'utf8'),example);
  await page.click('#reset');
  await gone(page);
  assert.equal(await page.inputValue('#name'),'');
  run.checks.push('practice pages, edit invalidation, blank share, reset, responsive layout');
  return shared;
}
async function receiver(page,run,source) {
  // First change the checklist so that a failed import cannot look like success.
  await page.click('#edit');
  await page.fill('#text','[旧清单]\n旧项目');
  await page.click('#apply');
  assert.equal(await page.locator('.row').count(),1);
  await readList(page,source.file);
  await page.locator('#origin').getByText('已导入').waitFor();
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
  const copy = await getDownload(page,page.locator('#downloadList'),run.id+'/reshared','交齐了-空白清单.txt');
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
async function negative(page,run) {
  await page.click('#reset');
  await readList(page,inputs.get('invalidList'));
  await page.locator('#alert').getByText(/UTF-8/).waitFor();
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
    await receiver(page,run,from || {file:shared,id:run.id});
    await negative(page,run);
    await history(page,run);
    await narrow(page,run);
    await cancelAndRetry(page,run);
    assert.equal(run.externalRequests,0);
    assert.deepEqual(run.errors,[]);
    run.passed = true;
    console.log('PASS',run.id);
    return {file:shared,id:run.id};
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
