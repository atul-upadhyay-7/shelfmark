const test = require('node:test');
const assert = require('node:assert');
const N = require('../lib/notes.js');

test('a note is trimmed and line endings are made consistent', () => {
  assert.equal(N.clean('  read this\r\nlater  '), 'read this\nlater');
  assert.equal(N.clean(null), '');
});

test('a very long note is cut at the limit', () => {
  assert.equal(N.clean('x'.repeat(3000)).length, N.MAX);
});

test('saving a note keeps it under its bookmark', () => {
  const map = N.set({}, 'b1', 'check the query plan', 7);
  assert.equal(N.get(map, 'b1'), 'check the query plan');
  assert.equal(map.b1.at, 7);
});

test('saving an empty note removes it', () => {
  const map = N.set(N.set({}, 'b1', 'something'), 'b1', '   ');
  assert.deepEqual(map, {});
  assert.equal(N.has(map, 'b1'), false);
});

test('setting a note does not change the map it was given', () => {
  const before = { b1: { text: 'one', at: 1 } };
  const after = N.set(before, 'b2', 'two', 2);
  assert.deepEqual(before, { b1: { text: 'one', at: 1 } });
  assert.equal(N.get(after, 'b2'), 'two');
});

test('count only counts real notes', () => {
  let map = N.set({}, 'b1', 'one', 1);
  map = N.set(map, 'b2', '', 2);
  assert.equal(N.count(map), 1);
  assert.equal(N.count({}), 0);
});

test('forget drops the notes for removed bookmarks only', () => {
  let map = N.set({}, 'b1', 'one', 1);
  map = N.set(map, 'b2', 'two', 2);
  assert.deepEqual(N.forget(map, ['b1']), { b2: { text: 'two', at: 2 } });
});

test('a preview is one line and short', () => {
  assert.equal(N.preview('a\n\nb'), 'a b');
  const long = N.preview('word '.repeat(40), 20);
  assert.equal(long.length, 20);
  assert.ok(long.endsWith('\u2026'));
  assert.equal(N.preview('short'), 'short');
});
