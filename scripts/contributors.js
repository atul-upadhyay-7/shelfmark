#!/usr/bin/env node
/* Rebuilds the contributor table in README.md from GitHub.
   Run: npm run contributors   (set GITHUB_TOKEN to raise the rate limit) */
const fs = require('fs');
const path = require('path');
const C = require('../lib/contributors.js');

const OWNER = 'atul-upadhyay-7';
const REPO = 'shelfmark';
const START = '<!-- contributors:start -->';
const END = '<!-- contributors:end -->';
const README = path.join(__dirname, '..', 'README.md');

function headers() {
  const out = { accept: 'application/vnd.github+json', 'user-agent': 'shelfmark-contributors' };
  if (process.env.GITHUB_TOKEN) out.authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  return out;
}

async function graphql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: Object.assign({ 'content-type': 'application/json' }, headers()),
    body: JSON.stringify({ query: query, variables: variables || {} })
  });
  if (!res.ok) throw new Error('graphql answered ' + res.status);
  const body = await res.json();
  if (body && body.errors && body.errors.length) {
    throw new Error('graphql: ' + body.errors.map(function (e) { return e.message; }).join('; '));
  }
  return body.data;
}

// The GraphQL API answers closed issues and their assignees exactly, which the
// REST search rows do not do reliably inside a workflow run.
async function closedIssuesFromGraphql() {
  const out = [];
  let cursor = null;
  for (let page = 0; page < 10; page++) {
    const data = await graphql(
      'query($owner:String!,$name:String!,$cursor:String){repository(owner:$owner,name:$name){issues(states:CLOSED,first:100,after:$cursor){pageInfo{hasNextPage endCursor}nodes{number assignees(first:20){nodes{login type}}}}}}',
      { owner: OWNER, name: REPO, cursor: cursor }
    );
    const conn = data && data.repository && data.repository.issues;
    if (!conn) throw new Error('graphql returned no issues connection');
    for (const node of conn.nodes || []) {
      out.push({ number: node.number, assignees: ((node.assignees && node.assignees.nodes) || []).map(function (a) {
        return { login: a.login, type: a.type === 'Bot' ? 'Bot' : 'User' };
      }) });
    }
    if (!conn.pageInfo || !conn.pageInfo.hasNextPage) break;
    cursor = conn.pageInfo.endCursor;
  }
  return out;
}

async function page(url) {
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) throw new Error(url + ' answered ' + res.status);
  const link = res.headers.get('link') || '';
  let next = null;
  for (const part of link.split(',')) {
    const [address, relation] = part.trim().split('>;', 2);
    if (relation && relation.trim() === 'rel="next"' && address.startsWith('<')) {
      const candidate = new URL(address.slice(1));
      if (candidate.origin !== 'https://api.github.com' || candidate.pathname !== new URL(url).pathname) {
        throw new Error('GitHub pagination returned an unexpected URL');
      }
      next = candidate.href;
      break;
    }
  }
  const body = await res.json();
  // A search response wraps its rows in items; a plain list endpoint returns them.
  const rows = Array.isArray(body) ? body : (body && body.items) || [];
  return { rows: rows, next: next };

}

async function all(url) {
  let out = [];
  let next = url;
  while (next) {
    const got = await page(next);
    out = out.concat(got.rows);
    next = got.next;
  }
  return out;
}

// Search is the only listing that answers the two questions exactly: how many
// pull requests are merged, and how many issues are closed. The plain lists mix
// pull requests into the issues, and their order and paging decide what a run
// sees, which is how a table once came out with zero issues closed.
function search(query) {
  return all('https://api.github.com/search/issues?q=' + encodeURIComponent(query) + '&per_page=100');
}

async function main() {
  const contributors = await all('https://api.github.com/repos/' + OWNER + '/' + REPO + '/contributors?per_page=100');
  const merged = await search('repo:' + OWNER + '/' + REPO + ' is:pr is:merged');
  const closedIssues = await search('repo:' + OWNER + '/' + REPO + ' is:issue is:closed');
  const pulls = merged.map(function (item) {
    return {
      number: item.number,
      merged_at: (item.pull_request && item.pull_request.merged_at) || null,
      user: item.user
    };
  });
  // Search returns the issue numbers but its rows are a summary: the assignees
  // can come back empty there, which reads as "no issues closed". Each closed
  // issue is read in full instead, so the count rests on the issue itself.
  let issues = [];
  if (process.env.GITHUB_TOKEN) {
    issues = await closedIssuesFromGraphql();
  } else for (const item of closedIssues) {
    const res = await fetch('https://api.github.com/repos/' + OWNER + '/' + REPO + '/issues/' + item.number, {
      headers: headers()
    });
    if (!res.ok) throw new Error('issue ' + item.number + ' answered ' + res.status);
    const full = await res.json();
    issues.push({ number: full.number, assignees: full.assignees || [], pull_request: full.pull_request });
  }
  const assigned = issues.filter(function (i) { return (i.assignees || []).length; }).length;
  console.log('Fetched ' + contributors.length + ' contributors, ' + pulls.length +
    ' merged pull requests, ' + issues.length + ' closed issues, ' + assigned + ' of them assigned.');
  const rows = C.collect(contributors, pulls, issues, OWNER);
  const block = [START, C.faces(rows), '', C.table(rows), END].join('\n');

  const readme = fs.readFileSync(README, 'utf8');
  const a = readme.indexOf(START);
  const b = readme.indexOf(END);
  if (a === -1 || b === -1 || b < a) throw new Error('README.md has no ' + START + ' ... ' + END + ' block');
  fs.writeFileSync(README, readme.slice(0, a) + block + readme.slice(b + END.length));
  console.log(rows.length + ' contributors written to README.md');
}

main().catch(function (e) { console.error(e.message); process.exit(1); });

