#!/usr/bin/env node
// Offline, opt-in self-test. The released application remains byte-identical.
'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { build, zip } = require('./release.cjs');
const { assets, cases, sourceName } = require('./pilot.cjs');
const { version } = require('../package.json');
const app = 'JiaQile-' + version + '.html';
const name = 'JiaQile-' + version + '-trial.zip';
const hash = (value,encoding='hex') => createHash('sha256').update(value).digest(encoding);
const text = file => fs.readFileSync(path.join(__dirname,'../trial',file),'utf8')
  .replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');

function guide(first,update) {
  const css = text('start.css');
  const placeholder = '/*TRIAL_DATA*/ null';
  const source = text('start.js');
  assert.equal(source.split(placeholder).length,2);
  const data = JSON.stringify({version,first,update});
  const script = text('check.js') + '\n' + source.replace(placeholder,() => data);
  assert(!/<\/script|<!--/i.test(script) && !/<\/style/i.test(css));
  let html = text('start.html');
  for (const [key,value] of Object.entries({
    CSS_HASH:'sha256-'+hash(css,'base64'), JS_HASH:'sha256-'+hash(script,'base64'),
    CSS:css, JS:script, APP:app, VERSION:version
  })) {
    const token = '@@'+key+'@@';
    assert.equal(html.split(token).length,2);
    html = html.replace(token,() => value);
  }
  return html;
}

async function trialFiles() {
  const application = build().get(app);
  const materials = await assets();
  const c = cases[0];
  const base = materials['核对用/A-参考清单.txt'];
  const update = base.replace('获奖证明?','获奖证明');
  assert.notEqual(base,update);
  const files = { 'START.html':'', [app]:application, '练习/社团清单.txt':base };
  const selected = new Map();
  const answers = async (spec,counts,prefix) => {
    const plan = JQL.plan(JQL.custom(spec),{name:prefix},selected);
    assert.equal(plan.missing.length,0);
    const documents = await JQL_PDF.assemble(plan.outputs,selected);
    assert.deepEqual(documents.map(d=>d.pages),counts);
    return documents.map(doc=>{
      assert(doc.practice && doc.bytes.length < 65536);
      return {name:doc.name,size:doc.bytes.length,data:Buffer.from(doc.bytes).toString('base64')};
    });
  };
  function select(i) {
    const input = sourceName(c,i);
    const bytes = materials[(i===2?'一周后/':'')+c.folder+'/'+input];
    files[(i===2?'补件/':'练习/')+input] = bytes;
    selected.set('local_'+c.labels[i],new File([bytes],input,{type:'application/pdf'}));
  }
  for (const i of [0,1,3]) select(i);
  const first = await answers(base,[3,3],c.prefix);
  files['补件/社团清单-新版.txt'] = update;
  select(2);
  const revised = await answers(update,[4,3],c.prefix+'补件');
  // Use four distinct names in one downloads folder. The second document
  // changes name only, so its recorded reference bytes must still match.
  assert.equal(new Set([...first,...revised].map(r=>r.name)).size,4);
  assert.equal(first[1].data,revised[1].data);
  files['START.html'] = guide(first,revised);
  files['先读我.txt'] = [
    '交齐了 · 自助试用 '+version,
    '先完整解压到新文件夹。双击 START.html 开始，打开应用后保留试用页。',
    '练习和补件文件夹都是虚构材料。核对、反馈均可跳过，不需要联系任何人。',
    '界面为简体中文。只用可信的桌面浏览器，不在聊天软件中预览。',
    '只需使用工具时直接打开 '+app+'。请自行提交，练习件不可提交。',
    'This kit is optional. Extract the whole archive and open START.html on your desktop.',
    'Use only the fictional files for the exercise. No account, uploads or automatic feedback.',
    'The application HTML includes its MIT license and third-party notices.',''
  ].join('\n');
  files.LICENSE = fs.readFileSync(path.join(__dirname,'../LICENSE'),'utf8').replace(/\r\n?/g,'\n');
  return files;
}

async function buildTrial() { return zip(await trialFiles()); }
async function output(directory,check) {
  const data = await buildTrial();
  const files = { [name]:data, 'TRIAL-SHA256.txt':Buffer.from(hash(data)+'  '+name+'\n') };
  if (!check) fs.mkdirSync(directory,{recursive:true});
  assert(fs.lstatSync(directory).isDirectory());
  if (!check) {
    assert.equal(fs.readdirSync(directory).length,0,'Choose an empty directory or use --check.');
    for (const [key,value] of Object.entries(files)) fs.writeFileSync(path.join(directory,key),value,{flag:'wx'});
  }
  assert.deepEqual(fs.readdirSync(directory).sort(),Object.keys(files).sort());
  for (const [key,value] of Object.entries(files)) {
    const file = path.join(directory,key);
    assert(fs.lstatSync(file).isFile() && fs.readFileSync(file).equals(value),'Check '+key);
  }
  console.log('Trial verified.',name,hash(data));
}
if (require.main === module) {
  const args = process.argv.slice(2);
  const check = args[0] === '--check';
  if (check) args.shift();
  assert(args.length<=1 && !args[0]?.startsWith('-'),'Usage: node tools/trial.cjs [--check] [directory]');
  output(path.resolve(args[0] || 'work/trial'),check).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports = { trialFiles, buildTrial };
