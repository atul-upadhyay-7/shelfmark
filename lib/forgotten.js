/* Shelfmark forgotten: shared live query for unopened bookmarks.
   Used by the background worker (digest alarm) and the manager page. Browser only. */
(function (root, factory) {
  const S = root.Shelfmark || {};
  const out = factory(S);
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { forgotten: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (S) {
  const MAX_HISTORY_CHECKS = 300;

  async function loadMeta() {
    const data = await S.p(S.api.storage.local.get, 'meta');
    return (data && data.meta) || {};
  }

  async function saveMeta(meta) {
    return S.p(S.api.storage.local.set, { meta: meta });
  }

  // Live list of forgotten bookmarks: saved >= staleDays ago, not opened since.
  // Verifies candidates against history.getVisits so pre-existing bookmarks work too.
  async function listForgotten(staleDays, limit) {
    const treeRes = await S.p(S.api.bookmarks.getTree);
    const all = S.tree.allBookmarks(treeRes);
    const meta = await loadMeta();
    const now = Date.now();
    const candidates = S.remind.pickForgotten(all, meta, { staleDays: staleDays, limit: 100000, now: now });
    let checked = 0;
    let changed = false;
    for (let i = 0; i < candidates.length && checked < MAX_HISTORY_CHECKS; i++) {
      const b = candidates[i];
      checked++;
      try {
        const visits = await S.p(S.api.history.getVisits, { url: b.url });
        const openedSince = (visits || []).some(function (v) { return v.visitTime > (b.dateAdded || 0) + 1000; });
        if (openedSince) {
          meta[b.id] = Object.assign({}, meta[b.id], { url: b.url, title: b.title, dateAdded: b.dateAdded, opened: true });
          b._opened = true;
          changed = true;
        }
      } catch (e) { /* history not available for this url; leave as unopened */ }
    }
    if (changed) { try { await saveMeta(meta); } catch (e) {} }
    return candidates.filter(function (b) { return !b._opened; }).slice(0, limit || 100000);
  }

  async function markOpened(id) {
    const meta = await loadMeta();
    meta[id] = Object.assign({}, meta[id], { opened: true });
    return saveMeta(meta);
  }

  return { listForgotten: listForgotten, markOpened: markOpened, loadMeta: loadMeta, saveMeta: saveMeta };
});
