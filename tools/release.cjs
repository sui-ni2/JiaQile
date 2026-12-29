// Offline release builder. Takes only a fixed set of UTF-8 files, never a directory tree.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { crc32 } = require('node:zlib');

const root = fs.realpathSync(path.join(__dirname, '..'));
const scripts = ['vendor/pdf-lib.js', 'rules.js', 'core.js', 'pdf.js', 'app.js'];
const inputs = ['index.html', 'style.css', ...scripts, 'examples/competition.txt','examples/competition-revised.txt',
  'QUICKSTART.txt', 'LICENSE', 'vendor/THIRD-PARTY-NOTICES.txt'];
// Review these together with the lockfile, bundle.cjs and notices on a dependency update.
const vendorHashes = {
  'vendor/pdf-lib.js': '13a33c7a59c9a852613bcf62349a8b0660d6c8f912a1d1438c6608cac7c3893f',
  'vendor/THIRD-PARTY-NOTICES.txt': '54e9f006f0b3ca9f1805089d563aa02cd29f4b654f955b960732bd5713279c70',
};
const sha256 = (data, format = 'hex') => createHash('sha256').update(data).digest(format);

function readText(name) {
  const file = path.join(root, name);
  assert(fs.realpathSync(file) === file && fs.lstatSync(file).isFile(), 'Expected regular local file ' + name);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)).replace(/\r\n?/g, '\n');
  assert(text.trim() && !text.includes('\0'), 'Expected non-empty UTF-8 text in ' + name);
  return text;
}

// This transforms the project's specific entry page, not arbitrary HTML. Refuse unexpected
// assets or script order. Inline classic scripts run after the markup, in their original order.
function standalone(files) {
  let html = files['index.html'];
  const css = files['style.css'];
  const sources = [];
  html = html.replace(/<script defer src="([^"]+)"><\/script>/g, (_, src) => {
    sources.push(src);
    return '';
  });
  assert(sources.length === scripts.length && sources.every((name, i) => name === scripts[i]),
    'Review the release allowlist and script order');
  const link = '<link rel="stylesheet" href="style.css">';
  assert.equal(html.split(link).length, 2, 'Expected one style.css link');
  assert(!/<(?:style|script)\b/i.test(html) && !/<\/style/i.test(css), 'Unexpected inline markup');
  const blocks = scripts.map(name => {
    const content = files[name];
    assert(!/<\/script|<!--/i.test(content), 'Cannot embed ' + name + ' verbatim');
    return content;
  });
  const hash = text => "'sha256-" + sha256(text, 'base64') + "'";
  const csp = /(<meta http-equiv="Content-Security-Policy" content=")([^"]+)(">)/;
  const policy = html.match(csp);
  assert(policy, 'Missing Content Security Policy');
  const directives = policy[2].split(';').map(part => part.trim()).filter(Boolean);
  const keys = directives.map(directive => directive.split(/\s+/)[0]);
  assert.equal(new Set(keys).size, keys.length, 'Duplicate CSP directive');
  for (const directive of ["default-src 'none'", "script-src 'self'", "style-src 'self'",
    "connect-src 'none'", "object-src 'none'", "form-action 'none'", "base-uri 'none'"]) {
    assert(directives.includes(directive), 'Check CSP ' + directive);
  }
  assert(!/unsafe-|https?:|\*/i.test(policy[2]), 'Unexpected CSP exception');
  html = html.replace(csp, (_, before, content, after) => before + content
    .replace("script-src 'self'", 'script-src ' + blocks.map(hash).join(' '))
    .replace("style-src 'self'", 'style-src ' + hash(css)) + after);
  html = html.replace(link, () => '<style>' + css + '</style>');
  assert.equal(html.split('</body>').length, 2, 'Expected one closing body tag');
  const code = blocks.map(content => '<script>' + content + '</script>').join('\n');
  html = html.replace('</body>', () => code + '\n</body>');
  const notices = ['LICENSE', 'vendor/THIRD-PARTY-NOTICES.txt']
    .map(name => name + '\n\n' + files[name]).join('\n');
  assert(!notices.includes('--'), 'License text cannot be included as an HTML comment');
  return Buffer.from(html.trimEnd() + '\n<!--\n' + notices + '-->\n');
}

// Classic ZIP, stored entries. Fixed order, DOS date 1980-01-01, no paths from the
// host, no variable timestamps or compressor-dependent output. All inputs are small.
function zip(files) {
  const local = [], directory = [];
  const entries = Object.entries(files);
  assert(entries.length > 0 && entries.length < 65535);
  let offset = 0;
  for (const [name, text] of entries) {
    assert(!/[\\:\0]/.test(name) && !name.split('/').some(x=>!x || x === '..' || x === '.'));
    const key = Buffer.from(name);
    const data = Buffer.from(text);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x800, 6); // UTF-8
    header.writeUInt16LE(0x21, 12);
    header.writeUInt32LE(crc32(data), 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(key.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50);
    entry.writeUInt16LE(20, 4);
    header.copy(entry, 6, 4); // shared ZIP metadata, through the extra field length
    entry.writeUInt32LE(offset, 42);
    local.push(header, key, data);
    directory.push(entry, key);
    offset += header.length + key.length + data.length;
  }
  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, central, end]);
}

function build() {
  const { version } = JSON.parse(readText('package.json'));
  assert(typeof version === 'string' && /^\d+\.\d+\.\d+(?:-[\da-z-]+(?:\.[\da-z-]+)*)?$/i.test(version),
    'Expected a release version such as 1.0.0 or 1.0.0-rc.1');
  const lock = JSON.parse(readText('package-lock.json'));
  assert(lock.version === version && lock.packages[''].version === version, 'Check the package-lock version');
  const files = Object.fromEntries(inputs.map(name => [name, readText(name)]));
  assert(files['index.html'].includes('<span id="appVersion">交齐了 '+version+'</span>'),
    'Check the visible app version against package.json');
  for (const [name, expected] of Object.entries(vendorHashes)) {
    assert.equal(sha256(files[name]), expected, 'Review dependency change in ' + name);
  }
  const prefix = 'JiaQile-' + version;
  const outputs = new Map([[prefix + '.html', standalone(files)], [prefix + '-offline.zip', zip(files)]]);
  const manifest = Array.from(outputs, ([name, data]) => sha256(data) + '  ' + name + '\n').join('');
  outputs.set('SHA256SUMS.txt', Buffer.from(manifest));
  return outputs;
}

function release(directory, check) {
  const outputs = build();
  if (!check) fs.mkdirSync(directory, { recursive: true });
  assert(fs.lstatSync(directory).isDirectory(), 'Use a regular output directory');
  if (!check) {
    assert(!fs.readdirSync(directory).length, 'Destination is not empty. Use --check or choose a fresh directory.');
    for (const [name, data] of outputs) fs.writeFileSync(path.join(directory, name), data, { flag: 'wx' });
  }
  const found = fs.readdirSync(directory);
  assert(found.length === outputs.size && found.every(name => outputs.has(name)), 'Unexpected release file list');
  for (const [name, data] of outputs) {
    const file = path.join(directory, name);
    assert(fs.lstatSync(file).isFile() && fs.readFileSync(file).equals(data), 'Release mismatch in ' + name);
  }
  console.log(check ? 'Verified release.' : 'Built and verified release.', [...outputs.keys()].join(', '));
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const check = args[0] === '--check';
  if (check) args.shift();
  assert(args.length <= 1 && !args[0]?.startsWith('-'), 'Usage: node tools/release.cjs [--check] [directory]');
  release(path.resolve(args[0] || 'dist'), check);
}

module.exports = { build, standalone, zip };
