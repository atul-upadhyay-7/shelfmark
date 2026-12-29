'use strict';

/* The open-issue limit is stated in the workflow, the docs and the README, so it
   is checked here instead of being remembered. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('the claims workflow allows two open issues', () => {
  const yml = read('.github/workflows/issue-claims.yml');
  assert.match(yml, /MAX_OPEN_ISSUES: '2'/);
  assert.match(yml, /MAX_OPEN_ISSUES \|\| '2'/);
  assert.doesNotMatch(yml, /MAX_OPEN_ISSUES: '1'/);
});

test('nothing still promises one issue at a time', () => {
  const files = [
    '.github/workflows/issue-claims.yml',
    '.github/workflows/pr-welcome.yml',
    'CONTRIBUTING.md',
    'README.md',
    'docs/ECWOC-2027.md'
  ];
  for (const file of files) {
    const text = read(file).toLowerCase();
    assert.ok(!text.includes('one issue at a time'), file + ' still says one issue at a time');
    assert.ok(!text.includes('one open issue per person'), file + ' still says one open issue per person');
    assert.ok(!text.includes('one-at-a-time'), file + ' still says one-at-a-time');
  }
});

test('the maintainer exemption and the daily audit are still in place', () => {
  const yml = read('.github/workflows/issue-claims.yml');
  assert.match(yml, /isMaintainer/);
  assert.match(yml, /cron: '17 3 \* \* \*'/);
  assert.match(yml, /Audit released/);
});
