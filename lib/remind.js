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

  // Parse a typed reminder setting and keep it inside the range its field
  // advertises. The min/max attributes only constrain the spinner, not
  // typing, so "-5" or "999" would otherwise be stored as typed. A value
  // that is not a number falls back to the default, as before.
  function clampSetting(value, min, max, fallback) {
    const n = parseInt(value, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function ageLabel(dateAdded, now) {
    const i18n = typeof globalThis !== 'undefined' && globalThis.Shelfmark && globalThis.Shelfmark.i18n;
    const t = i18n ? i18n.t : function (key, subs) {
      const en = { today: 'today', dayAgo: '1 day ago', daysAgo: '$COUNT$ days ago',
        monthAgo: '1 month ago', monthsAgo: '$COUNT$ months ago',
        yearAgo: '1 year ago', yearsAgo: '$COUNT$ years ago' };
      return en[key].replace('$COUNT$', subs && subs[0]);
    };
    const days = Math.floor(((now || Date.now()) - (dateAdded || 0)) / DAY);
    if (days < 1) return t('today');
    if (days === 1) return t('dayAgo');
    if (days < 30) return t('daysAgo', [days]);
    const months = Math.floor(days / 30);
    if (months < 12) return months === 1 ? t('monthAgo') : t('monthsAgo', [months]);
    const years = Math.floor(months / 12);
    return years === 1 ? t('yearAgo') : t('yearsAgo', [years]);
  }

  return { pickForgotten: pickForgotten, ageLabel: ageLabel, clampSetting: clampSetting, DAY: DAY };
});
