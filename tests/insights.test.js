const test = require('node:test');
const assert = require('node:assert');
const I = require('../lib/insights.js');

const DAY = 86400000;
const now = 1765000000000;
const shelf = [
  { url: 'https://a.example/1', dateAdded: now - 1 * DAY },
  { url: 'https://a.example/2', dateAdded: now - 3 * DAY },
  { url: 'https://www.b.example/x', dateAdded: now - 20 * DAY },
  { url: 'https://c.example/y', dateAdded: now - 60 * DAY },
  { url: 'https://d.example/z', dateAdded: now - 200 * DAY },
  { url: 'https://e.example/old', dateAdded: now - 500 * DAY },
  { title: 'no address' }
];

test('the host drops www and keeps the rest', () => {
  assert.equal(I.host('https://www.example.com/a'), 'example.com');
  assert.equal(I.host('https://Sub.Example.com/a'), 'sub.example.com');
  assert.equal(I.host('not a url'), '');
});

test('bookmarks without an address are not counted as pages', () => {
  assert.equal(I.summarise(shelf, now).total, 6);
});

test('ages fall into the five buckets', () => {
  const buckets = I.ageBuckets(shelf, now);
  assert.deepEqual(buckets.map((b) => b.count), [2, 1, 1, 1, 1]);
  assert.equal(buckets[0].label, 'Last 7 days');
  assert.equal(buckets[4].label, 'Over a year');
});

test('a bookmark added right now lands in the first bucket', () => {
  assert.equal(I.ageBuckets([{ url: 'https://x.example/', dateAdded: now }], now)[0].count, 1);
});

test('the top hosts are counted and ordered', () => {
  const top = I.topHosts(shelf, 3);
  assert.deepEqual(top[0], { host: 'a.example', count: 2 });
  assert.equal(top.length, 3);
});

test('the summary counts pages, hosts and the old ones', () => {
  const s = I.summarise(shelf, now);
  assert.equal(s.total, 6);
  assert.equal(s.hosts, 5);
  assert.equal(s.overAYear, 1);
  assert.equal(s.oldest, now - 500 * DAY);
  assert.equal(s.newest, now - 1 * DAY);
});

test('bars are a share of the biggest bucket, never over 100', () => {
  assert.equal(I.pct(5, 10), 50);
  assert.equal(I.pct(10, 10), 100);
  assert.equal(I.pct(0, 10), 0);
  assert.equal(I.pct(3, 0), 100);
});

test('an empty shelf gives zeros, not NaN', () => {
  const s = I.summarise([], now);
  assert.deepEqual([s.total, s.hosts, s.overAYear, s.oldest, s.newest], [0, 0, 0, null, null]);
  assert.deepEqual(I.ageBuckets([], now).map((b) => b.count), [0, 0, 0, 0, 0]);
  assert.deepEqual(I.topHosts([], 5), []);
});

test('days old is null for a bookmark with no date', () => {
  assert.equal(I.daysOld(0, now), null);
  assert.equal(I.daysOld(now - 2 * DAY, now), 2);
});
