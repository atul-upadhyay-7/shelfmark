const test = require('node:test');
const assert = require('node:assert');
const { classify, DEFAULT_RULES, hostOf } = require('../lib/classify.js');

test('domains route to their folder', () => {
  assert.strictEqual(classify('https://github.com/a/b', 'a/b'), 'Dev & Code');
  assert.strictEqual(classify('https://www.youtube.com/watch?v=x', 'vid'), 'Videos');
  assert.strictEqual(classify('https://x.com/someone', 'post'), 'Social');
  assert.strictEqual(classify('https://www.amazon.in/dp/B0X', 'product'), 'Shopping');
});

test('subdomains match their parent domain', () => {
  assert.strictEqual(classify('https://gist.github.com/x', 'gist'), 'Dev & Code');
  assert.strictEqual(classify('https://en.wikipedia.org/wiki/Rust', 'Rust'), 'News & Reading');
});

test('keywords apply when no domain matches', () => {
  assert.strictEqual(classify('https://some.blog/post', 'An essay on focus'), 'News & Reading');
  assert.strictEqual(classify('https://shop.example/x', 'Invoice #4432'), 'Money');
});

test('no match returns null, never throws on junk', () => {
  assert.strictEqual(classify('https://example.com', 'Random page'), null);
  assert.strictEqual(classify('not a url', ''), null);
  assert.strictEqual(classify('', null), null);
});

test('custom rules override the defaults', () => {
  const rules = [{ folder: 'Recipes', domains: ['cooking.example'], keywords: ['recipe'] }];
  assert.strictEqual(classify('https://cooking.example/dal', 'Dal', rules), 'Recipes');
  assert.strictEqual(classify('https://other.site/x', 'my recipe notes', rules), 'Recipes');
  assert.strictEqual(classify('https://github.com/a', 'a', rules), null);
});

test('hostOf lowercases and tolerates bad input', () => {
  assert.strictEqual(hostOf('HTTPS://GitHub.COM/x'), 'github.com');
  assert.strictEqual(hostOf('nope'), '');
});

test('default rules all have a folder and at least one matcher', () => {
  DEFAULT_RULES.forEach(r => {
    assert.ok(r.folder);
    assert.ok((r.domains || []).length + (r.keywords || []).length > 0);
  });
});
