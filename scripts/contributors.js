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

async function page(url) {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'shelfmark-contributors' };
  if (process.env.GITHUB_TOKEN) headers.authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  const res = await fetch(url, { headers });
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
  return { rows: await res.json(), next: next };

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

async function main() {
  const contributors = await all('https://api.github.com/repos/' + OWNER + '/' + REPO + '/contributors?per_page=100');
  const pulls = await all('https://api.github.com/repos/' + OWNER + '/' + REPO + '/pulls?state=closed&per_page=100');
  const issues = await all('https://api.github.com/repos/' + OWNER + '/' + REPO + '/issues?state=closed&per_page=100');
  const rows = C.collect(contributors, pulls, issues);
  const block = [START, C.faces(rows), '', C.table(rows), END].join('\n');

  const readme = fs.readFileSync(README, 'utf8');
  const a = readme.indexOf(START);
  const b = readme.indexOf(END);
  if (a === -1 || b === -1 || b < a) throw new Error('README.md has no ' + START + ' ... ' + END + ' block');
  fs.writeFileSync(README, readme.slice(0, a) + block + readme.slice(b + END.length));
  console.log(rows.length + ' contributors written to README.md');
}

main().catch(function (e) { console.error(e.message); process.exit(1); });

