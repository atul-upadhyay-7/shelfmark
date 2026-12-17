/* Shelfmark notes: a line or two of your own words on a bookmark.
   Pure, so the rules can be tested without a browser. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { notes: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  const MAX = 2000;

  function clean(text) {
    return String(text == null ? '' : text).replace(/\r\n/g, '\n').trim().slice(0, MAX);
  }

  function get(map, id) {
    const rec = map && map[id];
    return rec && rec.text ? rec.text : '';
  }

  function has(map, id) {
    return get(map, id).length > 0;
  }

  // Saving an empty note removes it, so clearing the box is how you forget it.
  function set(map, id, text, now) {
    const next = {};
    const src = map || {};
    Object.keys(src).forEach(function (key) { next[key] = src[key]; });
    if (!id) return next;
    const body = clean(text);
    if (!body) { delete next[id]; return next; }
    next[id] = { text: body, at: now || Date.now() };
    return next;
  }

  function remove(map, id) {
    return set(map, id, '', 0);
  }

  function forget(map, ids) {
    const next = {};
    const src = map || {};
    Object.keys(src).forEach(function (key) { next[key] = src[key]; });
    (ids || []).forEach(function (id) { delete next[id]; });
    return next;
  }

  function count(map) {
    return Object.keys(map || {}).filter(function (id) { return has(map, id); }).length;
  }

  // A note on the card is one line until it is opened.
  function preview(text, max) {
    const body = clean(text).replace(/\s+/g, ' ');
    const limit = max || 90;
    return body.length > limit ? body.slice(0, limit - 1).trimEnd() + '\u2026' : body;
  }

  return { MAX: MAX, clean: clean, get: get, has: has, set: set, remove: remove, forget: forget, count: count, preview: preview };
});
