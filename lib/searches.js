/* Shelfmark saved searches: the queries a person wants to keep at hand.
   Pure, so the rules can be tested without a browser. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { searches: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  const MAX = 20;

  function clean(q) {
    return String(q == null ? '' : q).replace(/\s+/g, ' ').trim();
  }

  function same(a, b) {
    return clean(a).toLowerCase() === clean(b).toLowerCase();
  }

  function has(list, q) {
    const want = clean(q);
    if (!want) return false;
    return (list || []).some(function (item) { return same(item && item.q, want); });
  }

  // Newest first, one entry per query however it is typed, and a cap so the
  // list cannot grow without bound.
  function add(list, q, now) {
    const want = clean(q);
    const out = (list || []).filter(function (item) { return item && item.q && !same(item.q, want); });
    if (!want) return out;
    out.unshift({ q: want, at: now || Date.now() });
    return out.slice(0, MAX);
  }

  function remove(list, q) {
    return (list || []).filter(function (item) { return !same(item && item.q, q); });
  }

  function label(item) {
    return item && item.q ? item.q : '';
  }

  return { MAX: MAX, clean: clean, has: has, add: add, remove: remove, label: label };
});
