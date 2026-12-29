/* Shelfmark search: rank bookmarks against the local page-text index. Pure, testable. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { search: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function terms(query) {
    return [...new Set(String(query || '').toLowerCase().split(/\s+/).filter(Boolean))];
  }

  function countHits(hay, needle) {
    if (!needle) return 0;
    let n = 0, i = 0;
    while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; }
    return n;
  }

  function snippet(text, term, width) {
    width = width || 180;
    if (!text) return '';
    const low = text.toLowerCase();
    const i = term ? low.indexOf(term) : -1;
    if (i === -1) return text.slice(0, width).trim() + (text.length > width ? '…' : '');
    const start = Math.max(0, i - Math.floor(width / 3));
    const end = Math.min(text.length, i + width - (i - start));
    return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
  }

  // docs: [{url, title, text, addedAt}]. Returns ranked hits with snippets.
  function searchDocs(docs, query, limit) {
    const ts = terms(query);
    if (!ts.length) return [];
    const hits = [];
    (docs || []).forEach(function (d) {
      const title = (d.title || '').toLowerCase();
      const url = (d.url || '').toLowerCase();
      const text = (d.text || '').toLowerCase();
      let score = 0, firstTerm = null, textMatched = false;
      for (let i = 0; i < ts.length; i++) {
        const t = ts[i];
        if (title.indexOf(t) !== -1) { score += 10; if (!firstTerm) firstTerm = t; }
        if (url.indexOf(t) !== -1) score += 4;
        const n = countHits(text, t);
        if (n > 0) { score += Math.min(n, 10); textMatched = true; if (!firstTerm) firstTerm = t; }
      }
      if (score > 0) {
        hits.push({
          url: d.url, title: d.title, addedAt: d.addedAt, score: score,
          snippet: snippet(d.text || '', firstTerm, 180),
          textMatched: textMatched
        });
      }
    });
    hits.sort(function (a, b) { return b.score - a.score || (b.addedAt || 0) - (a.addedAt || 0); });
    return hits.slice(0, limit || 50);
  }

  return { searchDocs: searchDocs, snippet: snippet, terms: terms };
});
