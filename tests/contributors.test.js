const test = require('node:test');
const assert = require('node:assert');
const C = require('../lib/contributors.js');

const people = [
  { login: 'atul-upadhyay-7', type: 'User', contributions: 192, avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' },
  { login: 'dependabot[bot]', type: 'Bot', contributions: 2, avatar_url: 'https://avatars.githubusercontent.com/in/2?v=4' },
  { login: 'Senthil455', type: 'User', contributions: 1, avatar_url: 'https://avatars.githubusercontent.com/u/3?v=4' }
];

const pulls = [
  { number: 1, merged_at: '2026-12-10T18:20:34Z', user: { login: 'atul-upadhyay-7', type: 'User' } },
  { number: 16, merged_at: '2026-12-14T18:09:43Z', user: { login: 'Senthil455', type: 'User' } },
  { number: 24, merged_at: '2026-12-15T03:32:00Z', user: { login: 'atul-upadhyay-7', type: 'User' } },
  { number: 3, merged_at: '2026-12-11T09:47:21Z', user: { login: 'dependabot[bot]', type: 'Bot' } },
  { number: 30, merged_at: null, user: { login: 'atul-upadhyay-7', type: 'User' } }
];

test('bots are left out of the list', () => {
  assert.equal(C.isBot({ login: 'dependabot[bot]', type: 'Bot' }), true);
  assert.equal(C.isBot({ login: 'renovate[bot]', type: 'User' }), true);
  assert.equal(C.isBot({ login: 'someone', type: 'User' }), false);
  const rows = C.collect(people, pulls);
  assert.deepEqual(rows.map((r) => r.login), ['atul-upadhyay-7', 'Senthil455']);
});

test('only merged pull requests are counted', () => {
  const rows = C.collect(people, pulls);
  const atul = rows.find((r) => r.login === 'atul-upadhyay-7');
  assert.equal(atul.merged, 2);
});

test('the first merged pull request is the oldest one', () => {
  const rows = C.collect(people, pulls);
  assert.equal(C.day(rows.find((r) => r.login === 'atul-upadhyay-7').first), '2026-12-10');
  assert.equal(C.day(rows.find((r) => r.login === 'Senthil455').first), '2026-12-14');
});

test('merged pull requests come first, then issues closed, then commits', () => {
  const rows = C.collect([
    { login: 'many-commits', type: 'User', contributions: 40 },
    { login: 'one-merge', type: 'User', contributions: 1 },
    { login: 'closes-issues', type: 'User', contributions: 2 }
  ], [
    { number: 1, merged_at: '2026-12-10T00:00:00Z', user: { login: 'one-merge', type: 'User' } }
  ], [
    { number: 2, assignees: [{ login: 'closes-issues', type: 'User' }] },
    { number: 3, assignees: [{ login: 'closes-issues', type: 'User' }] }
  ]);
  assert.deepEqual(rows.map((r) => r.login), ['one-merge', 'closes-issues', 'many-commits']);
});

test('people with the same counts fall back to the alphabet', () => {
  const rows = C.collect([
    { login: 'b', type: 'User', contributions: 5 },
    { login: 'a', type: 'User', contributions: 5 }
  ], []);
  assert.deepEqual(rows.map((r) => r.login), ['a', 'b']);
});

test('closed issues count per assignee and pull requests are not issues', () => {
  const rows = C.collect([], [], [
    { number: 1, assignees: [{ login: 'solver', type: 'User' }] },
    { number: 2, assignees: [{ login: 'solver', type: 'User' }, { login: 'other', type: 'User' }] },
    { number: 3, pull_request: { url: 'x' }, assignees: [{ login: 'solver', type: 'User' }] },
    { number: 4, assignees: [{ login: 'dependabot[bot]', type: 'Bot' }] }
  ]);
  assert.equal(rows.find((r) => r.login === 'solver').issues, 2);
  assert.equal(rows.find((r) => r.login === 'other').issues, 1);
  assert.equal(rows.some((r) => r.login === 'dependabot[bot]'), false);
});

test('someone whose pull request was merged shows up even with no commits listed', () => {
  const rows = C.collect([], [{ number: 7, merged_at: '2026-12-12T00:00:00Z', user: { login: 'newperson', type: 'User' } }]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].commits, 0);
  assert.equal(rows[0].merged, 1);
});

test('the repository owner is left out of the table and of the avatars row', () => {
  const rows = C.collect(people, pulls, [
    { number: 40, assignees: [{ login: 'atul-upadhyay-7', type: 'User' }] }
  ], 'atul-upadhyay-7');
  assert.deepEqual(rows.map((r) => r.login), ['Senthil455']);
  const md = C.table(rows);
  assert.equal(md.includes('atul-upadhyay-7'), false);
  const html = C.faces(rows);
  assert.equal(html.includes('atul-upadhyay-7'), false);
  assert.ok(html.includes('Senthil455'));
});

test('the owner is matched whatever the case, and only the owner', () => {
  const rows = C.collect([], [
    { number: 1, merged_at: '2026-12-10T00:00:00Z', user: { login: 'Atul-Upadhyay-7', type: 'User' } },
    { number: 2, merged_at: '2026-12-11T00:00:00Z', user: { login: 'atul-upadhyay-8', type: 'User' } }
  ], [], 'atul-upadhyay-7');
  assert.deepEqual(rows.map((r) => r.login), ['atul-upadhyay-8']);
});

test('the table has a row per person and a total line', () => {
  const rows = C.collect(people, pulls);
  const md = C.table(rows);
  const lines = md.split('\n');
  assert.equal(lines[0], '| Contributor | Merged pull requests | Issues closed | Commits | First merged pull request |');
  assert.equal(lines[2], '| [@atul-upadhyay-7](https://github.com/atul-upadhyay-7) | 2 | 0 | 192 | 2026-12-10 |');
  assert.equal(lines[3], '| [@Senthil455](https://github.com/Senthil455) | 1 | 0 | 1 | 2026-12-14 |');
  assert.equal(lines[5], '2 contributors, 3 merged pull requests, 0 issues closed and 193 commits between them. Sorted by merged pull requests, then issues closed.');
});

test('one contributor reads as one, not as 1 contributors', () => {
  const md = C.table(C.collect([{ login: 'solo', type: 'User', contributions: 1 }], []));
  assert.match(md, /1 contributor, 0 merged pull requests, 0 issues closed and 1 commit between them\./);
});

test('an empty list says so instead of printing an empty table', () => {
  assert.equal(C.table([]), 'No merged pull requests yet. The first one gets the first row.');
});

test('a login with a pipe in it cannot break the table', () => {
  const md = C.table([{ login: 'a|b', commits: 1, merged: 0, issues: 0, first: null }]);
  assert.ok(md.includes('a\\|b'));
});

test('faces link to the profile and use GitHub for the picture', () => {
  const html = C.faces([{ login: 'Senthil455', avatar: 'https://avatars.githubusercontent.com/u/3?v=4' }]);
  assert.ok(html.includes('href="https://github.com/Senthil455"'));
  assert.ok(html.includes('src="https://avatars.githubusercontent.com/u/3?v=4&s=64"'));
  assert.equal(C.faces([]), '');
});

test('a missing date prints a dash, not undefined', () => {
  assert.equal(C.day(null), '\u2014');
  assert.equal(C.day('not a date'), '\u2014');
});

