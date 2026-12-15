const test = require('node:test');
const assert = require('node:assert');
const X = require('../lib/transfer.js');

const shelf = [
  { id: '1', title: 'SQLite when to use', url: 'https://sqlite.org/whentouse.html', dateAdded: 1765000000000 },
  { id: '2', title: 'Gears', url: 'https://ciechanow.ski/gears/', dateAdded: 1765000001000 },
  { id: '3', title: 'Not a page', url: 'javascript:void(0)', dateAdded: 0 }
];

test('only real pages are exported, and the same page twice is one row', () => {
  const rows = X.rows(shelf.concat([{ id: '4', title: 'again', url: 'https://SQLite.org/whentouse.html' }]));
  assert.deepEqual(rows.map((r) => r.url), ['https://sqlite.org/whentouse.html', 'https://ciechanow.ski/gears/']);
});

test('a JSON backup carries the bookmarks, the tags and the notes', () => {
  const json = X.toJSON(shelf, { 1: ['read-later'], 3: ['x'] }, { 2: { text: 'look at the animation' } }, 1765000002000);
  const data = JSON.parse(json);
  assert.equal(data.app, 'shelfmark');
  assert.equal(data.version, X.VERSION);
  assert.equal(data.exportedAt, new Date(1765000002000).toISOString());
  assert.equal(data.bookmarks.length, 2);
  assert.deepEqual(data.tags, [{ url: 'https://sqlite.org/whentouse.html', tags: ['read-later'] }]);
  assert.deepEqual(data.notes, [{ url: 'https://ciechanow.ski/gears/', note: 'look at the animation' }]);
});

test('a JSON backup reads back into the same bookmarks', () => {
  const back = X.fromJSON(X.toJSON(shelf, {}, {}, 1));
  assert.equal(back.bookmarks.length, 2);
  assert.equal(back.bookmarks[0].title, 'SQLite when to use');
  assert.equal(back.bookmarks[0].dateAdded, 1765000000000);
});

test('a plain array of bookmarks is accepted as a backup', () => {
  const back = X.fromJSON(JSON.stringify([{ title: 'a', url: 'https://a.example/' }]));
  assert.equal(back.bookmarks.length, 1);
});

test('rubbish in gives a message out, not a crash', () => {
  assert.equal(X.fromJSON('not json').error, 'That file is not JSON.');
  assert.equal(X.fromJSON('{"nope":1}').error, 'That file has no bookmarks list in it.');
  assert.equal(X.fromNetscape('<html>nothing here</html>').error, 'No bookmarks found in that file.');
});

test('the Netscape file has the shape other browsers expect', () => {
  const html = X.toNetscape(shelf, 1765000000000);
  assert.ok(html.startsWith('<!DOCTYPE NETSCAPE-Bookmark-file-1>'));
  assert.ok(html.indexOf('<DT><A HREF="https://sqlite.org/whentouse.html" ADD_DATE="1765000000">SQLite when to use</A>') !== -1);
  assert.ok(html.trim().endsWith('</DL><p>'));
});

test('a Netscape file reads back with titles and dates', () => {
  const back = X.fromNetscape(X.toNetscape(shelf, 1));
  assert.equal(back.bookmarks.length, 2);
  assert.equal(back.bookmarks[1].title, 'Gears');
  assert.equal(back.bookmarks[0].dateAdded, 1765000000000);
});

test('entities in a bookmarks file come back as characters', () => {
  const html = '<DL><p><DT><A HREF="https://example.com/?a=1&amp;b=2" ADD_DATE="1765000000">Tom &amp; Jerry &lt;3</A></DL><p>';
  const back = X.fromNetscape(html);
  assert.equal(back.bookmarks[0].title, 'Tom & Jerry <3');
  assert.equal(back.bookmarks[0].url, 'https://example.com/?a=1&b=2');
});

test('a title with quotes and angle brackets survives the round trip', () => {
  const rows = X.rows([{ title: 'a "quoted" <title> & more', url: 'https://example.com/x' }]);
  const back = X.fromNetscape(X.toNetscape(rows, 1));
  assert.equal(back.bookmarks[0].title, 'a "quoted" <title> & more');
});

test('a bookmark with no title falls back to its address', () => {
  const rows = X.rows([{ url: 'https://example.com/no-title' }]);
  assert.equal(rows[0].title, 'https://example.com/no-title');
});

test('URL identity normalizes the hostname without folding the path, query, or fragment', () => {
  const urls = [
    'https://example.com/Report?mode=X#A',
    'https://example.com/report?mode=X#A',
    'https://example.com/Report?mode=x#A',
    'https://example.com/Report?mode=X#a'
  ];
  const items = urls.map((url, i) => ({ id: String(i), url }));
  items.push({ id: 'same', url: 'https://EXAMPLE.COM:443/Report?mode=X#A' });
  assert.equal(X.urlKey(items[0].url), X.urlKey(items.at(-1).url));
  assert.equal(X.urlKey('https://'), '');
  assert.deepEqual(X.fromJSON(X.toJSON(items)).bookmarks.map((b) => b.url), urls);
  assert.deepEqual(X.fromNetscape(X.toNetscape(items)).bookmarks.map((b) => b.url), urls);
});
