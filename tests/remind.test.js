const test = require('node:test');
const assert = require('node:assert');
const { pickForgotten, ageLabel, clampSetting, DAY } = require('../lib/remind.js');

const NOW = 100 * DAY;
const bms = [
  { id: '1', url: 'https://a', title: 'A', dateAdded: NOW - 30 * DAY },
  { id: '2', url: 'https://b', title: 'B', dateAdded: NOW - 10 * DAY },
  { id: '3', url: 'https://c', title: 'C', dateAdded: NOW - 2 * DAY },
  { id: '4', title: 'folder' } // no url = folder, must be skipped
];

test('picks stale unopened bookmarks, oldest first', () => {
  const got = pickForgotten(bms, {}, { staleDays: 14, limit: 5, now: NOW });
  assert.deepStrictEqual(got.map(b => b.id), ['1']);
});

test('skips opened ones and fresh ones', () => {
  const got = pickForgotten(bms, { '1': { opened: true } }, { staleDays: 7, limit: 5, now: NOW });
  assert.deepStrictEqual(got.map(b => b.id), ['2']);
});

test('honours the limit', () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ id: String(i), url: 'https://x/' + i, dateAdded: NOW - 40 * DAY }));
  assert.strictEqual(pickForgotten(many, {}, { staleDays: 14, limit: 3, now: NOW }).length, 3);
});

test('age labels read naturally', () => {
  assert.strictEqual(ageLabel(NOW, NOW), 'today');
  assert.strictEqual(ageLabel(NOW - DAY, NOW), '1 day ago');
  assert.strictEqual(ageLabel(NOW - 23 * DAY, NOW), '23 days ago');
  assert.strictEqual(ageLabel(NOW - 45 * DAY, NOW), '1 month ago');
  assert.strictEqual(ageLabel(NOW - 800 * DAY, NOW), '2 years ago');
});

test('clamps typed reminder settings to the advertised range', () => {
  // staleDays: 1 to 365, default 14
  assert.strictEqual(clampSetting('-5', 1, 365, 14), 1);
  assert.strictEqual(clampSetting('0', 1, 365, 14), 1);
  assert.strictEqual(clampSetting('999', 1, 365, 14), 365);
  assert.strictEqual(clampSetting('30', 1, 365, 14), 30);
  // maxPerReminder: 1 to 10, default 5
  assert.strictEqual(clampSetting('-1', 1, 10, 5), 1);
  assert.strictEqual(clampSetting('999', 1, 10, 5), 10);
  assert.strictEqual(clampSetting('3', 1, 10, 5), 3);
  // reminderHour: 0 to 23
  assert.strictEqual(clampSetting('24', 0, 23, 0), 23);
  assert.strictEqual(clampSetting('9', 0, 23, 0), 9);
});

test('non-number reminder settings fall back to the default', () => {
  assert.strictEqual(clampSetting('', 1, 365, 14), 14);
  assert.strictEqual(clampSetting('abc', 1, 10, 5), 5);
  assert.strictEqual(clampSetting(undefined, 0, 23, 0), 0);
});
