/* Shelfmark remind: pick forgotten bookmarks (saved, never opened since). Pure, testable. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { remind: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DAY = 86400000;

  // bookmarks: [{id, url, title, dateAdded}]
  // meta: {id: {opened: bool}}
  // opts: {staleDays, limit, now}
  // Oldest forgotten first.
  function pickForgotten(bookmarks, meta, opts) {
    opts = opts || {};
    const now = opts.now || Date.now();
    const staleMs = (opts.staleDays == null ? 14 : opts.staleDays) * DAY;
    const limit = opts.limit == null ? 5 : opts.limit;
    meta = meta || {};
    const stale = (bookmarks || []).filter(function (b) {
      if (!b.url) return false;
      const added = b.dateAdded || 0;
      if (now - added < staleMs) return false;
      const m = meta[b.id];
      return !(m && m.opened);
    });
    stale.sort(function (a, b) { return (a.dateAdded || 0) - (b.dateAdded || 0); });
    return stale.slice(0, limit);
  }

  function ageLabel(dateAdded, now) {
    const days = Math.floor(((now || Date.now()) - (dateAdded || 0)) / DAY);
    if (days < 1) return 'today';
    if (days === 1) return '1 day ago';
    if (days < 30) return days + ' days ago';
    const months = Math.floor(days / 30);
    if (months < 12) return months === 1 ? '1 month ago' : months + ' months ago';
    const years = Math.floor(months / 12);
    return years === 1 ? '1 year ago' : years + ' years ago';
  }

  return { pickForgotten: pickForgotten, ageLabel: ageLabel, DAY: DAY };
});
