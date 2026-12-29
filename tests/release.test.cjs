'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { crc32 } = require('node:zlib');
const { build, standalone } = require('../tools/release.cjs');
const { version } = require('../package.json');

const js = ['vendor/pdf-lib.js', 'rules.js', 'core.js', 'pdf.js', 'app.js'];
const allowed = ['index.html', 'style.css', ...js, 'examples/competition.txt','examples/competition-revised.txt',
  'QUICKSTART.txt', 'LICENSE', 'vendor/THIRD-PARTY-NOTICES.txt'];
const read = name => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8')
  .replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const digest = (data, format = 'hex') => createHash('sha256').update(data).digest(format);
const prefix = 'JiaQile-' + version;
const single = prefix + '.html', archive = prefix + '-offline.zip';
const outputs = build();

test('安装前核对开发依赖的公开来源、完整性字段和精确版本', () => {
  const manifest = require('../package.json');
  const { packages } = require('../package-lock.json');
  assert.deepEqual(packages[''].devDependencies, manifest.devDependencies);
  assert.equal(Object.keys(manifest.dependencies || {}).length, 0);
  for (const [name, version] of Object.entries(manifest.devDependencies)) {
    assert.equal(packages['node_modules/' + name]?.version, version, name);
  }
  for (const [folder, entry] of Object.entries(packages)) {
    if (!folder) continue;
    const name = folder.split('node_modules/').at(-1);
    const archive = name + '/-/' + path.posix.basename(name) + '-' + entry.version + '.tgz';
    assert(entry.dev && entry.resolved === 'https://registry.npmjs.org/' + archive, name);
    assert(/^sha512-[A-Za-z0-9+/]{86}==$/.test(entry.integrity), name);
  }
});

test('发行包两次构建逐字节一致，校验清单只列两个交付文件', () => {
  assert.deepEqual([...outputs.keys()], [single, archive, 'SHA256SUMS.txt']);
  for (const [name, bytes] of build()) assert(bytes.equals(outputs.get(name)), name);
  assert.equal(outputs.get('SHA256SUMS.txt').toString(),
    [single, archive].map(name => digest(outputs.get(name)) + '  ' + name + '\n').join(''));
});

test('页面和试用者可核对的版本号匹配本次构建，避免沿用旧版本',()=>{
  const label='<span id="appVersion">交齐了 '+version+'</span>';
  assert(read('index.html').includes(label));
  assert(outputs.get(single).toString('utf8').includes(label));
});

test('ZIP 目录、条目、CRC32 和内容逐项对应离线白名单', () => {
  const zip = outputs.get(archive);
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  assert.equal(zip.readUInt16LE(end + 10), allowed.length);
  let pos = zip.readUInt32LE(end + 16);
  let local = 0;
  for (const name of allowed) {
    assert.equal(zip.readUInt32LE(pos), 0x02014b50);
    assert.equal(zip.readUInt32LE(pos + 42), local);
    const length = zip.readUInt16LE(pos + 28);
    assert.equal(zip.toString('utf8', pos + 46, pos + 46 + length), name);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    assert.equal(zip.readUInt16LE(local + 8), 0); // stored
    assert.equal(zip.toString('utf8', local + 30, local + 30 + length), name);
    const start = local + 30 + length;
    local = start + zip.readUInt32LE(pos + 24);
    const bytes = zip.subarray(start, local);
    assert.equal(crc32(bytes), zip.readUInt32LE(pos + 16), name);
    assert.equal(digest(bytes), digest(read(name)), name);
    pos += 46 + length;
  }
  assert.equal(local, zip.readUInt32LE(end + 16));
  assert.equal(pos, end);
});

test('单文件版保留许可与脚本顺序，CSP 精确授权内联脚本和样式', () => {
  const html = outputs.get(single).toString();
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)[1];
  const rules = csp.split(';').map(part => part.trim());
  assert(rules.includes("connect-src 'none'"));
  assert(!/unsafe-|https?:/.test(csp));
  assert(!/<script[^>]+src=|<link rel="stylesheet"/i.test(html));
  assert(html.indexOf('<script>') > html.indexOf('</main>'));
  for (const [tag, directive, names] of [['script', 'script-src', js], ['style', 'style-src', ['style.css']]]) {
    const blocks = [...html.matchAll(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>', 'g'))];
    const hashes = blocks.map(m => "'sha256-" + digest(m[1], 'base64') + "'");
    assert.deepEqual(hashes, names.map(name => "'sha256-" + digest(read(name), 'base64') + "'"));
    assert(rules.includes(directive + ' ' + hashes.join(' ')));
  }
  for (const notice of ['LICENSE', 'vendor/THIRD-PARTY-NOTICES.txt']) assert(html.includes(read(notice)));
});

test('新增脚本、放宽连接策略、提前闭合脚本时停止构建', () => {
  const files = Object.fromEntries(allowed.map(name => [name, read(name)]));
  const original = files['index.html'];
  assert.throws(() => standalone({ ...files, 'index.html': original + '<script src="extra.js"></script>' }));
  assert.throws(() => standalone({ ...files, 'index.html': original.replace('src="app.js"', 'src="other.js"') }));
  assert.throws(() => standalone({ ...files, 'index.html': original.replace("connect-src 'none'", "connect-src *") }));
  assert.throws(() => standalone({ ...files, 'index.html': original.replace("script-src 'self'", "script-src 'self' data:") }));
  assert.throws(() => standalone({ ...files, 'app.js': 'const tag = "</script>";' }));
});
