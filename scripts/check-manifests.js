#!/usr/bin/env node
/* Checks the two manifests before a release: both parse, versions match, and
   every file they point at exists. No dependencies, run with `npm run check:manifests`. */
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const files = ['manifest.json', 'manifest.firefox.json'];
let failed = false;

function fail(msg) {
  failed = true;
  console.error('FAIL ' + msg);
}

const parsed = {};
for (const file of files) {
  const full = path.join(root, file);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch (e) {
    fail(file + ' does not parse: ' + e.message);
    continue;
  }
  parsed[file] = data;

  for (const size of ['16', '48', '128']) {
    const icon = (data.icons || {})[size];
    if (!icon) fail(file + ' has no ' + size + 'px icon');
    else if (!fs.existsSync(path.join(root, icon))) fail(file + ' points at a missing icon: ' + icon);
  }

  const action = (data.action && data.action.default_icon) || {};
  for (const size of Object.keys(action)) {
    if (!fs.existsSync(path.join(root, action[size]))) {
      fail(file + ' action icon missing: ' + action[size]);
    }
  }

  for (const page of [data.options_page, data.action && data.action.default_popup]) {
    if (page && !fs.existsSync(path.join(root, page))) fail(file + ' points at a missing page: ' + page);
  }

  if (!data.default_locale) fail(file + ' has no default_locale');
  else {
    const messagesFile = path.join(root, '_locales', data.default_locale, 'messages.json');
    if (!fs.existsSync(messagesFile)) fail(file + ' default_locale has no messages: ' + messagesFile);
    else {
      const messages = JSON.parse(fs.readFileSync(messagesFile, 'utf8'));
      for (const field of ['name', 'description']) {
        const ref = String(data[field] || '').match(/^__MSG_(\w+)__$/);
        if (!ref) fail(file + ' ' + field + ' is not a __MSG_ reference');
        else if (!messages[ref[1]]) fail(file + ' ' + field + ' message missing: ' + ref[1]);
      }
    }
  }

  const bg = data.background || {};
  for (const script of [bg.service_worker].concat(bg.scripts || [])) {
    if (script && !fs.existsSync(path.join(root, script))) {
      fail(file + ' points at a missing background script: ' + script);
    }
  }
}

const chrome = parsed['manifest.json'];
const firefox = parsed['manifest.firefox.json'];
if (chrome && firefox) {
  if (chrome.version !== firefox.version) {
    fail('version mismatch: manifest.json is ' + chrome.version + ', manifest.firefox.json is ' + firefox.version);
  }
  if (chrome.name !== firefox.name) {
    fail('name mismatch between the two manifests');
  }
}

if (failed) process.exit(1);
console.log('manifests OK: ' + chrome.version + ', both files parse and point at files that exist');
