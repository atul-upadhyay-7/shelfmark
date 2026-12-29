/* Runs the labelling script out of the workflow file against stand-in payloads,
   so the rules are checked by something that fails loudly when they break. The
   script is read from the YAML rather than copied, so the test cannot drift from
   what actually runs on GitHub. */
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

// payload: the event payload. action: the event action for issue events.
// files: what a pull request changed, per pull request number.
// pullRequests: what the commit lookup returns, keyed by commit sha.
async function run({ payload, action = 'opened', files = {}, pullRequests = {}, lookup, openIssues = [], timeline = {} }) {
  const calls = [];
  const assigns = [];
  const closes = [];
  const notices = [];
  const context = { payload: { action, ...payload }, repo: { owner: 'atul-upadhyay-7', repo: 'shelfmark' } };
  const github = {
    rest: {
      issues: {
        get: async () => ({ data: lookup || context.payload.issue || {} }),
        addLabels: async (args) => { calls.push(args); return {}; },
        addAssignees: async (args) => { assigns.push(args); return {}; },
        listForRepo: async () => ({ data: openIssues }),
        listEventsForTimeline: async ({ issue_number }) => ({ data: timeline[issue_number] || [] }),
        update: async (args) => { closes.push(args); return {}; }
      },
      pulls: {
        listFiles: async ({ pull_number }) => ({ data: (files[pull_number] || []).map((filename) => ({ filename })) })
      },
      repos: {
        listPullRequestsAssociatedWithCommit: async ({ commit_sha }) => ({ data: pullRequests[commit_sha] || [] })
      }
    }
  };
  const core = { notice: (m) => notices.push(m), setFailed: (m) => { throw new Error(m); } };
  new Function('context', 'github', 'core', extractScript())(context, github, core);
  // The script calls main() itself and reports through core.notice or setFailed.
  await new Promise((r) => setTimeout(r, 60));
  return { calls, assigns, closes, notices };
}

function applied(result, index = 0) {
  return result.calls.length > index ? result.calls[index].labels.slice().sort() : [];
}

const issueYes = [
  '### What happened', '', 'Nothing loaded.', '',
  '### Are you taking part in Winter of Code 2027?', '', 'Yes, I am taking part in Winter of Code 2027', ''
].join('\n');
const issueNo = [
  '### What happened', '', 'Nothing loaded.', '',
  '### Are you taking part in Winter of Code 2027?', '', 'No', ''
].join('\n');
const issueYesAccessible = [
  '### What happened', '', 'The panel cannot be reached with Tab.', '',
  '### Accessibility', '', '- [x] This is an accessibility problem', '',
  '### Are you taking part in Winter of Code 2027?', '', 'Yes, I am taking part in Winter of Code 2027', ''
].join('\n');

const prBody = ({ woc = false, ticks = [] }) => [
  '## Winter of Code 2027', '',
  `- [${woc ? 'x' : ' '}] I am taking part in Winter of Code 2027 (ECWOC), and this pull request is part of it`, '',
  '## What kind of change is this', '',
  ...['Bug fix', 'New feature', 'Documentation only', 'Tests only', 'Refactor or cleanup, with no change in behaviour', 'Accessibility fix']
    .map((label) => `- [${ticks.includes(label) ? 'x' : ' '}] ${label}`),
  '',
  '## What this changes', '', 'A thing.', '',
  '## Why', '', 'Because.', '',
  '## Checks', '',
  '- [x] `node --test tests/*.test.js` passes',
  '- [x] No new dependencies, no network calls, no telemetry',
  '- [ ] Tests added or updated for logic changes'
].join('\n');

const issue = (body, extra = {}) => ({ issue: { number: 1, body, labels: [], user: { type: 'User' }, ...extra } });
const merged = (number, body, extra = {}) => ({ number, body, labels: [], merged_at: '2026-12-15T00:00:00Z', user: { type: 'User' }, ...extra });
const push = (sha, extra = {}) => ({ ref: 'refs/heads/main', head_commit: { id: sha }, commits: [{ id: sha }], ...extra });

const cases = [
  // Issues.
  { name: 'issue form answered yes', payload: issue(issueYes, { labels: [{ name: 'bug' }] }), expect: [['woc-2027']] },
  { name: 'issue form answered no', payload: issue(issueNo, { labels: [{ name: 'bug' }] }), expect: [[]] },
  { name: 'issue form left blank', payload: issue('### What happened\n\nSomething', { labels: [{ name: 'bug' }] }), expect: [[]] },
  { name: 'issue with the accessibility box ticked', payload: issue(issueYesAccessible, { labels: [{ name: 'bug' }] }), expect: [['accessibility', 'woc-2027']] },
  { name: 'issue already carrying the marker', payload: issue(issueYes, { labels: [{ name: 'woc-2027' }, { name: 'bug' }] }), expect: [[]] },
  { name: 'free-form issue with bug headings', payload: issue('## What happens\n\nThe folder keeps its pages.', { title: 'Deleting a folder leaves its pages in the index' }), expect: [['bug']] },
  { name: 'free-form issue with docs headings', payload: issue('## Which page\n\nREADME.md\n\n## What is wrong with it\n\nStale.', { title: 'Install section is out of date' }), expect: [['documentation']] },
  { name: 'free-form issue with headings that disagree', payload: issue('## What happens\n\nCrash.\n\n## Proposal\n\nAdd tags.'), expect: [[]] },
  { name: 'free-form issue with a title and heading that disagree', payload: issue('## What happens\n\nCrash.', { title: 'Add support for tags' }), expect: [[]] },
  { name: 'free-form issue with a heading and a neutral title', payload: issue('## Steps to reproduce\n\n1. Delete a folder.', { title: 'Deleting a folder' }), expect: [['bug']] },
  { name: 'free-form issue reopened with a type already on it', payload: issue('## What happens\n\nCrash.', { labels: [{ name: 'enhancement' }] }), action: 'reopened', expect: [[]] },
  { name: 'free-form issue with nothing to go on', payload: issue('## Notes\n\nNot sure.'), expect: [[]] },
  { name: 'title alone is not enough to guess from', payload: issue('## Notes\n\nDetails later.', { title: 'Bug: folder delete leaves the index behind' }), expect: [[]] },
  {
    name: 'a type label that arrives only from the fresh read is honoured',
    payload: issue('## What happens\n\nCrash.'),
    lookup: { number: 1, title: 'Crash', body: '## What happens\n\nCrash.', labels: [{ name: 'bug' }], user: { type: 'User' } },
    expect: [[]]
  },
  {
    name: 'ticked type does not override a type already on the issue',
    payload: issue('### What happened\n\nCrash.\n\n### Accessibility\n\n- [x] This is an accessibility problem', { labels: [{ name: 'enhancement' }] }),
    expect: [['accessibility']]
  },
  {
    name: 'ticked type and accessibility on an unlabelled issue',
    payload: issue('### What happened\n\nCrash.\n\n### Accessibility\n\n- [x] This is an accessibility problem', { title: 'Crash on start' }),
    expect: [['accessibility', 'bug']]
  },
  { name: 'issue from a bot', payload: issue(issueYes, { user: { type: 'Bot' } }), expect: [[]] },
  { name: 'issue edited later to tick the box', payload: issue(issueYes, { labels: [{ name: 'bug' }] }), action: 'edited', expect: [['woc-2027']] },
  { name: 'issue edited with both labels already there', payload: issue(issueYesAccessible, { labels: [{ name: 'woc-2027' }, { name: 'accessibility' }] }), action: 'edited', expect: [[]] },
  { name: 'issue reopened', payload: issue(issueYesAccessible, { labels: [{ name: 'bug' }] }), action: 'reopened', expect: [['accessibility', 'woc-2027']] },

  // A merge commit on main.
  {
    name: 'merge commit, winter of code only',
    payload: push('m1'),
    pullRequests: { m1: [merged(20, prBody({ woc: true }))] },
    expect: [['woc-2027']]
  },
  {
    name: 'merge commit, nothing ticked still gets the marker',
    payload: push('m2'),
    pullRequests: { m2: [merged(21, prBody({}))] },
    expect: [['woc-2027']]
  },
  {
    name: 'merge commit, bug fix ticked',
    payload: push('m3'),
    pullRequests: { m3: [merged(22, prBody({ ticks: ['Bug fix'] }))] },
    expect: [['bug', 'woc-2027']]
  },
  {
    name: 'merge commit, feature and accessibility ticked',
    payload: push('m4'),
    pullRequests: { m4: [merged(23, prBody({ ticks: ['New feature', 'Accessibility fix'] }))] },
    expect: [['accessibility', 'enhancement', 'woc-2027']]
  },
  {
    name: 'merge commit, refactor ticked',
    payload: push('m5'),
    pullRequests: { m5: [merged(24, prBody({ ticks: ['Refactor or cleanup, with no change in behaviour'] }))] },
    expect: [['refactor', 'woc-2027']]
  },
  {
    name: 'merge commit, body with no template at all',
    payload: push('m6'),
    pullRequests: { m6: [merged(25, 'Fixes the thing.')] },
    expect: [['woc-2027']]
  },
  {
    name: 'merge commit, pull request already labelled',
    payload: push('m7'),
    pullRequests: { m7: [merged(26, prBody({ woc: true }), { labels: [{ name: 'woc-2027' }, { name: 'documentation' }] })] },
    files: { 26: ['README.md'] },
    expect: [[]]
  },
  {
    name: 'merge commit from a fork',
    payload: push('m8'),
    pullRequests: { m8: [merged(27, prBody({ woc: true }), { head: { repo: { fork: true, full_name: 'someone/shelfmark' } } })] },
    expect: [['woc-2027']]
  },
  {
    name: 'merge commit from a bot pull request',
    payload: push('m9'),
    pullRequests: { m9: [merged(28, prBody({ woc: true }), { user: { type: 'Bot' } })] },
    expect: [[]]
  },

  // A squash merge: one commit on main, same lookup.
  {
    name: 'squash merge, bug fix and tests ticked',
    payload: push('s1'),
    pullRequests: { s1: [merged(30, prBody({ ticks: ['Bug fix', 'Tests only'] }))] },
    expect: [['bug', 'tests', 'woc-2027']]
  },
  {
    name: 'squash merge, docs-only paths',
    payload: push('s2'),
    pullRequests: { s2: [merged(31, prBody({}))] },
    files: { 31: ['README.md', 'docs/install.md'] },
    expect: [['documentation', 'woc-2027']]
  },
  {
    name: 'squash merge, tests-only paths',
    payload: push('s3'),
    pullRequests: { s3: [merged(32, prBody({}))] },
    files: { 32: ['tests/search.test.js'] },
    expect: [['tests', 'woc-2027']]
  },
  {
    name: 'squash merge, workflow paths',
    payload: push('s4'),
    pullRequests: { s4: [merged(33, prBody({}))] },
    files: { 33: ['.github/workflows/checks.yml'] },
    expect: [['github_actions', 'woc-2027']]
  },
  {
    name: 'squash merge, dependency paths',
    payload: push('s5'),
    pullRequests: { s5: [merged(34, prBody({}))] },
    files: { 34: ['package.json', 'package-lock.json'] },
    expect: [['dependencies', 'woc-2027']]
  },
  {
    name: 'squash merge, mixed paths fall back to the ticks',
    payload: push('s6'),
    pullRequests: { s6: [merged(35, prBody({ ticks: ['Bug fix'] }))] },
    files: { 35: ['lib/index-fetch.js', 'docs/install.md'] },
    expect: [['bug', 'woc-2027']]
  },
  {
    name: 'squash merge, mixed paths with nothing ticked',
    payload: push('s7'),
    pullRequests: { s7: [merged(36, prBody({}))] },
    files: { 36: ['lib/index-fetch.js', 'tests/index-fetch.test.js'] },
    expect: [['woc-2027']]
  },
  {
    name: 'squash merge, docs-only and winter of code',
    payload: push('s8'),
    pullRequests: { s8: [merged(37, prBody({ woc: true }))] },
    files: { 37: ['README.md'] },
    expect: [['documentation', 'woc-2027']]
  },

  // A rebase merge: the pull request is found from a commit further back.
  {
    name: 'rebase merge, found from the last commit of the series',
    payload: { ref: 'refs/heads/main', head_commit: { id: 'r2' }, commits: [{ id: 'r1' }, { id: 'r2' }] },
    pullRequests: { r1: [], r2: [merged(40, prBody({ ticks: ['Bug fix'] }))] },
    expect: [['bug', 'woc-2027']]
  },

  // The title carries the type when the template was never used.
  {
    name: 'merge commit, title prefix and no ticked boxes',
    payload: push('t1'),
    pullRequests: { t1: [merged(60, 'Fixes the popup promise.', { title: 'fix: handle popup opening promise' })] },
    expect: [['bug', 'woc-2027']]
  },
  {
    name: 'merge commit, scoped title prefix',
    payload: push('t2'),
    pullRequests: { t2: [merged(61, 'Faster search.', { title: 'feat(search): cache the index' })] },
    expect: [['enhancement', 'woc-2027']]
  },
  // The owner's own pull requests stay unlabelled, by rule.
  {
    name: 'merge commit, the owner\'s own pull request',
    payload: push('o1'),
    pullRequests: { o1: [merged(62, prBody({ woc: true, ticks: ['Bug fix'] }), { user: { type: 'User', login: 'atul-upadhyay-7' } })] },
    expect: [[]],
    assign: []
  },
  {
    name: 'merge commit, a contributor pull request is labelled and assigned to its author',
    payload: push('o2'),
    pullRequests: { o2: [merged(63, 'Fixes the popup promise.', { title: 'fix: handle popup opening promise', user: { type: 'User', login: 'Tejoshkumar' } })] },
    expect: [['bug', 'woc-2027']],
    assign: [['Tejoshkumar']]
  },

  // Pushes that are not a pull request merge.
  { name: 'push with no pull request behind it', payload: push('n1'), expect: [[]] },
  {
    name: 'push whose commit maps to an open pull request only',
    payload: push('n2'),
    pullRequests: { n2: [{ number: 41, body: prBody({ woc: true }), labels: [], merged_at: null, user: { type: 'User' } }] },
    expect: [[]]
  }
];

for (const c of cases) {
  test('labelling: ' + c.name, async () => {
    const result = await run(c);
    if (c.assign) {
      assert.deepStrictEqual(result.assigns.map((a) => a.assignees.slice().sort()), c.assign);
    }
    if (c.expect.length === 0) {
      assert.strictEqual(result.calls.length, 0);
      return;
    }
    assert.deepStrictEqual(applied(result), c.expect[0]);
  });
}

test('labelling: never asks for more than five labels at once', async () => {
  const body = prBody({ woc: true, ticks: ['Bug fix', 'New feature', 'Documentation only', 'Tests only', 'Refactor or cleanup, with no change in behaviour', 'Accessibility fix'] });
  const result = await run({ payload: push('cap'), pullRequests: { cap: [merged(50, body)] }, files: { 50: ['.github/workflows/checks.yml', 'package.json'] } });
  assert.strictEqual(result.calls.length, 1);
  assert.ok(result.calls[0].labels.length <= 5);
  assert.ok(result.calls[0].labels.includes('woc-2027'));
});

test('labelling: labels at most three pull requests from one push', async () => {
  const prs = [51, 52, 53, 54].map((n) => merged(n, prBody({ ticks: ['Bug fix'] })));
  const result = await run({ payload: push('multi'), pullRequests: { multi: prs } });
  assert.strictEqual(result.calls.length, 3);
});

// Closing the issue a contributor was assigned, when their pull request names
// none. One eligible issue closes; none or several are left alone.
const assignedBefore = (login) => [{ event: 'assigned', assignee: { login }, created_at: '2026-12-01T00:00:00Z' }];
const contributorPr = (number, extra = {}) => merged(number, prBody({ ticks: ['Bug fix'] }), {
  created_at: '2026-12-10T00:00:00Z',
  user: { login: 'Tejoshkumar', type: 'User' },
  ...extra
});

test('closing: one issue assigned before the pull request is closed', async () => {
  const result = await run({
    payload: push('one'),
    pullRequests: { one: [contributorPr(70)] },
    files: { 70: ['manager.js'] },
    openIssues: [{ number: 75, title: 'Popup', assignees: [{ login: 'Tejoshkumar' }] }],
    timeline: { 75: assignedBefore('Tejoshkumar') }
  });
  assert.deepStrictEqual(result.closes.map((c) => c.issue_number), [75]);
  assert.strictEqual(result.closes[0].state, 'closed');
  assert.ok(result.notices.some((n) => /Closed #75/.test(n)));
});

test('closing: two assigned issues close nothing', async () => {
  const result = await run({
    payload: push('two'),
    pullRequests: { two: [contributorPr(71)] },
    files: { 71: ['manager.js'] },
    openIssues: [{ number: 75 }, { number: 76 }],
    timeline: { 75: assignedBefore('Tejoshkumar'), 76: assignedBefore('Tejoshkumar') }
  });
  assert.deepStrictEqual(result.closes, []);
  assert.ok(result.notices.some((n) => /leaving them alone/.test(n)));
});

test('closing: no assigned issue closes nothing', async () => {
  const result = await run({
    payload: push('none'),
    pullRequests: { none: [contributorPr(72)] },
    files: { 72: ['manager.js'] },
    openIssues: []
  });
  assert.deepStrictEqual(result.closes, []);
  assert.ok(result.notices.some((n) => /leaving them alone/.test(n)));
});

test('closing: a pull request that names its issue is left to GitHub', async () => {
  const body = prBody({ ticks: ['Bug fix'] }) + '\n\nCloses #75';
  const result = await run({
    payload: push('names'),
    pullRequests: { names: [contributorPr(73, { body })] },
    files: { 73: ['manager.js'] },
    openIssues: [{ number: 75 }],
    timeline: { 75: assignedBefore('Tejoshkumar') }
  });
  assert.deepStrictEqual(result.closes, []);
});

test('closing: an assignment made after the pull request opened does not count', async () => {
  const result = await run({
    payload: push('late'),
    pullRequests: { late: [contributorPr(74)] },
    files: { 74: ['manager.js'] },
    openIssues: [{ number: 75 }],
    timeline: { 75: [{ event: 'assigned', assignee: { login: 'Tejoshkumar' }, created_at: '2026-12-20T00:00:00Z' }] }
  });
  assert.deepStrictEqual(result.closes, []);
});
