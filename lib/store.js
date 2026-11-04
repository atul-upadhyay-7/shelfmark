/* Shelfmark store: IndexedDB wrapper for the page-text index. Browser only. */
(function (root, factory) {
  const out = factory(root);
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { store: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const DB_NAME = 'shelfmark';
  const STORE = 'pages';
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      const req = root.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const os = db.createObjectStore(STORE, { keyPath: 'url' });
          os.createIndex('addedAt', 'addedAt', { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }

  function tx(db, mode, fn) {
    return new Promise(function (resolve, reject) {
      const t = db.transaction(STORE, mode);
      const os = t.objectStore(STORE);
      const out = fn(os);
      t.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : undefined); };
      t.onerror = function () { reject(t.error); };
      t.onabort = function () { reject(t.error || new Error('aborted')); };
    });
  }

  function reqP(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  async function putPage(doc) {
    const db = await open();
    const t = db.transaction(STORE, 'readwrite');
    t.objectStore(STORE).put(doc);
    return new Promise(function (res, rej) { t.oncomplete = res; t.onerror = function () { rej(t.error); }; });
  }

  async function getPage(url) {
    const db = await open();
    return reqP(db.transaction(STORE, 'readonly').objectStore(STORE).get(url));
  }

  async function getAllPages() {
    const db = await open();
    return reqP(db.transaction(STORE, 'readonly').objectStore(STORE).getAll());
  }

  async function deletePage(url) {
    const db = await open();
    const t = db.transaction(STORE, 'readwrite');
    t.objectStore(STORE).delete(url);
    return new Promise(function (res, rej) { t.oncomplete = res; t.onerror = function () { rej(t.error); }; });
  }

  async function clearPages() {
    const db = await open();
    const t = db.transaction(STORE, 'readwrite');
    t.objectStore(STORE).clear();
    return new Promise(function (res, rej) { t.oncomplete = res; t.onerror = function () { rej(t.error); }; });
  }

  async function countPages() {
    const db = await open();
    return reqP(db.transaction(STORE, 'readonly').objectStore(STORE).count());
  }

  return { putPage: putPage, getPage: getPage, getAllPages: getAllPages, deletePage: deletePage, clearPages: clearPages, countPages: countPages };
});
