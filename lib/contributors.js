/* Shelfmark contributors: turns GitHub's contributor and pull request lists
   into the table in the README. Pure, so it can be tested without the network. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { contributors: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  // A bot is not a person, so it does not get a row.
  function isBot(user) {
    const login = (user && user.login) || '';
    return !!(user && user.type === 'Bot') || /\[bot\]$/i.test(login);
  }

  // contributors: /repos/:owner/:repo/contributors (commits on the default branch)
  // pulls:        /repos/:owner/:repo/pulls?state=closed (merged ones only are counted)
  // issues:       /repos/:owner/:repo/issues?state=closed (pull requests are skipped)
  //
  // The order is what people can act on: merged pull requests first, then issues
  // closed, then commits. A person with one merged pull request outranks someone
  // with thirty commits, which is the point of a leaderboard.
  //
  // The repository owner is left out: this table lists the people contributing to
  // the project, not the maintainer ranked against them, so the owner is dropped
  // from the rows and from the avatars row above it.
  function collect(contributors, pulls, issues, owner) {
    const ownerKey = String(owner || '').toLowerCase();
    function isOwner(user) {
      return !!ownerKey && String((user && user.login) || '').toLowerCase() === ownerKey;
    }
    const byLogin = new Map();
    function row(user) {
      const key = user.login.toLowerCase();
      if (!byLogin.has(key)) {
        byLogin.set(key, { login: user.login, avatar: user.avatar_url || null, commits: 0, merged: 0, issues: 0, first: null });
      }
      return byLogin.get(key);
    }
    (contributors || []).forEach(function (c) {
      if (!c || !c.login || isBot(c) || isOwner(c)) return;
      row(c).commits = c.contributions || 0;
    });
    (pulls || []).forEach(function (pr) {
      if (!pr || !pr.merged_at || !pr.user || !pr.user.login || isBot(pr.user) || isOwner(pr.user)) return;
      const r = row(pr.user);
      r.merged += 1;
      if (!r.first || pr.merged_at < r.first) r.first = pr.merged_at;
    });
    (issues || []).forEach(function (issue) {
      if (!issue || issue.pull_request) return;
      (issue.assignees || []).forEach(function (a) {
        if (!a || !a.login || isBot(a) || isOwner(a)) return;
        row(a).issues += 1;
      });
    });
    return Array.from(byLogin.values()).sort(function (a, b) {
      if (b.merged !== a.merged) return b.merged - a.merged;
      if (b.issues !== a.issues) return b.issues - a.issues;
      if (b.commits !== a.commits) return b.commits - a.commits;
      return a.login.localeCompare(b.login);
    });
  }

  function day(iso) {
    const s = String(iso || '');
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '\u2014';
  }

  function plural(n, one, many) { return n === 1 ? one : many; }

  function table(rows) {
    if (!rows || !rows.length) return 'No merged pull requests yet. The first one gets the first row.';
    const lines = [
      '| Contributor | Merged pull requests | Issues closed | Commits | First merged pull request |',
      '| --- | --- | --- | --- | --- |'
    ];
    rows.forEach(function (r) {
      const login = String(r.login).replace(/\|/g, '\\|');
      lines.push('| [@' + login + '](https://github.com/' + login + ') | ' + (r.merged || 0) + ' | ' + (r.issues || 0) + ' | ' + (r.commits || 0) + ' | ' + day(r.first) + ' |');
    });
    const merged = rows.reduce(function (a, r) { return a + (r.merged || 0); }, 0);
    const closed = rows.reduce(function (a, r) { return a + (r.issues || 0); }, 0);
    const commits = rows.reduce(function (a, r) { return a + (r.commits || 0); }, 0);
    lines.push('');
    lines.push(rows.length + ' ' + plural(rows.length, 'contributor', 'contributors') +
      ', ' + merged + ' merged ' + plural(merged, 'pull request', 'pull requests') +
      ', ' + closed + ' ' + plural(closed, 'issue', 'issues') + ' closed and ' +
      commits + ' ' + plural(commits, 'commit', 'commits') + ' between them. Sorted by merged pull requests, then issues closed.');
    return lines.join('\n');
  }

  // Avatars come from GitHub's own avatar host, so the README carries no other
  // service. The link on each one goes to that person's profile.
  function faces(rows) {
    if (!rows || !rows.length) return '';
    const parts = rows.map(function (r) {
      const login = String(r.login);
      const src = r.avatar ? r.avatar + (r.avatar.indexOf('?') === -1 ? '?s=64' : '&s=64') : 'https://github.com/' + login + '.png?size=64';
      return '<a href="https://github.com/' + login + '" title="' + login + '"><img src="' + src + '" width="40" height="40" alt="' + login + '"></a>';
    });
    return '<p>' + parts.join(' ') + '</p>';
  }

  return { isBot: isBot, collect: collect, table: table, faces: faces, day: day };
});

