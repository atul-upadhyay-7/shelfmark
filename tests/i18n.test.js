'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const messages = (locale) => JSON.parse(read('_locales/' + locale + '/messages.json'));
const i18n = require('../lib/i18n.js');

test('en and ar catalogues have identical keys and placeholders', () => {
  const en = messages('en');
  const ar = messages('ar');
  assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) {
    assert.ok(en[key].message, key + ' has an English message');
    assert.ok(ar[key].message, key + ' has an Arabic message');
    assert.deepEqual(
      Object.keys(ar[key].placeholders || {}).sort(),
      Object.keys(en[key].placeholders || {}).sort(),
      key + ' placeholders match');
  }
});

test('embedded English fallback mirrors _locales/en/messages.json', () => {
  const en = messages('en');
  const flat = {};
  for (const key of Object.keys(en)) flat[key] = en[key].message;
  assert.deepEqual(i18n.EN, flat);
});

test('t falls back to English and fills substitutions in order', () => {
  assert.equal(i18n.t('settings'), 'Settings');
  assert.equal(i18n.t('openItem', ['Example']), 'Open Example');
  assert.equal(i18n.t('movedTo', ['2 bookmarks', 'Tech']), 'Moved 2 bookmarks to Tech.');
  assert.equal(i18n.t('noSuchKey'), 'noSuchKey');
});

test('manifests use __MSG_ name/description with a default locale', () => {
  for (const file of ['manifest.json', 'manifest.firefox.json']) {
    const manifest = JSON.parse(read(file));
    assert.equal(manifest.default_locale, 'en', file);
    assert.equal(manifest.name, '__MSG_appName__', file);
    assert.equal(manifest.description, '__MSG_appDescription__', file);
  }
  assert.ok(messages('en').appDescription.message.length <= 132);
});

test('every manager/popup string key exists in the catalogue', () => {
  const en = messages('en');
  const keys = new Set();
  for (const file of ['manager.html', 'popup.html']) {
    for (const m of read(file).matchAll(/data-i18n="([^"]+)"/g)) keys.add(m[1]);
    for (const m of read(file).matchAll(/data-i18n-attr="([^"]+)"/g)) {
      for (const pair of m[1].split(';')) keys.add(pair.split(':')[1].trim());
    }
  }
  for (const file of ['manager.js', 'popup.js']) {
    for (const m of read(file).matchAll(/\bt\('([A-Za-z_]+)'/g)) keys.add(m[1]);
    // plural(n, 'page', 'pages') passes keys too
    for (const m of read(file).matchAll(/plural\([^,]+, '([A-Za-z]+)', '([A-Za-z]+)'\)/g)) {
      keys.add(m[1]); keys.add(m[2]);
    }
  }
  assert.ok(keys.size > 100, 'expected broad coverage, got ' + keys.size);
  for (const key of keys) {
    if (key.endsWith('_')) continue; // dynamic prefix, e.g. t('age_' + bucket.key)
    assert.ok(en[key], 'missing message: ' + key);
  }
  for (const bucket of ['week', 'month', 'quarter', 'year', 'older']) {
    assert.ok(en['age_' + bucket], 'missing age bucket: ' + bucket);
  }
});

test('manager and popup load i18n before their page script', () => {
  for (const page of ['manager', 'popup']) {
    const html = read(page + '.html');
    assert.ok(html.indexOf('lib/i18n.js') !== -1, page + ' loads i18n');
    assert.ok(html.indexOf('lib/i18n.js') < html.indexOf(page + '.js'), page + ' loads i18n first');
  }
});

test('packaging includes the locale catalogues', () => {
  assert.match(read('scripts/package.js'), /_locales/);
});
