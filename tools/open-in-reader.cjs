#!/usr/bin/env node
// Open the saved test downloads with Firefox's built-in PDF viewer, not the merger.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const { firefox } = require('playwright');

const work = fs.realpathSync(path.resolve(__dirname,'../work'));
const base = fs.realpathSync(path.resolve(process.argv[2] || '.'));
assert(path.dirname(base) === work && /^browser-[a-z0-9]+$/i.test(path.basename(base)),
  'Use a browser-check.cjs work/browser-... directory');
const digest = data => createHash('sha256').update(data).digest('hex');
function local(file) {
  const real = fs.realpathSync(path.join(base,file));
  assert(real.startsWith(base+path.sep) && fs.statSync(real).isFile(),'Invalid test file');
  return real;
}

async function main() {
  const bytes = fs.readFileSync(local('report.json'));
  const report = JSON.parse(bytes);
  assert.equal(report.status,'passed');
  assert(report.documents.length > 0);
  const seen = new Set();
  const result = {reportSHA256:digest(bytes),reader:'Firefox PDF.js',offline:true,network:0,documents:[],pages:0};
  const output = fs.mkdtempSync(path.join(base,'viewer-'));
  const browser = await firefox.launch({firefoxUserPrefs:{'pdfjs.disabled':false}});
  try {
    result.version = browser.version();
    const context = await browser.newContext({offline:true,viewport:{width:990,height:1000}});
    context.on('request',r=>{if (/^https?:/i.test(r.url())) result.network++;});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    for (const doc of report.documents) {
      const file = local(doc.folder+'/'+doc.name);
      assert.equal(digest(fs.readFileSync(file)),doc.sha256);
      // Identical files from different engines/entry points need only one visual pass.
      if (seen.has(doc.sha256)) continue;
      seen.add(doc.sha256);
      await page.goto(pathToFileURL(file).href);
      const pages = page.locator('#viewer .page[data-page-number]');
      await pages.first().waitFor();
      await pages.nth(doc.pageCount-1).waitFor({state:'attached'});
      assert.equal(await pages.count(),doc.pageCount);
      const ids = [];
      for (let i=0;i<doc.pageCount;i++) {
        const current = pages.nth(i);
        await current.scrollIntoViewIfNeeded();
        const text = current.locator('.textLayer');
        await text.waitFor();
        await current.locator('canvas').first().waitFor();
        const marker = (await text.textContent()).match(/(SAMPLE|CHECK)\s*(?:\/\s*)?(\d+)/);
        assert(marker,'Missing marker on page '+(i+1));
        assert.equal(marker[1],doc.marker);
        ids.push(Number(marker[2]));
        if (doc.folder.endsWith('/demo') && seen.size<=2) {
          await page.screenshot({path:path.join(output,'demo-'+seen.size+'-page-'+(i+1)+'.png')});
        }
      }
      assert.deepEqual(ids,doc.expectedIds);
      result.pages += ids.length;
      result.documents.push({name:doc.name,sha256:doc.sha256,ids});
    }
    assert.equal(result.network,0);
    result.status = 'passed';
    fs.writeFileSync(path.join(output,'reader.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
    console.log('Firefox',result.version,'opened',seen.size,'distinct files and verified',result.pages,'pages');
    console.log('Evidence:',path.basename(output));
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
