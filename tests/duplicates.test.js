/* The duplicate finder: which bookmarks point at the same page. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');

const S = require('../lib/duplicates.js');

test('the same URL twice is one group', () => {
  const out = S.groups([
    { id: '1', url: 'https://example.com/a', title: 'A', dateAdded: 10 },
    { id: '2', url: 'https://example.com/a', title: 'A again', dateAdded: 20 }
  ]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].items.length, 2);
});

test('a trailing slash, a fragment and the scheme are the same page', () => {
  const out = S.groups([
    { id: '1', url: 'https://example.com/docs/', title: 'Docs', dateAdded: 1 },
    { id: '2', url: 'http://example.com/docs#install', title: 'Docs', dateAdded: 2 },
    { id: '3', url: 'https://www.example.com/docs', title: 'Docs', dateAdded: 3 }
  ]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].items.length, 3);
});

test('tracking parameters do not make a different page', () => {
  const out = S.groups([
    { id: '1', url: 'https://example.com/post', title: 'Post', dateAdded: 1 },
    { id: '2', url: 'https://example.com/post?utm_source=twitter&utm_medium=social', title: 'Post', dateAdded: 2 }
  ]);
  assert.strictEqual(out.length, 1);
});

test('a parameter that changes the page is kept', () => {
  const out = S.groups([
    { id: '1', url: 'https://example.com/list?page=1', title: 'Page one', dateAdded: 1 },
    { id: '2', url: 'https://example.com/list?page=2', title: 'Page two', dateAdded: 2 }
  ]);
  assert.strictEqual(out.length, 0);
});

test('parameter order does not matter', () => {
  const out = S.groups([
    { id: '1', url: 'https://example.com/s?b=2&a=1', title: 'S', dateAdded: 1 },
    { id: '2', url: 'https://example.com/s?a=1&b=2', title: 'S', dateAdded: 2 }
  ]);
  assert.strictEqual(out.length, 1);
});

test('different pages are not grouped, and one of each is never returned', () => {
  const out = S.groups([
    { id: '1', url: 'https://example.com/a', title: 'A', dateAdded: 1 },
    { id: '2', url: 'https://example.com/b', title: 'B', dateAdded: 2 },
    { id: '3', url: 'https://example.com/c', title: 'C', dateAdded: 3 }
  ]);
  assert.deepStrictEqual(out, []);
});

test('the oldest save leads the group, and the biggest group comes first', () => {
  const out = S.groups([
    { id: '1', url: 'https://example.com/z', title: 'Zed', dateAdded: 9 },
    { id: '2', url: 'https://example.com/z', title: 'Zed older', dateAdded: 2 },
    { id: '3', url: 'https://example.com/y', title: 'Why', dateAdded: 1 },
    { id: '4', url: 'https://example.com/y', title: 'Why', dateAdded: 3 },
    { id: '5', url: 'https://example.com/y', title: 'Why', dateAdded: 4 }
  ]);
  assert.strictEqual(out.length, 2);
  assert.strictEqual(out[0].items.length, 3);
  assert.strictEqual(out[1].items[0].id, '2');
});

test('anything that is not a web page is ignored', () => {
  assert.strictEqual(S.normalizeUrl('chrome://bookmarks'), '');
  assert.strictEqual(S.normalizeUrl('file:///tmp/a.html'), '');
  assert.strictEqual(S.normalizeUrl(''), '');
  assert.strictEqual(S.normalizeUrl(null), '');
  const out = S.groups([
    { id: '1', url: 'chrome://bookmarks', title: 'x', dateAdded: 1 },
    { id: '2', url: 'chrome://bookmarks', title: 'y', dateAdded: 2 }
  ]);
  assert.deepStrictEqual(out, []);
});
