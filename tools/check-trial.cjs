#!/usr/bin/env node
// Exercise only a byte-verified, locally rebuilt self-service trial. All files are synthetic.
'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parseArgs } = require('node:util');
const { unzipSync } = require('fflate');
const playwright = require('playwright');
const { version } = require('../package.json');
const { buildTrial } = require('./trial.cjs');
const { build } = require('./release.cjs');
require('../vendor/pdf-lib.js');

const { positionals, values } = parseArgs({
  allowPositionals:true, options:{browsers:{type:'string', default:'chromium,firefox'}}
});
assert.equal(positionals.length,1,'Usage: node tools/check-trial.cjs work/trial [--browsers chrome,firefox]');
const engines = values.browsers.split(',');
assert.equal(engines.length,new Set(engines).size);
assert(engines.every(id=>['chromium','firefox','webkit','chrome','msedge'].includes(id)));
const root = path.resolve(__dirname,'..');
const work = path.join(root,'work');
fs.mkdirSync(work,{recursive:true});
const dir = fs.mkdtempSync(path.join(work,'trial-check-'));
const kit = path.join(dir,'kit');
const app = 'JiaQile-'+version+'.html';
const zip = 'JiaQile-'+version+'-trial.zip';
const hash = data => createHash('sha256').update(data).digest('hex');
const names = { first:['青禾队-社团报名.pdf','青禾队-活动审核.pdf'],
  update:['青禾队补件-社团报名.pdf','青禾队补件-活动审核.pdf'] };
const report = {
  version, node:process.version, platform:process.platform, startedUTC:new Date().toISOString(),
  archive:zip, runs:[], status:'running'
};

async function extract() {
  const input = path.resolve(positionals[0]);
  assert.deepEqual(fs.readdirSync(input).sort(),[zip,'TRIAL-SHA256.txt'].sort());
  for (const name of [zip,'TRIAL-SHA256.txt']) assert(fs.lstatSync(path.join(input,name)).isFile());
  const data = fs.readFileSync(path.join(input,zip));
  assert(data.equals(await buildTrial()),'Trial ZIP differs from the build');
  report.archiveSHA256 = hash(data);
  assert.equal(fs.readFileSync(path.join(input,'TRIAL-SHA256.txt'),'utf8').trim(),hash(data)+'  '+zip);
  const entries = unzipSync(data);
  assert(build().get(app).equals(entries[app]),'Unexpected application in trial ZIP');
  for (const [name,bytes] of Object.entries(entries)) {
    assert(!/[\\:\0]/.test(name) && name.split('/').every(p=>p && p!=='.' && p!=='..'));
    const file = path.join(kit,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,bytes,{flag:'wx'});
  }
  report.appSHA256 = hash(entries[app]);
  report.startSHA256 = hash(entries['START.html']);
}

async function pick(page,button,name) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'),button.click()]);
  await chooser.setFiles(path.join(kit,name));
}
async function download(page,link,folder,name) {
  const [d] = await Promise.all([page.waitForEvent('download'),link.click()]);
  assert.equal(d.suggestedFilename().normalize('NFC'),name);
  fs.mkdirSync(path.join(dir,folder),{recursive:true});
  const destination = path.join(dir,folder,name);
  assert(!fs.existsSync(destination));
  await d.saveAs(destination);
  assert.equal(await d.failure(),null);
  const bytes = fs.readFileSync(destination);
  return {file:folder+'/'+name,bytes:bytes.length,sha256:hash(bytes)};
}
async function capture(page,run,label) {
  // Screenshot helper styles would violate WebKit's strict local-page CSP.
  if (run.browser==='webkit') return;
  const file = run.browser+'-'+label+'.png';
  await page.screenshot({path:path.join(dir,file),fullPage:true,animations:'disabled'});
  run.screenshots.push(file);
}
async function widths(page) {
  for (const width of [320,375,1280]) {
    await page.setViewportSize({width,height:850});
    const size = await page.locator('html').evaluate(el=>[el.clientWidth,el.scrollWidth]);
    assert.equal(size[0],size[1],'Horizontal overflow at '+width);
  }
}

async function generate(page,run,round) {
  const extra = round==='update';
  await pick(page,page.locator('#read'),extra ? '补件/社团清单-新版.txt' : '练习/社团清单.txt');
  if (extra) {
    await page.locator('#review').waitFor();
    assert.match(await page.innerText('#reviewSummary'),/改为必交.*获奖证明/);
    assert.equal(await page.locator('.download').count(),0);
    await capture(page,run,'review');
    await page.click('#acceptList');
    assert.match(await page.innerText('#changeSummary'),/改为必交.*获奖证明/);
    assert.equal(await page.inputValue('#name'),'');
  }
  await page.locator('#origin').getByText('已导入').waitFor();
  await page.locator('#progress').getByText(extra ? '必交 0 / 4' : '必交 0 / 3').waitFor();
  await page.locator('#codeLine').waitFor();
  const code = await page.innerText('#listCode');
  if (extra) assert.notEqual(code,run.firstCode);
  run[round+'Code'] = code;
  assert.equal(await page.locator('.selected,.download').count(),0,'Stale selections or links');
  await page.fill('#name',extra?'青禾队补件':'青禾队');
  const inputs = ['练习/A-72-报名表.pdf','练习/A-13-培训记录.pdf','补件/A-48-获奖证明.pdf','练习/A-26-活动说明.pdf'];
  for (const i of extra ? [3,1,0,2] : [3,1,0]) {
    assert(await page.locator('#go').isDisabled());
    await pick(page,page.locator('.row').nth(i).locator('.pick'),inputs[i]);
  }
  await page.click('#go');
  const links = page.locator('a.download');
  await links.first().waitFor();
  assert.equal(await links.count(),2);
  assert.match(await page.innerText('#message'),/仅供练习/);
  const docs = [];
  for (const [i,name] of names[round].entries()) {
    const artifact = await download(page,links.nth(i),run.browser+'/'+round,name);
    const pdf = await PDFLib.PDFDocument.load(fs.readFileSync(path.join(dir,artifact.file)),{updateMetadata:false});
    artifact.pages = pdf.getPageCount();
    assert.equal(artifact.pages,i===0 && extra ? 4 : 3);
    docs.push(artifact);
  }
  run.rounds[round] = docs;
  await capture(page,run,round);
  return docs.map(d=>path.join(dir,d.file));
}

async function check(page,run,label,files,expect) {
  await page.locator('#checkFiles').setInputFiles(files);
  await page.locator('#verdict[data-state="'+expect+'"]').waitFor({state:'attached'});
  run.checks.push({label,verdict:expect});
}
async function feedback(page,run) {
  const outcome = page.locator('#feedbackOutcome');
  const step = page.locator('#feedbackStep');
  const text = page.locator('#feedbackText');
  const first = page.locator('#feedbackFirst');
  assert(await page.locator('#saveNote').isDisabled());
  assert.equal(await outcome.inputValue(),'');
  assert.equal(await step.inputValue(),'');
  assert(await text.evaluate(el=>el.readOnly));
  await outcome.selectOption('done');
  await step.selectOption('verify');
  const basic = await text.inputValue();
  assert(basic.trim());
  await first.selectOption('right');
  const preview = await text.inputValue();
  assert.notEqual(preview,basic);
  assert(preview.trim());
  assert(!/(?:\.pdf|[\\/:]Users|file:|fakepath|青禾队|外部名字|A-\d\d-)/i.test(preview));
  await widths(page);
  await page.setViewportSize({width:375,height:820});
  await capture(page,run,'feedback');
  run.feedback = await download(page,page.locator('#saveNote'),run.browser,'交齐了-试用反馈.txt');
  assert(fs.readFileSync(path.join(dir,run.feedback.file)).equals(Buffer.from(preview)),'Saved note differs from preview');
  await page.click('#clearNote');
  assert.equal(await outcome.inputValue(),'');
  assert.equal(await step.inputValue(),'');
  assert.equal(await text.inputValue(),'');
  assert.equal(await first.inputValue(),'');
  assert(await page.locator('#saveNote').isDisabled());
  await outcome.selectOption('stuck');
  await step.selectOption('list');
  assert((await text.inputValue()).trim() && await text.inputValue()!==preview);
  await page.click('#clearNote');
  run.checks.push({label:'feedback preview, UTF-8 download and reset',verdict:'pass'});
}

async function exercise(context,run) {
  const start = await context.newPage();
  const tested = new Set([start]);
  context.on('request',r=>{
    if (/^(file:|blob:|data:|about:)/.test(r.url())) return;
    let internal = false;
    try { internal = r.url().startsWith('edge:') && !tested.has(r.frame().page()); }
    catch { /* background request with no frame */ }
    if (internal) run.browserInternal++;
    else run.externalRequests++;
  });
  const observe = page=>{
    tested.add(page);
    page.on('dialog',dialog=>dialog.accept());
    page.on('pageerror',()=>run.scriptErrors++);
    page.on('console',msg=>{ if (msg.type()==='error') run.consoleErrors++; });
    page.on('websocket',()=>run.externalRequests++);
  };
  observe(start);
  await start.goto(pathToFileURL(path.join(kit,'START.html')).href);
  await widths(start);
  await capture(start,run,'start');
  const [page] = await Promise.all([context.waitForEvent('page'),start.click('#launch')]);
  observe(page);
  await page.waitForURL(pathToFileURL(path.join(kit,app)).href);
  await page.locator('#workspace').waitFor();
  assert.equal(await start.innerText('#prefix'),'青禾队');
  assert.deepEqual(await start.locator('.expected span').allTextContents(),names.first);
  const first = await generate(page,run,'first');
  await start.bringToFront();
  assert.equal(await start.inputValue('#round'),'first');
  await check(start,run,'only one PDF',[first[0]],'fail');
  await check(start,run,'initial reverse order',[first[1],first[0]],'pass');
  const renamed = path.join(dir,run.browser,'外部名字.pdf');
  fs.copyFileSync(first[0],renamed,fs.constants.COPYFILE_EXCL);
  await check(start,run,'incorrect name',[renamed,first[1]],'fail');
  await check(start,run,'corrected initial',first,'pass');
  await start.click('#switchRound');
  assert.equal(await start.inputValue('#round'),'update');
  assert.equal(await start.innerText('#prefix'),'青禾队补件');
  assert.deepEqual(await start.locator('.expected span').allTextContents(),names.update);
  await widths(start);
  assert.match(await start.textContent('#firstOrder'),/A-48/);
  await start.locator('#verdict[data-state="idle"]').waitFor({state:'attached'});
  await check(start,run,'outdated pair',first,'fail');
  assert.match(await start.innerText('#verdict'),/青禾队补件/);
  await page.bringToFront();
  const update = await generate(page,run,'update');
  assert.notEqual(run.rounds.first[0].sha256,run.rounds.update[0].sha256);
  assert.equal(run.rounds.first[1].sha256,run.rounds.update[1].sha256);
  assert.equal(new Set([...first,...update].map(f=>path.basename(f))).size,4);
  await start.bringToFront();
  await check(start,run,'mixed rounds',[update[0],first[1]],'fail');
  await check(start,run,'updated reverse order',[update[1],update[0]],'pass');
  await capture(start,run,'verified');
  await start.click('#order summary');
  await start.click('#help summary');
  await feedback(start,run);
  assert.equal(run.externalRequests,0);
  assert.equal(run.scriptErrors,0);
  assert.equal(run.consoleErrors,0);
  run.passed = true;
}

async function main() {
  console.log('Evidence:',path.relative(root,dir));
  await extract();
  for (const id of engines) {
    const channel = ['chrome','msedge'].includes(id);
    const browser = await (channel ? playwright.chromium : playwright[id]).launch(channel ? {channel:id} : {});
    const run = {browser:id,version:browser.version(),isolation:id==='webkit'?'http(s) routes blocked':'context offline',
      widths:[320,375,1280],externalRequests:0,browserInternal:0,scriptErrors:0,consoleErrors:0,
      checks:[],rounds:{},screenshots:[],passed:false};
    report.runs.push(run);
    console.log('Testing',id,run.version);
    try {
      const context = await browser.newContext({offline:id!=='webkit',locale:'zh-CN',acceptDownloads:true});
      context.setDefaultTimeout(12000);
      if (id==='webkit') await context.route(/^https?:/i,r=>r.abort('internetdisconnected'));
      await exercise(context,run);
      console.log('PASS',id);
    } finally {
      await browser.close();
    }
  }
  report.status = 'passed';
}
main().catch(e=>{
  report.status = 'failed';
  console.error(e);
  process.exitCode = 1;
}).finally(()=>{
  report.endedUTC = new Date().toISOString();
  fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
});
