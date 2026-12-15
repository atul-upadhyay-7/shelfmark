/* Shelfmark bookmark removal: collect every id and URL in a removed subtree. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { bookmarkRemoval: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function collectRemoved(id, node, meta) {
    const ids = new Set();
    const urls = new Set();

    function visit(item) {
      if (!item) return;
      if (item.id != null) ids.add(String(item.id));
      if (item.url) urls.add(item.url);
      (item.children || []).forEach(visit);
    }

    visit(node);
    if (id != null) ids.add(String(id));
    ids.forEach(function (removedId) {
      const record = meta && meta[removedId];
      if (record && record.url) urls.add(record.url);
    });

    return { ids: Array.from(ids), urls: Array.from(urls) };
  }

  return { collectRemoved: collectRemoved };
});
