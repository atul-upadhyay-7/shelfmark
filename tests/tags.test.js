const test = require('node:test');
const assert = require('node:assert');
const T = require('../lib/tags.js');

test('a tag is one spelling: lower case, dashes, no stray characters', () => {
  assert.equal(T.normalize('  Read Later '), 'read-later');
  assert.equal(T.normalize('Read   Later'), 'read-later');
  assert.equal(T.normalize('c++ notes!'), 'c-notes');
  assert.equal(T.normalize('--a--b--'), 'a-b');
  assert.equal(T.normalize(''), '');
  assert.equal(T.normalize(null), '');
});

test('a long tag is cut to the limit', () => {
  const long = 'x'.repeat(60);
  assert.equal(T.normalize(long).length, T.MAX_LEN);
});

test('the same tag twice is one tag', () => {
  let map = T.addTag({}, 'b1', 'read');
  map = T.addTag(map, 'b1', 'READ');
  assert.deepEqual(T.tagsFor(map, 'b1'), ['read']);
});

test('tags are kept per bookmark and sorted', () => {
  let map = T.addTag({}, 'b1', 'zebra');
  map = T.addTag(map, 'b1', 'alpha');
  map = T.addTag(map, 'b2', 'beta');
  assert.deepEqual(T.tagsFor(map, 'b1'), ['alpha', 'zebra']);
  assert.deepEqual(T.tagsFor(map, 'b2'), ['beta']);
});

test('adding does not change the map it was given', () => {
  const before = { b1: ['one'] };
  const after = T.addTag(before, 'b1', 'two');
  assert.deepEqual(before, { b1: ['one'] });
  assert.deepEqual(after, { b1: ['one', 'two'] });
});

test('removing the last tag drops the empty entry', () => {
  const map = T.removeTag({ b1: ['one'] }, 'b1', 'one');
  assert.deepEqual(map, {});
});

test('removing a tag that is not there changes nothing', () => {
  const map = T.removeTag({ b1: ['one'] }, 'b1', 'two');
  assert.deepEqual(map, { b1: ['one'] });
});

test('the tag list counts use and orders by it', () => {
  let map = T.addTag({}, 'b1', 'common');
  map = T.addTag(map, 'b2', 'common');
  map = T.addTag(map, 'b2', 'rare');
  assert.deepEqual(T.allTags(map), [{ tag: 'common', count: 2 }, { tag: 'rare', count: 1 }]);
});

test('filtering keeps only the bookmarks with the tag', () => {
  let map = T.addTag({}, 'b1', 'read');
  map = T.addTag(map, 'b3', 'read');
  const items = [{ id: 'b1' }, { id: 'b2' }, { id: 'b3' }];
  assert.deepEqual(T.filterByTag(items, map, 'read').map((i) => i.id), ['b1', 'b3']);
  assert.deepEqual(T.filterByTag(items, map, '').map((i) => i.id), ['b1', 'b2', 'b3']);
});

test('forgetting removed bookmarks drops their tags only', () => {
  const map = T.forget({ b1: ['x'], b2: ['y'] }, ['b1']);
  assert.deepEqual(map, { b2: ['y'] });
});
