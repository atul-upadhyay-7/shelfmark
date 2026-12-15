/* Shelfmark tags: a small list of words on a bookmark, kept by bookmark id.
   Pure, so the rules can be tested without a browser. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { tags: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  const MAX_LEN = 24;

  // One spelling per tag: lower case, spaces become dashes, anything that is
  // not a letter, a digit or a dash goes, and it cannot run long.
  function normalize(tag) {
    return String(tag == null ? '' : tag)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, MAX_LEN);
  }

  function clone(map) {
    const out = {};
    const src = map || {};
    Object.keys(src).forEach(function (id) { out[id] = (src[id] || []).slice(); });
    return out;
  }

  function tagsFor(map, id) {
    const list = (map && map[id]) || [];
    return list.slice().sort();
  }

  function addTag(map, id, tag) {
    const t = normalize(tag);
    const next = clone(map);
    if (!id || !t) return next;
    const list = next[id] || [];
    if (list.indexOf(t) === -1) list.push(t);
    next[id] = list.sort();
    return next;
  }

  function removeTag(map, id, tag) {
    const t = normalize(tag);
    const next = clone(map);
    if (!id) return next;
    const list = (next[id] || []).filter(function (x) { return x !== t; });
    if (list.length) next[id] = list; else delete next[id];
    return next;
  }

  // Every tag in use, most used first, then alphabetical.
  function allTags(map) {
    const counts = {};
    Object.keys(map || {}).forEach(function (id) {
      (map[id] || []).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    return Object.keys(counts)
      .map(function (t) { return { tag: t, count: counts[t] }; })
      .sort(function (a, b) { return b.count - a.count || a.tag.localeCompare(b.tag); });
  }

  function hasTag(map, id, tag) {
    const t = normalize(tag);
    if (!t) return false;
    return ((map && map[id]) || []).indexOf(t) !== -1;
  }

  function filterByTag(items, map, tag) {
    const t = normalize(tag);
    if (!t) return (items || []).slice();
    return (items || []).filter(function (item) { return hasTag(map, item && item.id, t); });
  }

  // Removing a bookmark should not leave its tags behind for a dead id.
  function forget(map, ids) {
    const next = clone(map);
    (ids || []).forEach(function (id) { delete next[id]; });
    return next;
  }

  return {
    MAX_LEN: MAX_LEN,
    normalize: normalize,
    tagsFor: tagsFor,
    addTag: addTag,
    removeTag: removeTag,
    allTags: allTags,
    hasTag: hasTag,
    filterByTag: filterByTag,
    forget: forget
  };
});
