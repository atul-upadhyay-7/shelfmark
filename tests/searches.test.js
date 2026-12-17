const test = require('node:test');
const assert = require('node:assert');
const Q = require('../lib/searches.js');

test('a query is tidied but keeps its case', () => {
  assert.equal(Q.clean('  sqlite   index '), 'sqlite index');
  assert.equal(Q.clean(null), '');
});

test('the same query in different case is one saved search', () => {
  let list = Q.add([], 'SQLite index', 1);
  list = Q.add(list, 'sqlite   INDEX', 2);
  assert.equal(list.length, 1);
  assert.equal(list[0].q, 'sqlite INDEX');
});

test('the newest saved search comes first', () => {
  let list = Q.add([], 'first', 1);
  list = Q.add(list, 'second', 2);
  assert.deepEqual(list.map((i) => i.q), ['second', 'first']);
});

test('an empty query is not saved', () => {
  assert.deepEqual(Q.add([], '   ', 1), []);
});

test('the list stops at twenty', () => {
  let list = [];
  for (let i = 0; i < 25; i++) list = Q.add(list, 'q' + i, i);
  assert.equal(list.length, Q.MAX);
  assert.equal(list[0].q, 'q24');
});

test('has() ignores case and spacing', () => {
  const list = Q.add([], 'Read Later', 1);
  assert.equal(Q.has(list, 'read  later'), true);
  assert.equal(Q.has(list, 'read'), false);
  assert.equal(Q.has(list, ''), false);
});

test('remove() takes out one query and leaves the rest', () => {
  let list = Q.add([], 'a', 1);
  list = Q.add(list, 'b', 2);
  assert.deepEqual(Q.remove(list, 'A').map((i) => i.q), ['b']);
});
