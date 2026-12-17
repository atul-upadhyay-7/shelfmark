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
  function collect(contributors, pulls) {
    const byLogin = new Map();
    (contributors || []).forEach(function (c) {
      if (!c || !c.login || isBot(c)) return;
      byLogin.set(c.login.toLowerCase(), {
        login: c.login,
        avatar: c.avatar_url || null,
        commits: c.contributions || 0,
        merged: 0,
        first: null
      });
    });
    (pulls || []).forEach(function (pr) {
      if (!pr || !pr.merged_at || !pr.user || !pr.user.login || isBot(pr.user)) return;
      const key = pr.user.login.toLowerCase();
      const row = byLogin.get(key) || { login: pr.user.login, avatar: pr.user.avatar_url || null, commits: 0, merged: 0, first: null };
      row.merged += 1;
      if (!row.first || pr.merged_at < row.first) row.first = pr.merged_at;
      byLogin.set(key, row);
    });
    return Array.from(byLogin.values()).sort(function (a, b) {
      if (b.commits !== a.commits) return b.commits - a.commits;
      if (b.merged !== a.merged) return b.merged - a.merged;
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
      '| Contributor | Commits | Merged pull requests | First merged pull request |',
      '| --- | --- | --- | --- |'
    ];
    rows.forEach(function (r) {
      const login = String(r.login).replace(/\|/g, '\\|');
      lines.push('| [@' + login + '](https://github.com/' + login + ') | ' + (r.commits || 0) + ' | ' + (r.merged || 0) + ' | ' + day(r.first) + ' |');
    });
    const commits = rows.reduce(function (a, r) { return a + (r.commits || 0); }, 0);
    const merged = rows.reduce(function (a, r) { return a + (r.merged || 0); }, 0);
    lines.push('');
    lines.push(rows.length + ' ' + plural(rows.length, 'contributor', 'contributors') +
      ', ' + commits + ' ' + plural(commits, 'commit', 'commits') + ' on main, ' +
      merged + ' merged ' + plural(merged, 'pull request', 'pull requests') + '. Sorted by commits.');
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
