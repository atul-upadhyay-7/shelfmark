const test = require('node:test');
const assert = require('node:assert');
const { findOtherRoot, allBookmarks, findChildFolder } = require('../lib/tree.js');

test('Chrome 2025: prefers the synced folderType=other subtree', () => {
  const tree = [{ id: '0', children: [
    { id: '1', title: 'Bookmarks bar', folderType: 'bookmarks-bar', children: [] },
    { id: '2', title: 'Other bookmarks', folderType: 'other', children: [] },
    { id: '55', title: 'Other bookmarks (local)', folderType: 'other-local', children: [] }
  ]}];
  assert.strictEqual(findOtherRoot(tree).id, '2');
});

test('Firefox: uses unfiled_____', () => {
  const tree = [{ id: 'root________', children: [
    { id: 'toolbar_____', title: 'Bookmarks Toolbar', children: [] },
    { id: 'unfiled_____', title: 'Other Bookmarks', children: [] }
  ]}];
  assert.strictEqual(findOtherRoot(tree).id, 'unfiled_____');
});

test('falls back to title match, then last child', () => {
  const byTitle = [{ id: 'r', children: [{ id: 'a', title: 'Bar', children: [] }, { id: 'b', title: 'Other bookmarks', children: [] }] }];
  assert.strictEqual(findOtherRoot(byTitle).id, 'b');
  const last = [{ id: 'r', children: [{ id: 'a', title: 'x', children: [] }, { id: 'z', title: 'y', children: [] }] }];
  assert.strictEqual(findOtherRoot(last).id, 'z');
});

test('allBookmarks collects only url nodes recursively', () => {
  const tree = [{ children: [
    { title: 'f', children: [{ url: 'https://a' }, { title: 'g', children: [{ url: 'https://b' }] }] },
    { url: 'https://c' }
  ]}];
  assert.deepStrictEqual(allBookmarks(tree).map(b => b.url), ['https://a', 'https://b', 'https://c']);
});

test('findChildFolder matches folders only, exact title', () => {
  const node = { children: [{ url: 'https://a', title: 'Auto-sorted' }, { title: 'Auto-sorted', children: [] }] };
  assert.strictEqual(findChildFolder(node, 'Auto-sorted').url, undefined);
  assert.strictEqual(findChildFolder(node, 'nope'), null);
});
