#!/usr/bin/env node
// Generate a reviewable snapshot and release assets. No Git mutations or remote operations.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { build,zip } = require('./release.cjs');
const { buildTrial } = require('./trial.cjs');
const { version } = require('../package.json');
const root = fs.realpathSync(path.resolve(__dirname,'..'));
const prefix = 'JiaQile-'+version;
const digest = b=>createHash('sha256').update(b).digest('hex');

// Never use recursive discovery here. Review new entries before including them.
const sources = [
  '.gitattributes','.gitignore','AGENTS.md','CHANGELOG.md','CODE_OF_CONDUCT.md',
  'CODEX-TASK.md','CONTRIBUTING.md','LICENSE','QUICKSTART.txt','README.md','README.en.md',
  'SECURITY.md','app.js','core.js','index.html','package-lock.json','package.json',
  'pdf.js','rules.js','style.css','examples/competition.txt','examples/competition-revised.txt',
  'examples/course-directory.txt','examples/course-handouts.txt','docs/COURSE.md','docs/PAIRS.md',
  'vendor/THIRD-PARTY-NOTICES.txt','vendor/pdf-lib.js',
  '.github/ISSUE_TEMPLATE/bug_report.md','.github/ISSUE_TEMPLATE/checklist.md',
  '.github/ISSUE_TEMPLATE/feedback.md','.github/ISSUE_TEMPLATE/scenario.md','.github/ISSUE_TEMPLATE/config.yml',
  '.github/PULL_REQUEST_TEMPLATE.md','.github/workflows/ci.yml',
  'docs/ARCHITECTURE.md','docs/PILOT.md','docs/PRERELEASE.md','docs/RELEASING.md',
  'docs/RESEARCH.md','docs/VALIDATION.md','docs/images/practice.png','docs/images/revision.png',
  'tests/checklist.test.cjs','tests/controller.test.cjs','tests/pdf.test.cjs',
  'tests/pilot.test.cjs','tests/release.test.cjs','tests/trial.test.cjs','tests/workflow.test.cjs',
  'tools/browser-check.cjs','tools/bundle.cjs','tools/check-trial.cjs','tools/open-in-reader.cjs',
  'tools/pilot.cjs','tools/prepare-preview.cjs','tools/release.cjs','tools/trial.cjs',
  'tools/verify-downloads.py','tools/verify-trial.py',
  'trial/check.js','trial/start.css','trial/start.html','trial/start.js'
].sort();

function snapshot() {
  const entries = {};
  assert.equal(new Set(sources).size,sources.length);
  for (const name of sources) {
    const file = path.join(root,name);
    assert.equal(fs.realpathSync(file),file);
    assert(fs.lstatSync(file).isFile(),'Expected a regular file: '+name);
    const bytes = fs.readFileSync(file);
    const key = 'JiaQile/'+name;
    if (name.endsWith('.png')) entries[key] = bytes;
    else {
      const text = bytes.toString('utf8');
      assert(Buffer.from(text).equals(bytes) && !text.includes('\0'));
      entries[key] = text.replace(/\r\n?/g,'\n');
    }
  }
  return entries;
}

async function collect() {
  const files = new Map();
  const source = snapshot();
  files.set(prefix+'-reviewed-source.zip',zip(source));
  files.set('PRERELEASE.md',Buffer.from(source['JiaQile/docs/PRERELEASE.md']));
  for (const [name,bytes] of build()) files.set('assets/'+name,bytes);
  const trial = await buildTrial();
  const archive = prefix+'-trial.zip';
  files.set('assets/'+archive,trial);
  files.set('assets/TRIAL-SHA256.txt',Buffer.from(digest(trial)+'  '+archive+'\n'));
  const sums = Array.from(files,([key,bytes])=>digest(bytes)+'  '+key+'\n').join('');
  files.set('REVIEW-SHA256.txt',Buffer.from(sums));
  return files;
}

async function prepare(target,check) {
  const files = await collect();
  if (!check) fs.mkdirSync(target,{recursive:true});
  assert(fs.lstatSync(target).isDirectory());
  if (!check) {
    assert.equal(fs.readdirSync(target).length,0,'Use a fresh directory or --check.');
    fs.mkdirSync(path.join(target,'assets'));
    for (const [name,bytes] of files) fs.writeFileSync(path.join(target,name),bytes,{flag:'wx'});
  }
  for (const group of ['','assets']) {
    const dir = path.join(target,group);
    assert(fs.lstatSync(dir).isDirectory());
    const names = Array.from(files.keys()).filter(key=>group ? key.startsWith('assets/') : !key.includes('/'))
      .map(key=>path.basename(key));
    if (!group) names.push('assets');
    assert.deepEqual(fs.readdirSync(dir).sort(),names.sort(),'Review file list changed');
  }
  for (const [key,bytes] of files) {
    const file = path.join(target,key);
    assert(fs.lstatSync(file).isFile() && fs.readFileSync(file).equals(bytes),'Mismatch: '+key);
  }
  console.log('Verified local candidate.',sources.length,'source files, 5 release assets. No publication.');
}
if (require.main===module) {
  const args=process.argv.slice(2);
  const check=args[0]==='--check';
  if (check) args.shift();
  assert(args.length<=1 && !args[0]?.startsWith('-'),'Usage: node tools/prepare-preview.cjs [--check] [directory]');
  prepare(path.resolve(args[0] || 'work/public-test'),check).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={sources,snapshot,collect};
