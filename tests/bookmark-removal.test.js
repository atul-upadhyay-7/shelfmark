const test = require('node:test');
const assert = require('node:assert');
const { collectRemoved } = require('../lib/bookmark-removal.js');

test('collects bookmark ids and URLs throughout a removed folder subtree', () => {
  const node = {
    id: 'folder',
    title: 'Reading',
    children: [
      { id: 'one', title: 'Article', url: 'https://example.com/article' },
      {
        id: 'nested',
        title: 'Nested',
        children: [
          { id: 'two', title: 'Guide', url: 'https://example.com/guide' },
          { id: 'three', title: 'Duplicate URL', url: 'https://example.com/article' }
        ]
      }
    ]
  };
  const meta = {
    one: { url: 'https://example.com/article' },
    two: { url: 'https://example.com/guide' },
    three: { url: 'https://example.com/article' }
  };

  assert.deepStrictEqual(collectRemoved('folder', node, meta), {
    ids: ['folder', 'one', 'nested', 'two', 'three'],
    urls: ['https://example.com/article', 'https://example.com/guide']
  });
});

test('uses saved metadata when a removed bookmark event has no node details', () => {
  assert.deepStrictEqual(collectRemoved('saved-id', null, {
    'saved-id': { url: 'https://example.com/saved' }
  }), {
    ids: ['saved-id'],
    urls: ['https://example.com/saved']
  });
});

test('includes a bookmark URL from the event even when metadata is missing', () => {
  assert.deepStrictEqual(collectRemoved('bookmark-id', {
    id: 'bookmark-id',
    url: 'https://example.com/event'
  }, {}), {
    ids: ['bookmark-id'],
    urls: ['https://example.com/event']
  });
});
