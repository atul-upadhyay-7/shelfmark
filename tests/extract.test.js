const test = require('node:test');
const assert = require('node:assert');
const { htmlToText, pageTitle, MAX_LEN } = require('../lib/extract.js');

test('strips script, style, head and tags', () => {
  const html = '<html><head><title>Hi</title><style>.a{}</style></head><body><h1>Title</h1><p>Body <b>text</b></p><script>steal()</script></body></html>';
  const t = htmlToText(html);
  assert.ok(!t.includes('steal'));
  assert.ok(!t.includes('.a{'));
  assert.ok(!t.includes('Hi')); // head/title content excluded
  assert.ok(t.includes('Title'));
  assert.ok(t.includes('Body text'));
});

test('decodes entities', () => {
  assert.strictEqual(htmlToText('<p>Fish &amp; Chips &lt;3 &#8212; nice</p>'), 'Fish & Chips <3 \u2014 nice');
});

test('collapses whitespace and caps length', () => {
  const t = htmlToText('<p>a</p>\n\n\n\n<p>b</p>');
  assert.ok(!/\n{3,}/.test(t));
  const big = '<p>' + 'x'.repeat(MAX_LEN + 5000) + '</p>';
  assert.strictEqual(htmlToText(big).length, MAX_LEN);
});

test('handles empty input', () => {
  assert.strictEqual(htmlToText(''), '');
  assert.strictEqual(htmlToText(null), '');
});

test('pageTitle reads the title tag', () => {
  assert.strictEqual(pageTitle('<title>  My Page &amp; More </title>'), 'My Page & More');
  assert.strictEqual(pageTitle('<p>no title</p>'), '');
});
