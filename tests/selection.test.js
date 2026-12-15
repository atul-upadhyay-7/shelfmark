const test = require('node:test');
const assert = require('node:assert');
const S = require('../lib/selection.js');

test('picking the same bookmark twice keeps one entry', () => {
  let sel = S.toggle([], 'a', true);
  sel = S.toggle(sel, 'a', true);
  assert.deepEqual([...sel], ['a']);
});

test('unpicking removes only that bookmark', () => {
  const sel = S.toggle(['a', 'b'], 'a', false);
  assert.deepEqual([...sel], ['b']);
});

test('an empty id changes nothing', () => {
  const sel = S.toggle(['a'], '', true);
  assert.deepEqual([...sel], ['a']);
});

test('isAll is false for an empty list, so Select all cannot claim a filtered-out shelf', () => {
  assert.equal(S.isAll([], ['a']), false);
  assert.equal(S.isAll(['a', 'b'], ['a', 'b']), true);
  assert.equal(S.isAll(['a', 'b'], ['a']), false);
});

test('isSome drives the half-checked state', () => {
  assert.equal(S.isSome(['a', 'b'], ['b']), true);
  assert.equal(S.isSome(['a', 'b'], ['c']), false);
  assert.equal(S.isSome(['a', 'b'], []), false);
});

test('the count reads as a sentence', () => {
  assert.equal(S.label(0), '');
  assert.equal(S.label(1), '1 bookmark selected');
  assert.equal(S.label(4), '4 bookmarks selected');
});

test('without drops exactly the acted-on bookmarks', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(S.without(items, ['b']).map((i) => i.id), ['a', 'c']);
  assert.deepEqual(S.without(items, []).map((i) => i.id), ['a', 'b', 'c']);
});

test('the confirm line names two and counts the rest', () => {
  assert.equal(S.confirmLine(['One']), '"One". This cannot be undone.');
  assert.equal(S.confirmLine(['One', 'Two', 'Three', 'Four']), '"One", "Two" and 2 more. This cannot be undone.');
  assert.equal(S.confirmLine([]), 'This cannot be undone.');
});
