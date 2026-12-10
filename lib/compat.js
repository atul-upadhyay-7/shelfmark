/* Shelfmark compat: one API handle for Chrome/Edge/Brave (chrome.*) and Firefox (browser.*).
   Callback style works in both; when a promise comes back (Firefox) we use it. */
(function (root, factory) {
  const out = factory(root);
  root.Shelfmark = Object.assign(root.Shelfmark || {}, out);
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const api = (typeof root.browser !== 'undefined' && root.browser && root.browser.runtime)
    ? root.browser
    : (typeof root.chrome !== 'undefined' && root.chrome && root.chrome.runtime)
      ? root.chrome
      : null;

  const hasApi = !!(api && api.bookmarks && api.bookmarks.getTree && api.storage);

  // Chrome's storage.* methods are StorageArea instances and throw
  // "Illegal invocation" unless called on their owner object. Map each
  // function to the object it belongs to so p() can supply the right `this`.
  const RECV = new Map();
  ['storage', 'bookmarks', 'alarms', 'notifications', 'tabs', 'history'].forEach(function (ns) {
    if (!api || !api[ns]) return;
    [api[ns], api[ns].local, api[ns].session, api[ns].sync].forEach(function (obj) {
      if (!obj) return;
      Object.keys(obj).forEach(function (k) {
        var v;
        try { v = obj[k]; } catch (e) { return; }
        if (typeof v === 'function') RECV.set(v, obj);
      });
    });
  });

  // Call an extension API with a callback; also accept a returned promise (Firefox).
  function p(fn) {
    const args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (resolve, reject) {
      let settled = false;
      let ret;
      try {
        ret = fn.apply(RECV.get(fn) || null, args.concat(function (result) {
          if (settled) return;
          const err = api && api.runtime && api.runtime.lastError;
          settled = true;
          if (err) reject(new Error(err.message)); else resolve(result);
        }));
      } catch (e) {
        if (!settled) { settled = true; reject(e); }
        return;
      }
      if (ret && typeof ret.then === 'function') {
        ret.then(function (r) { if (!settled) { settled = true; resolve(r); } },
                 function (e) { if (!settled) { settled = true; reject(e); } });
      }
    });
  }

  const isFirefox = typeof root.browser !== 'undefined' && !!root.browser;

  return { api: api, hasApi: hasApi, p: p, isFirefox: isFirefox };
});
