'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

for (const page of ['manager', 'popup', 'options']) {
  test(page + ' retains unique DOM IDs and JS targets', () => {
    const html = read(page + '.html');
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, 'duplicate IDs');
    const targets = [...read(page + '.js').matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
    for (const target of new Set(targets)) {
      assert.ok(ids.includes(target), 'Missing ID: ' + target);
    }
  });

  test(page + ' loads local scripts and styles only', () => {
    const html = read(page + '.html');
    for (const match of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)) {
      assert.ok(!/^(?:[a-z]+:|\/\/)/i.test(match[1]), 'Remote asset: ' + match[1]);
      assert.ok(fs.existsSync(path.join(root, match[1])), 'Missing asset: ' + match[1]);
    }
    assert.match(html, /name="viewport"/);
  });
}

test('manager has matching labeled views on desktop and narrow screens', () => {
  const html = read('manager.html');
  const views = ['forgotten', 'search', 'topics', 'duplicates', 'transfer', 'insights'];
  const menus = [...html.matchAll(/<nav\b[^>]*>[\s\S]*?<\/nav>/g)].map((match) => match[0]);
  assert.equal(menus.length, 2);
  assert.match(menus[0], /class="navlink"/);
  assert.match(menus[1], /class="mobilebar"/);
  for (const view of views) {
    for (const menu of menus) {
      const link = new RegExp('<a [^>]*href="#' + view + '"[^>]*data-view="' + view + '"', 'g');
      assert.equal([...menu.matchAll(link)].length, 1, 'Expected one link to ' + view + ' in each menu');
    }
    assert.match(html, new RegExp('id="view-' + view + '"[^>]*aria-labelledby="h-' + view + '"'));
    assert.match(html, new RegExp('id="h-' + view + '"'));
  }
});

test('settings navigation points to existing section headings', () => {
  const html = read('options.html');
  for (const id of ['h-sort', 'h-save', 'h-remind', 'h-index', 'h-updates']) {
    assert.match(html, new RegExp('<a [^>]*href="#' + id + '"'));
    assert.match(html, new RegExp('<h[1-6] [^>]*id="' + id + '"'));
  }
});

test('public pages share a local stylesheet and retain their links', () => {
  for (const name of ['index', 'privacy']) {
    const html = read('docs/' + name + '.html');
    assert.match(html, /href="\.\/site\.css"/);
    assert.match(html, /<a [^>]*href="https:\/\/github\.com\/atul-upadhyay-7\/shelfmark/);
  }
  assert.ok(fs.existsSync(path.join(root, 'docs/site.css')));
  assert.match(read('docs/index.html'), /id="install"/);
});
