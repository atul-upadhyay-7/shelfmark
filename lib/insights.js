/* Shelfmark insights: what the shelf is made of, worked out from the bookmark
   list itself. Pure, so the numbers can be tested. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { insights: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  const DAY = 86400000;

  function host(url) {
    try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; }
  }

  function pages(bookmarks) {
    return (bookmarks || []).filter(function (b) { return b && b.url; });
  }

  // Five buckets, oldest last, so the shape of the shelf reads left to right.
  function ageBuckets(bookmarks, now) {
    const at = now || Date.now();
    const buckets = [
      { key: 'week', label: 'Last 7 days', count: 0 },
      { key: 'month', label: '8 to 30 days', count: 0 },
      { key: 'quarter', label: '31 to 90 days', count: 0 },
      { key: 'year', label: '91 days to a year', count: 0 },
      { key: 'older', label: 'Over a year', count: 0 }
    ];
    pages(bookmarks).forEach(function (b) {
      const age = at - (Number(b.dateAdded) || at);
      const days = Math.floor(age / DAY);
      if (days < 7) buckets[0].count += 1;
      else if (days < 31) buckets[1].count += 1;
      else if (days < 91) buckets[2].count += 1;
      else if (days < 365) buckets[3].count += 1;
      else buckets[4].count += 1;
    });
    return buckets;
  }

  function topHosts(bookmarks, limit) {
    const counts = {};
    pages(bookmarks).forEach(function (b) {
      const h = host(b.url);
      if (!h) return;
      counts[h] = (counts[h] || 0) + 1;
    });
    return Object.keys(counts)
      .map(function (h) { return { host: h, count: counts[h] }; })
      .sort(function (a, b) { return b.count - a.count || a.host.localeCompare(b.host); })
      .slice(0, limit || 5);
  }

  function summarise(bookmarks, now) {
    const list = pages(bookmarks);
    const hosts = {};
    let oldest = null;
    let newest = null;
    list.forEach(function (b) {
      const h = host(b.url);
      if (h) hosts[h] = true;
      const added = Number(b.dateAdded) || 0;
      if (!added) return;
      if (oldest === null || added < oldest) oldest = added;
      if (newest === null || added > newest) newest = added;
    });
    const at = now || Date.now();
    const stale = list.filter(function (b) {
      const added = Number(b.dateAdded) || at;
      return at - added >= 365 * DAY;
    }).length;
    return {
      total: list.length,
      hosts: Object.keys(hosts).length,
      oldest: oldest,
      newest: newest,
      overAYear: stale
    };
  }

  // A bar is a share of the biggest bucket, so the tallest one always fills it.
  function pct(count, max) {
    const top = Math.max(1, Number(max) || 1);
    const share = Math.round((Number(count) || 0) / top * 100);
    return Math.min(100, Math.max(0, share));
  }

  function daysOld(dateAdded, now) {
    const added = Number(dateAdded) || 0;
    if (!added) return null;
    return Math.floor(((now || Date.now()) - added) / DAY);
  }

  return { host: host, ageBuckets: ageBuckets, topHosts: topHosts, summarise: summarise, pct: pct, daysOld: daysOld };
});
