/* Build the store zips: one for Chrome-family browsers, one for Firefox.
   No dependencies: the zip container is written here with node's zlib. */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist');

// Runtime files only. Tests, docs, workflows and tooling stay out of the zip.
const RUNTIME_FILES = [
  'background.js',
  'demo-data.js',
  'manager.css', 'manager.html', 'manager.js',
  'options.css', 'options.html', 'options.js',
  'popup.css', 'popup.html', 'popup.js',
  'style.css',
  'LICENSE'
];

function runtimeFiles() {
  const files = [...RUNTIME_FILES];
  for (const locale of fs.readdirSync(path.join(ROOT, '_locales'))) {
    files.push(path.posix.join('_locales', locale, 'messages.json'));
  }
  for (const dir of ['lib', 'icons']) {
    for (const name of fs.readdirSync(path.join(ROOT, dir))) {
      if (dir === 'lib' && !name.endsWith('.js')) continue;
      if (dir === 'icons' && !name.endsWith('.png')) continue;
      files.push(path.posix.join(dir, name));
    }
  }
  const missing = files.filter((f) => !fs.existsSync(path.join(ROOT, f)));
  if (missing.length) throw new Error(`missing runtime files: ${missing.join(', ')}`);
  return files.sort(function (a, b) { return a.localeCompare(b); });
}

function manifestFor(target) {
  const source = target === 'firefox' ? 'manifest.firefox.json' : 'manifest.json';
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, source), 'utf8'));
  let description = String(manifest.description || '');
  const msgRef = description.match(/^__MSG_(\w+)__$/);
  if (msgRef) {
    const messages = JSON.parse(fs.readFileSync(
      path.join(ROOT, '_locales', manifest.default_locale || 'en', 'messages.json'), 'utf8'));
    description = (messages[msgRef[1]] || {}).message || '';
  }
  if (description.length > 132) {
    throw new Error(`${source}: description is ${description.length} characters, the Chrome Web Store limit is 132`);
  }
  if (target === 'firefox') {
    const id = manifest.browser_specific_settings && manifest.browser_specific_settings.gecko
      && manifest.browser_specific_settings.gecko.id;
    if (!id) throw new Error('manifest.firefox.json needs browser_specific_settings.gecko.id to be signed');
  } else {
    delete manifest.browser_specific_settings;
  }
  return { name: 'manifest.json', body: Buffer.from(JSON.stringify(manifest, null, 2) + '\n') };
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// Fixed timestamp so two builds of the same commit produce identical bytes.
const DOS_TIME = 0;
const DOS_DATE = ((2020 - 1980) << 9) | (1 << 5) | 1;

function buildZip(entries) {
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = entry.body;
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);

    chunks.push(local, name, compressed);

    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0);
    record.writeUInt16LE(20, 4);
    record.writeUInt16LE(20, 6);
    record.writeUInt16LE(0, 8);
    record.writeUInt16LE(8, 10);
    record.writeUInt16LE(DOS_TIME, 12);
    record.writeUInt16LE(DOS_DATE, 14);
    record.writeUInt32LE(crc, 16);
    record.writeUInt32LE(compressed.length, 20);
    record.writeUInt32LE(data.length, 24);
    record.writeUInt16LE(name.length, 28);
    record.writeUInt16LE(0, 30);
    record.writeUInt16LE(0, 32);
    record.writeUInt16LE(0, 34);
    record.writeUInt16LE(0, 36);
    record.writeUInt32LE(0, 38);
    record.writeUInt32LE(offset, 42);
    central.push(record, name);

    offset += local.length + name.length + compressed.length;
  }

  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...chunks, centralBuf, end]);
}

function entriesFor(target) {
  const files = runtimeFiles();
  const entries = [manifestFor(target)];
  for (const file of files) {
    entries.push({ name: file, body: fs.readFileSync(path.join(ROOT, file)) });
  }
  return entries;
}

function main() {
  const list = process.argv.includes('--list');
  const targets = ['chrome', 'firefox'];
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8')).version;
  if (!list) fs.mkdirSync(OUT, { recursive: true });

  for (const target of targets) {
    const entries = entriesFor(target);
    const total = entries.reduce((sum, e) => sum + e.body.length, 0);
    if (list) {
      console.log(`${target}: ${entries.length} files, ${total} bytes before compression`);
      for (const entry of entries) console.log(`  ${entry.name} (${entry.body.length})`);
      continue;
    }
    const zip = buildZip(entries);
    const file = path.join(OUT, `shelfmark-${version}-${target}.zip`);
    fs.writeFileSync(file, zip);
    console.log(`${path.relative(ROOT, file)}  ${entries.length} files, ${zip.length} bytes`);
  }
}

main();
