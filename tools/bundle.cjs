// Run after npm ci --ignore-scripts. --check rebuilds in memory without writing vendor.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const pins = {
  'pdf-lib': '1.17.1', '@pdf-lib/standard-fonts': '1.0.0', '@pdf-lib/upng': '1.0.1',
  pako: '1.0.11', tslib: '1.14.1',
};
const dest = path.resolve(__dirname, '..', 'vendor');
const installed = path.resolve(__dirname, '..', 'node_modules');
const check = process.argv[2] === '--check';
assert(process.argv.length === (check ? 3 : 2), 'Usage: node tools/bundle.cjs [--check]');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
const modules = [], ids = new Map(), packages = new Map();

function checkPins() {
  const { devDependencies } = require('../package.json');
  const { packages: lock } = require('../package-lock.json');
  for (const [name, version] of Object.entries(pins)) {
    const entry = lock['node_modules/' + name];
    assert.equal(devDependencies[name], version, 'Review the manifest pin for ' + name);
    assert.equal(entry?.version, version, 'Review the lockfile pin for ' + name);
    const archive = name + '/-/' + path.posix.basename(name) + '-' + version + '.tgz';
    assert(entry.resolved === 'https://registry.npmjs.org/' + archive, 'Review package source for ' + name);
    assert(/^sha512-[A-Za-z0-9+/]{86}==$/.test(entry.integrity), 'Expected SHA-512 integrity for ' + name);
  }
}

function identify(file) {
  let dir = path.dirname(file);
  while (dir !== installed && dir !== path.dirname(dir)) {
    const pkg = path.join(dir, 'package.json');
    if (fs.existsSync(pkg)) {
      const {name, version, license} = JSON.parse(read(pkg));
      if (name) {
        assert(Object.hasOwn(pins, name), 'Dependency is not on the allowlist');
        assert.equal(dir, path.join(installed, name), 'Use the project lockfile and a clean npm ci');
        assert.equal(version, pins[name], 'Unexpected dependency ' + name + '@' + version);
        packages.set(name, {dir, version, license});
        return name;
      }
    }
    dir = path.dirname(dir);
  }
  throw Error('Module without package metadata');
}

// Preserve CommonJS require order and circular references. Only literal imports are supported.
function visit(file) {
  assert(file.startsWith(installed + path.sep), 'Dependency must be installed locally');
  if (ids.has(file)) return ids.get(file);
  const id = modules.push(null) - 1;
  ids.set(file, id);
  const name = identify(file);
  const local = createRequire(file);
  let src = read(file);
  if (file.endsWith('.json')) {
    src = 'module.exports = ' + JSON.stringify(JSON.parse(src)) + ';';
  } else {
    assert(file.endsWith('.js'));
    src = src.replace(/^\s*\/\/[#@]\s*sourceMappingURL=.*$/gm, '')
      .replace(/\brequire\s*\(\s*(['"])([^'"]+)\1\s*\)/g, (_, quote, spec) =>
        'load(' + visit(local.resolve(spec)) + ')');
    assert(!/\brequire\s*\(/.test(src), 'Cannot bundle dynamic import');
  }
  // Prevent tslib's UMD wrapper from adding helpers to the host page.
  const shim = name === 'tslib' ? 'var global = {}, define;\n' : '';
  modules[id] = 'function(module, exports, load) {\n' + shim + src + '\n}';
  return id;
}

function notices() {
  const rows = ['JiaQile / bundled dependencies', '',
    'This is a repackaged distribution. The CommonJS import calls have been linked',
    'to local module IDs, source map directives omitted, and tslib globals isolated.',
    'Original license notices follow. Pako retains its per-file zlib notices.'];
  for (const name of Object.keys(pins)) {
    const {dir, version, license} = packages.get(name);
    const title = name + '@' + version + ' (' + license + ')';
    rows.push('', title, '='.repeat(title.length));
    const files = fs.readdirSync(dir).filter(f => /^(?:license|notice|copyrightnotice)(\..+)?$/i.test(f)).sort();
    assert(files.length > 0, 'Missing license for ' + name);
    for (const f of files) rows.push('', read(path.join(dir, f)).trim());
    if (name === 'pako') {
      const source = read(path.join(dir, 'lib', 'zlib', 'inflate.js'));
      const zlib = source.match(/\/\/ \(C\)[\s\S]*?source distribution\./);
      assert(zlib);
      rows.push('', zlib[0].replace(/^\/\/ ?/gm, ''));
    }
  }
  return rows.join('\n') + '\n';
}

async function build() {
  checkPins();
  const entry = visit(require.resolve(path.join(installed, 'pdf-lib')));
  const output = [
    '/*! pdf-lib 1.17.1 | repackaged CommonJS modules | see THIRD-PARTY-NOTICES.txt */',
    '(function() {',
    'var factories = [', modules.join(',\n'), '];',
    'var cache = [];',
    'function load(i) {',
    '  if (cache[i]) return cache[i].exports;',
    '  var m = cache[i] = {exports:{}};',
    '  factories[i].call(m.exports, m, m.exports, load);',
    '  return m.exports;',
    '}',
    'globalThis.PDFLib = load(' + entry + ');',
    '})();', ''
  ].join('\n');
  assert(!/\beval\s*\(|\bnew\s+Function\b|sourceMappingURL|[a-zA-Z]:\\{1,2}Users\\/.test(output));
  const licenses = notices();
  const context = vm.createContext({setTimeout, clearTimeout}, {codeGeneration:{strings:false, wasm:false}});
  vm.runInContext('globalThis.self=globalThis; globalThis.window=globalThis;', context);
  vm.runInContext(output, context);
  assert.equal(typeof context.require, 'undefined');
  assert.equal(context.__awaiter, undefined);
  const pages = await vm.runInContext(
    '(async () => {' +
    ' const doc=await PDFLib.PDFDocument.create();' +
    ' const page=doc.addPage([300,420]); page.drawText("JiaQile offline");' +
    ' const copy=await PDFLib.PDFDocument.load(await doc.save());' +
    ' const result=await PDFLib.PDFDocument.create();' +
    ' const [p]=await result.copyPages(copy,[0]); result.addPage(p);' +
    ' return (await PDFLib.PDFDocument.load(await result.save())).getPageCount();' +
    '})()', context);
  assert.equal(pages, 1);
  if (!check) fs.mkdirSync(dest, {recursive:true});
  for (const [name, content] of [['pdf-lib.js', output], ['THIRD-PARTY-NOTICES.txt', licenses]]) {
    const file = path.join(dest, name);
    if (check) assert(read(file) === content, name + ' differs from the pinned dependency rebuild');
    else fs.writeFileSync(file, content);
  }
  console.log(check ? 'Verified bundle and notices.' : 'Built bundle and notices.',
    modules.length, 'modules,', Buffer.byteLength(output), 'bytes. VM create/load/copy/save/reload OK.');
}
build().catch(e => { console.error(e); process.exitCode = 1; });
