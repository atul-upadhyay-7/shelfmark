/* Shelfmark selection: the small pieces behind picking several bookmarks at
   once and acting on all of them. Pure, so the rules can be tested. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { selection: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  function toSet(selected) {
    if (selected instanceof Set) return selected;
    return new Set(selected || []);
  }

  // Picking is a set operation, never an append, so a double click cannot
  // select the same bookmark twice.
  function toggle(selected, id, on) {
    const next = new Set(toSet(selected));
    if (!id) return next;
    if (on) next.add(id); else next.delete(id);
    return next;
  }

  function isAll(ids, selected) {
    const set = toSet(selected);
    const list = ids || [];
    return list.length > 0 && list.every(function (id) { return set.has(id); });
  }

  function isSome(ids, selected) {
    const set = toSet(selected);
    return (ids || []).some(function (id) { return set.has(id); });
  }

  function label(n) {
    if (!n) return '';
    return n === 1 ? '1 bookmark selected' : n + ' bookmarks selected';
  }

  // What is left after an action, so the list can be repainted without a refetch.
  function without(items, ids) {
    const gone = toSet(ids);
    return (items || []).filter(function (item) { return !gone.has(item && item.id); });
  }

  // The line above the confirm button. Two names is enough to make sure the
  // person recognises what they are about to remove.
  function confirmLine(titles) {
    const list = (titles || []).filter(Boolean).map(function (t) { return '"' + String(t) + '"'; });
    if (!list.length) return 'This cannot be undone.';
    const named = list.slice(0, 2).join(', ');
    const rest = list.length - 2;
    const tail = rest > 0 ? ' and ' + rest + ' more' : '';
    return named + tail + '. This cannot be undone.';
  }

  return { toggle: toggle, isAll: isAll, isSome: isSome, label: label, without: without, confirmLine: confirmLine };
});
