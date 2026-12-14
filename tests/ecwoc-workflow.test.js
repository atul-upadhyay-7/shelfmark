/* Runs the Winter of Code labelling script out of the workflow file against
   stand-in payloads, so the rule is checked by something that fails loudly when
   it breaks. The script is read from the YAML rather than copied, so the test
   cannot drift from what actually runs on GitHub. */
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const WORKFLOW = path.join(__dirname, '..', '.github', 'workflows', 'ecwoc-labels.yml');

function extractScript() {
  const text = fs.readFileSync(WORKFLOW, 'utf8');
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^\s*script:\s*\|/.test(l));
  if (start === -1) throw new Error('no script block in the workflow');
  const indent = lines[start].search(/\S/);
  const body = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '') { body.push(''); continue; }
    if (line.search(/\S/) <= indent) break;
    body.push(line.slice(indent + 2));
  }
  return body.join('\n');
}

async function run(payload, labelsOnItem) {
  const calls = [];
  const notices = [];
  const context = { payload, repo: { owner: 'atul-upadhyay-7', repo: 'shelfmark' } };
  const github = { rest: { issues: { addLabels: async (args) => { calls.push(args); return {}; } } } };
  const core = { notice: (m) => notices.push(m), setFailed: (m) => { throw new Error(m); } };
  const script = extractScript();
  // The workflow script calls main() itself and swallows nothing, so give it a tick.
  new Function('context', 'github', 'core', script)(context, github, core);
  await new Promise((r) => setTimeout(r, 20));
  return { calls, notices, labelsOnItem };
}

const issueYes = [
  '### What happened', '', 'Nothing loaded.', '',
  '### Are you taking part in Winter of Code 2027?', '', 'Yes, I am taking part in Winter of Code 2027', ''
].join('\n');
const issueNo = [
  '### What happened', '', 'Nothing loaded.', '',
  '### Are you taking part in Winter of Code 2027?', '', 'No', ''
].join('\n');
const prYes = ['## Winter of Code 2027', '', '- [x] I am taking part in Winter of Code 2027 (ECWOC), and this pull request is part of it', '', '## Why', '', 'because'].join('\n');
const prNo = ['## Winter of Code 2027', '', '- [ ] I am taking part in Winter of Code 2027 (ECWOC), and this pull request is part of it', '', '## Why', '', 'because'].join('\n');

const cases = [
  { name: 'issue form answered yes', payload: { issue: { number: 1, body: issueYes, labels: [], user: { type: 'User' } } }, expect: 1 },
  { name: 'issue form answered no', payload: { issue: { number: 2, body: issueNo, labels: [], user: { type: 'User' } } }, expect: 0 },
  { name: 'issue form left blank', payload: { issue: { number: 3, body: '### What happened\n\nSomething', labels: [], user: { type: 'User' } } }, expect: 0 },
  { name: 'pull request box ticked', payload: { pull_request: { number: 4, body: prYes, labels: [], draft: false, user: { type: 'User' } } }, expect: 1 },
  { name: 'pull request box not ticked', payload: { pull_request: { number: 5, body: prNo, labels: [], draft: false, user: { type: 'User' } } }, expect: 0 },
  { name: 'already labelled', payload: { issue: { number: 6, body: issueYes, labels: [{ name: 'woc-2027' }], user: { type: 'User' } } }, expect: 0 },
  { name: 'draft pull request', payload: { pull_request: { number: 7, body: prYes, labels: [], draft: true, user: { type: 'User' } } }, expect: 0 },
  { name: 'bot author', payload: { issue: { number: 8, body: issueYes, labels: [], user: { type: 'Bot' } } }, expect: 0 }
];


for (const c of cases) {
  test('winter of code labelling: ' + c.name, async () => {
    const res = await run(c.payload);
    assert.strictEqual(res.calls.length, c.expect);
    if (c.expect > 0) assert.deepStrictEqual(res.calls[0].labels, ['woc-2027']);
  });
}
