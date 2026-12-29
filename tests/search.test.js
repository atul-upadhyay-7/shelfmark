const test = require('node:test');
const assert = require('node:assert');
const { searchDocs, snippet } = require('../lib/search.js');

const docs = [
  { url: 'https://a.dev/rust', title: 'Rust ownership guide', text: 'Rust is a systems language. Ownership keeps memory safe.', addedAt: 2 },
  { url: 'https://b.dev/pasta', title: 'Pasta night', text: 'Boil water, salt it like the sea, add pasta.', addedAt: 1 },
  { url: 'https://c.dev/notes', title: 'Meeting notes', text: 'We discussed ownership of the roadmap.', addedAt: 3 }
];

test('finds text matches and ranks title hits first', () => {
  const hits = searchDocs(docs, 'rust');
  assert.strictEqual(hits[0].url, 'https://a.dev/rust');
  const own = searchDocs(docs, 'ownership');
  assert.deepStrictEqual(own.map(h => h.url), ['https://a.dev/rust', 'https://c.dev/notes']);
});

test('returns empty for blank query, no throw on missing text', () => {
  assert.deepStrictEqual(searchDocs(docs, ''), []);
  assert.deepStrictEqual(searchDocs([{ url: 'x' }], 'x'.length ? 'nothing' : ''), []);
  assert.deepStrictEqual(searchDocs([{ url: 'https://x.dev', title: null, text: null }], 'x'), [{ url: 'https://x.dev', title: null, addedAt: undefined, score: 4, snippet: '', textMatched: false }]);
});

test('snippet centers the match', () => {
  const s = snippet('a'.repeat(100) + ' needle ' + 'b'.repeat(200), 'needle', 60);
  assert.ok(s.includes('needle'));
  assert.ok(s.startsWith('…'));
  assert.ok(s.endsWith('…'));
});

test('respects the limit', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ url: 'https://x.dev/' + i, title: 't' + i, text: 'common word' }));
  assert.strictEqual(searchDocs(many, 'common', 5).length, 5);
});

test('counts a repeated search term only once', () => {
  const single = searchDocs(docs, 'rust');
  const repeated = searchDocs(docs, 'rust rust RUST');
  assert.deepStrictEqual(repeated, single);
});
