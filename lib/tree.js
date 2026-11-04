/* Shelfmark tree: pure helpers over the bookmark tree shape. Testable in Node. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { tree: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function walk(nodes, fn) {
    (nodes || []).forEach(function (n) {
      fn(n);
      if (n.children) walk(n.children, fn);
    });
  }

  function allBookmarks(tree) {
    const out = [];
    walk(tree, function (n) { if (n.url) out.push(n); });
    return out;
  }

  // Find the "Other bookmarks" root across browsers.
  // Chrome's 2025 sync change splits synced/local subtrees and adds folderType:
  // prefer the synced 'other' folder, then Firefox's 'unfiled_____' id,
  // then a title match, then the last root child. Never match by id '2'.
  function findOtherRoot(tree) {
    const root = Array.isArray(tree) ? tree[0] : tree;
    if (!root || !root.children) return null;
    const kids = root.children;
    let byType = null, byId = null, byTitle = null;
    kids.forEach(function (n) {
      if (!byType && n.folderType === 'other') byType = n;
      if (!byId && (n.id === 'unfiled_____' || n.id === 'other')) byId = n;
      if (!byTitle && /other bookmarks/i.test(n.title || '')) byTitle = n;
    });
    return byType || byId || byTitle || kids[kids.length - 1] || root;
  }

  function findChildFolder(node, title) {
    if (!node || !node.children) return null;
    for (let i = 0; i < node.children.length; i++) {
      const c = node.children[i];
      if (!c.url && (c.title || '') === title) return c;
    }
    return null;
  }

  return { walk: walk, allBookmarks: allBookmarks, findOtherRoot: findOtherRoot, findChildFolder: findChildFolder };
});
