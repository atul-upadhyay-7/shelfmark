/* Shelfmark background worker.
   - Auto-sorts new bookmarks into topic folders under "Auto-sorted".
   - Indexes saved page text locally for full-text search.
   - Sends a daily digest of bookmarks you saved and never opened.
   Plain script: runs as a service worker (Chromium) or event page (Firefox). */

importScripts(
  'lib/compat.js',
  'lib/autopopup.js',
  'lib/classify.js',
  'lib/tree.js',
  'lib/transfer.js',
  'lib/duplicates.js',
  'lib/extract.js',
  'lib/index-fetch.js',
  'lib/index-log.js',
  'lib/index-attempt.js',
  'lib/search.js',
  'lib/remind.js',
  'lib/store.js',
  'lib/forgotten.js'
);

const S = self.Shelfmark;
const api = S.api;
const p = S.p;

const PARENT_FOLDER = 'Auto-sorted';
const RETRY_TIMEOUT_MS = 45000;
const ALARM_NAME = 'shelfmark-digest';

const DEFAULT_SETTINGS = {
  autoOrganize: true,
  popupOnSave: true,
  remindersEnabled: true,
  staleDays: 14,
  reminderHour: 9,
  maxPerReminder: 5,
  rules: null // null = built-in defaults from lib/classify.js
};

async function getSettings() {
  const data = await p(api.storage.local.get, 'settings');
  return Object.assign({}, DEFAULT_SETTINGS, (data && data.settings) || {});
}

/* ---------- alarms ---------- */

function nextOccurrence(hour) {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  return d.getTime();
}

async function ensureAlarm() {
  const s = await getSettings();
  await p(api.alarms.clear, ALARM_NAME);
  if (!s.remindersEnabled) return;
  api.alarms.create(ALARM_NAME, { when: nextOccurrence(s.reminderHour), periodInMinutes: 1440 });
}

api.runtime.onInstalled.addListener(function () {
  ensureAlarm().catch(function () {});
});
api.runtime.onStartup.addListener(function () {
  ensureAlarm().catch(function () {});
});
// MV3 service workers can be killed and revived with no alarms; make sure on every wake.
ensureAlarm().catch(function () {});

/* ---------- folder organizing ---------- */

async function ensureFolderPath(parentId, titles) {
  let currentId = parentId;
  for (let i = 0; i < titles.length; i++) {
    const kids = await p(api.bookmarks.getChildren, currentId);
    const found = (kids || []).find(function (n) { return !n.url && n.title === titles[i]; });
    if (found) {
      currentId = found.id;
    } else {
      const made = await p(api.bookmarks.create, { parentId: currentId, title: titles[i] });
      currentId = made.id;
    }
  }
  return currentId;
}

// ctx ({settings, otherRootId}) is optional. Passing it lets a bulk run read the
// settings and the tree once instead of once per bookmark, which is the difference
// between a two-second sort and a run long enough for the worker to be killed.
async function organizeBookmark(id, url, title, ctx) {
  const s = (ctx && ctx.settings) || await getSettings();
  if (!s.autoOrganize) return { folder: null, moved: false };
  const folder = S.classify.classify(url, title, s.rules);
  if (!folder) return { folder: null, moved: false };

  let otherRootId = ctx && ctx.otherRootId;
  if (!otherRootId) {
    const treeRes = await p(api.bookmarks.getTree);
    const otherRoot = S.tree.findOtherRoot(treeRes);
    if (!otherRoot) return { folder: null, moved: false };
    otherRootId = otherRoot.id;
  }

  const folderId = await ensureFolderPath(otherRootId, [PARENT_FOLDER, folder]);
  const node = await p(api.bookmarks.get, id);
  if (!node || !node[0]) return { folder: folder, moved: false };
  if (node[0].parentId === folderId) return { folder: folder, moved: false };
  await p(api.bookmarks.move, id, { parentId: folderId });
  return { folder: folder, moved: true };
}

/* ---------- page-text index ---------- */

/* chrome.storage.local answers with a promise only on newer Chromes, so hand the
   index log a promise-shaped view of it rather than assuming. */
function indexStorage() {
  return {
    get: function (key) { return p(api.storage.local.get, key); },
    set: function (patch) { return p(api.storage.local.set, patch); }
  };
}

/* Every indexing route goes through here. A failure is written down with its
   reason, so a page that never gets indexed can be named instead of vanishing.
   opts.timeoutMs lets the retry use a longer deadline than the first attempt. */
function indexPage(url, fallbackTitle, opts) {
  return S.indexAttempt.attemptIndex({
    fetchPageText: S.indexFetch.fetchPageText,
    htmlToText: S.extract.htmlToText,
    pageTitle: S.extract.pageTitle,
    putPage: S.store.putPage,
    log: S.indexLog,
    storage: indexStorage(),
    now: Date.now
  }, url, fallbackTitle, opts || {});
}

/* ---------- new-bookmark pipeline (batched so imports don't hammer) ---------- */

const queue = [];
let draining = false;

function enqueue(job) {
  queue.push(job);
  if (!draining) {
    draining = true;
    setTimeout(drain, 400); // small debounce: bulk imports arrive in bursts
  }
}

async function drain() {
  while (queue.length) {
    const job = queue.shift();
    try {
      const meta = await S.forgotten.loadMeta();
      meta[job.id] = Object.assign({}, meta[job.id], { url: job.url, title: job.title, dateAdded: job.dateAdded || Date.now(), opened: false });
      await S.forgotten.saveMeta(meta);
      await organizeBookmark(job.id, job.url, job.title).catch(function () { return null; });
      await indexPage(job.url, job.title).catch(function () { return { ok: false, reason: 'network' }; });
    } catch (e) { /* one bad bookmark must not kill the queue */ }
  }
  draining = false;
  announceState();
}

/* Sorting and indexing change the numbers an open manager page shows, so tell
   it when a batch is done. Nobody listening is the normal case. */
function announceState() {
  try {
    const sent = api.runtime.sendMessage({ type: 'stateChanged' });
    if (sent && typeof sent.catch === 'function') sent.catch(function () {});
  } catch (e) { /* no manager page open */ }
}

/* ---------- popup on save ---------- */

const recentCreations = [];

// Open the toolbar popup if this browser allows it, otherwise a small window.
// Chrome only lets extensions call action.openPopup() on recent versions, so the
// window fallback is the path that actually runs on older builds.
async function openPopup() {
  try {
    if (api.action && typeof api.action.openPopup === 'function') {
      await p(api.action.openPopup);
      return 'action';
    }
  } catch (e) { /* not allowed here, try the next route */ }
  try {
    if (api.browserAction && typeof api.browserAction.openPopup === 'function') {
      await p(api.browserAction.openPopup);
      return 'browserAction';
    }
  } catch (e) { /* fall through */ }
  try {
    await p(api.windows.create, {
      url: api.runtime.getURL('popup.html'),
      type: 'popup',
      width: 400,
      height: 620
    });
    return 'window';
  } catch (e) {
    console.error('Shelfmark: failed to open popup', e);
    return null;
  }
}

// Remember what was just saved so the popup can say where it landed.
async function rememberSave(id, node) {
  let folder = null;
  let originalParent = null;
  try {
    const found = await p(api.bookmarks.get, id);
    const me = found && found[0];
    if (me && me.parentId) {
      const parentRes = await p(api.bookmarks.get, me.parentId);
      const parent = parentRes && parentRes[0];
      if (parent && parent.parentId) {
        const grandRes = await p(api.bookmarks.get, parent.parentId);
        const grand = grandRes && grandRes[0];
        if (grand && grand.title === PARENT_FOLDER) {
          folder = parent.title || null;
          originalParent = node.parentId || null;
        }
      }
    }
  } catch (e) { /* leave folder null; the popup just says it was saved */ }

  const rec = {
    id: id,
    url: node.url,
    title: node.title || node.url,
    folder: folder,
    parentId: originalParent,
    at: Date.now()
  };
  try { await p(api.storage.local.set, { lastSaved: rec }); } catch (e) {}
  return rec;
}

api.bookmarks.onCreated.addListener(function (id, node) {
  if (!node || !node.url) return;
  const now = Date.now();

  const decided = getSettings().then(function (settings) {
    return S.autopopup.shouldOpen({
      node: node,
      settings: settings,
      recent: recentCreations.slice(),
      now: now
    });
  }).catch(function () { return false; });

  recentCreations.push(now);
  while (recentCreations.length > 12) recentCreations.shift();

  enqueue({ id: id, url: node.url, title: node.title || node.url, dateAdded: node.dateAdded || Date.now() });

  decided.then(function (open) {
    if (!open) return;

    // Give the sorter a moment so the popup can name the folder it landed in.
    setTimeout(function () {
      rememberSave(id, node)
        .then(function () {
          return openPopup();
        })
        .catch(function (error) {
          console.error(
            'Shelfmark: failed to prepare popup after saving bookmark',
            error
          );
        });
    }, 700);
  }).catch(function () {});
});

let removalQueue = Promise.resolve();

function cleanRemovedBookmarks(records) {
  const work = removalQueue.then(async function () {
    const meta = await S.forgotten.loadMeta();
    const urls = new Set();
    records.forEach(function (record) {
      const previous = meta[record.id];
      const url = record.url || (previous && previous.url);
      if (url) urls.add(url);
      delete meta[record.id];
    });
    await S.forgotten.saveMeta(meta);
    if (!urls.size) return;
    const tree = await p(api.bookmarks.getTree);
    const kept = new Set(S.tree.allBookmarks(tree).map(function (b) { return b.url; }));
    for (const url of urls) {
      if (kept.has(url)) continue;
      await S.store.deletePage(url);
      await S.indexLog.clear(indexStorage(), url);
    }
    announceState();
  });
  removalQueue = work.catch(function () {});
  return work;
}

api.bookmarks.onRemoved.addListener(function (id, info) {
  const node = (info && info.node) || { id: id };
  const records = [node].concat(S.tree.allBookmarks(node.children || []));
  S.settle(cleanRemovedBookmarks(records), 'cleaning up removed bookmarks');
});

api.bookmarks.onChanged.addListener(function (id, changeInfo) {
  (async function () {
    try {
      const meta = await S.forgotten.loadMeta();
      const m = meta[id];
      if (m && changeInfo.url && changeInfo.url !== m.url) {
        await S.store.deletePage(m.url).catch(function () {});
        m.url = changeInfo.url;
        await S.forgotten.saveMeta(meta);
        S.settle(indexPage(changeInfo.url, changeInfo.title || m.title), 'indexing a changed bookmark');
      } else if (m) {
        if (changeInfo.title) m.title = changeInfo.title;
        await S.forgotten.saveMeta(meta);
      }
    } catch (e) {}
  }).catch(function (error) { console.error('Shelfmark: a background task failed', error); });
});

/* ---------- visits: a bookmark you opened is no longer forgotten ---------- */

if (api.history && api.history.onVisited) {
  api.history.onVisited.addListener(function (item) {
    (async function () {
      try {
        const meta = await S.forgotten.loadMeta();
        let changed = false;
        Object.keys(meta).forEach(function (id) {
          if (meta[id] && meta[id].url === item.url && !meta[id].opened) {
            meta[id].opened = true;
            changed = true;
          }
        });
        if (changed) await S.forgotten.saveMeta(meta);
      } catch (e) {}
    }).catch(function (error) { console.error('Shelfmark: a background task failed', error); });
  });
}

/* ---------- daily digest ---------- */

api.alarms.onAlarm.addListener(function (alarm) {
  if (!alarm || alarm.name !== ALARM_NAME) return;
  (async function () {
    try {
      const s = await getSettings();
      if (!s.remindersEnabled) return;
      const forgotten = await S.forgotten.listForgotten(s.staleDays, s.maxPerReminder);
      if (!forgotten.length) return;
      const lines = forgotten.slice(0, 3).map(function (b) { return '• ' + (b.title || b.url); });
      await p(api.notifications.create, 'shelfmark-digest', {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'Shelfmark: ' + forgotten.length + ' saved page' + (forgotten.length === 1 ? '' : 's') + ' you never opened',
        message: lines.join('\n'),
        contextMessage: 'Click to review them'
      });
    } catch (e) {}
  }).catch(function (error) { console.error('Shelfmark: a background task failed', error); });
});

api.notifications.onClicked.addListener(function (id) {
  if (id !== 'shelfmark-digest') return;
  api.tabs.create({ url: api.runtime.getURL('manager.html') + '#forgotten' });
  api.notifications.clear(id, function () {});
});

/* ---------- messages from popup / manager / options ---------- */

api.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || !msg.type) return false;

  if (msg.type === 'getState') {
    (async function () {
      const s = await getSettings();
      const indexed = await S.store.countPages().catch(function () { return 0; });
      const treeRes = await p(api.bookmarks.getTree);
      const total = S.tree.allBookmarks(treeRes).length;
      const failures = await S.indexLog.list(indexStorage()).catch(function () { return []; });
      const summary = S.indexLog.summarise(failures);
      sendResponse({
        settings: s,
        indexed: indexed,
        totalBookmarks: total,
        indexFailures: failures,
        indexFailureSummary: summary
      });
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'folders') {
    (async function () {
      try {
        const treeRes = await p(api.bookmarks.getTree);
        const other = S.tree.findOtherRoot(treeRes);
        const parent = other && S.tree.findChildFolder(other, PARENT_FOLDER);
        const folders = ((parent && parent.children) || [])
          .filter(function (n) { return !n.url; })
          .map(function (n) {
            const kids = n.children || [];
            return { title: n.title || '', count: kids.filter(function (c) { return c.url; }).length };
          })
          .sort(function (a, b) { return b.count - a.count || a.title.localeCompare(b.title); });
        sendResponse({ folders: folders });
      } catch (e) { sendResponse({ folders: [], error: String(e) }); }
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  // Moving a hand-picked set into a folder the person chose, not the one the
  // classifier would pick, so this does not go through organizeBookmark.
  if (msg.type === 'moveBookmarks') {
    (async function () {
      const ids = Array.isArray(msg.ids) ? msg.ids : [];
      const folder = String(msg.folder || '');
      if (!ids.length || !folder) { sendResponse({ moved: 0 }); return; }
      let moved = 0;
      try {
        const treeRes = await p(api.bookmarks.getTree);
        const other = S.tree.findOtherRoot(treeRes);
        if (!other) { sendResponse({ moved: 0, error: 'no Other bookmarks folder' }); return; }
        const targetId = await ensureFolderPath(other.id, [PARENT_FOLDER, folder]);
        for (let i = 0; i < ids.length; i++) {
          try {
            await p(api.bookmarks.move, ids[i], { parentId: targetId });
            moved += 1;
          } catch (e) { /* one gone bookmark must not stop the rest */ }
        }
        sendResponse({ moved: moved, folder: folder });
      } catch (e) { sendResponse({ moved: moved, error: String(e) }); }
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'removeBookmarks') {
    (async function () {
      const requested = Array.isArray(msg.ids) ? msg.ids : [];
      const ids = [...new Set(requested.filter(function (id) { return typeof id === 'string' && id; }))];
      const removed = [];
      for (const id of ids) {
        try {
          const found = await p(api.bookmarks.get, id);
          const node = found && found[0];
          if (!node || !node.url) continue;
          await p(api.bookmarks.remove, id);
          removed.push({ id: id, url: node.url });
        } catch (e) { /* Leave the bookmark and its local data intact. */ }
      }
      let cleanupFailed = false;
      if (removed.length) {
        try { await cleanRemovedBookmarks(removed); }
        catch (e) { cleanupFailed = true; }
      }
      sendResponse({ removedIds: removed.map(function (node) { return node.id; }), cleanupFailed: cleanupFailed });
    })().catch(function () { sendResponse({ removedIds: [] }); });
    return true;
  }

  // Importing goes through the same creation path as a save, so what comes in
  // gets sorted and indexed like anything else.
  if (msg.type === 'importBookmarks') {
    (async function () {
      const items = Array.isArray(msg.items) ? msg.items : [];
      let added = 0;
      let skipped = 0;
      let failed = 0;
      try {
        const treeRes = await p(api.bookmarks.getTree);
        const seen = new Set();
        S.tree.allBookmarks(treeRes).forEach(function (b) {
          const key = S.transfer.urlKey(b && b.url);
          if (key) seen.add(key);
        });
        const other = S.tree.findOtherRoot(treeRes);
        for (let i = 0; i < items.length; i++) {
          const url = S.transfer.urlKey(items[i] && items[i].url);
          const title = String((items[i] && items[i].title) || url);
          if (!url) { failed += 1; continue; }
          if (seen.has(url)) { skipped += 1; continue; }
          try {
            await p(api.bookmarks.create, { title: title, url: url, parentId: other ? other.id : undefined });
            seen.add(url);
            added += 1;
          } catch (e) { failed += 1; }
        }
        sendResponse({ added: added, skipped: skipped, failed: failed });
      } catch (e) { sendResponse({ added: added, skipped: skipped, failed: failed, error: String(e) }); }
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'undoSort') {
    (async function () {
      try {
        await p(api.bookmarks.move, msg.id, { parentId: msg.parentId });
        const data = await p(api.storage.local.get, 'lastSaved');
        const rec = (data && data.lastSaved) || null;
        if (rec && rec.id === msg.id) {
          rec.folder = null;
          rec.parentId = null;
          await p(api.storage.local.set, { lastSaved: rec });
        }
        sendResponse({ moved: true });
      } catch (e) {
        sendResponse({ error: String(e) });
      }
    }).catch(function (error) { console.error('Shelfmark: a background task failed', error); });
    return true;
  }

  if (msg.type === 'organizeBySite') {
    (async function () {
      const settings = await getSettings();
      const treeRes = await p(api.bookmarks.getTree);
      const otherRoot = S.tree.findOtherRoot(treeRes);
      if (!otherRoot) { sendResponse({ error: 'no other-bookmarks root' }); return; }
      const all = S.tree.allBookmarks(treeRes);
      const rest = all.filter(function (b) { return !S.classify.classify(b.url, b.title, settings.rules); });

      const groups = {};
      rest.forEach(function (b) {
        let key = 'Misc';
        try { key = new URL(b.url).hostname.replace(/^www\./i, '').toLowerCase() || 'Misc'; } catch (e) {}
        (groups[key] = groups[key] || []).push(b);
      });

      let moved = 0, failed = 0;
      const sites = Object.keys(groups).sort(function (a, b) { return a.localeCompare(b); });
      for (let i = 0; i < sites.length; i++) {
        const items = groups[sites[i]];
        const folder = items.length >= 2 ? sites[i] : 'Misc';
        let folderId;
        try { folderId = await ensureFolderPath(otherRoot.id, [PARENT_FOLDER, folder]); }
        catch (e) { failed += items.length; continue; }
        for (let j = 0; j < items.length; j++) {
          try { await p(api.bookmarks.move, items[j].id, { parentId: folderId }); moved++; }
          catch (e) { failed++; }
        }
        if (i % 10 === 9) await new Promise(function (r) { setTimeout(r, 0); });
      }
      sendResponse({ total: all.length, considered: rest.length, moved: moved, failed: failed, sites: sites.length });
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'reindex') {
    (async function () {
      const treeRes = await p(api.bookmarks.getTree);
      const all = S.tree.allBookmarks(treeRes);
      let done = 0, ok = 0, failed = 0;
      for (let i = 0; i < all.length; i++) {
        const b = all[i];
        const have = await S.store.getPage(b.url).catch(function () { return null; });
        if (!have) {
          const result = await indexPage(b.url, b.title);
          if (result && result.ok) ok++; else failed++;
        }
        done++;
        if (msg.slow) await new Promise(function (r) { setTimeout(r, 250); });
      }

      // A retry exists to fix what already failed, so give the recorded failures
      // a deadline that can actually succeed rather than the one that failed.
      const live = {};
      all.forEach(function (b) { live[b.url] = true; });
      const before = await S.indexLog.list(indexStorage()).catch(function () { return []; });
      let retried = 0, fixed = 0, dropped = 0;
      for (let i = 0; i < before.length; i++) {
        const entry = before[i];
        if (!live[entry.url]) {
          // The bookmark is gone. Retrying it would write page text back for a
          // page nobody has saved any more, so drop the record instead.
          await S.indexLog.clear(indexStorage(), entry.url).catch(function () {});
          dropped++;
          continue;
        }
        retried++;
        const again = await indexPage(entry.url, entry.title, { timeoutMs: RETRY_TIMEOUT_MS });
        if (again && again.ok) fixed++;
        if (msg.slow) await new Promise(function (r) { setTimeout(r, 250); });
      }

      const after = await S.indexLog.list(indexStorage()).catch(function () { return []; });
      const summary = S.indexLog.summarise(after);
      sendResponse({
        done: done,
        indexed: ok + fixed,
        failed: failed,
        retried: retried,
        fixed: fixed,
        dropped: dropped,
        indexFailures: after,
        indexFailureSummary: summary
      });
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'clearIndex') {
    S.store.clearPages()
      .then(function () { sendResponse({ ok: true }); })
      .catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'forgotten') {
    getSettings()
      .then(function (s) { return S.forgotten.listForgotten(s.staleDays, 1000); })
      .then(function (list) {
        sendResponse({ forgotten: list.map(function (b) { return { id: b.id, url: b.url, title: b.title, dateAdded: b.dateAdded }; }) });
      })
      .catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'duplicates') {
    (async function () {
      const treeRes = await p(api.bookmarks.getTree);
      const all = S.tree.allBookmarks(treeRes);
      const found = S.duplicates.groups(all.map(function (b) {
        return { id: b.id, url: b.url, title: b.title, dateAdded: b.dateAdded };
      }));
      sendResponse({
        bookmarks: all.length,
        groups: found.map(function (g) {
          return {
            key: g.key,
            title: g.title,
            items: g.items.map(function (b) {
              return { id: b.id, url: b.url, title: b.title, dateAdded: b.dateAdded };
            })
          };
        })
      });
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'organizeExisting') {
    (async function () {
      const settings = await getSettings();
      const treeRes = await p(api.bookmarks.getTree);
      const otherRoot = S.tree.findOtherRoot(treeRes);
      const all = S.tree.allBookmarks(treeRes);
      const ctx = { settings: settings, otherRootId: otherRoot && otherRoot.id };

      let moved = 0, already = 0, unmatched = 0, failed = 0;
      const folders = {};
      for (let i = 0; i < all.length; i++) {
        const b = all[i];
        if (!S.classify.classify(b.url, b.title, settings.rules)) { unmatched++; continue; }
        const res = await organizeBookmark(b.id, b.url, b.title, ctx).catch(function () { return null; });
        if (!res || !res.folder) { failed++; continue; }
        if (res.moved) { moved++; folders[res.folder] = (folders[res.folder] || 0) + 1; }
        else already++;
        // Keep the worker awake and let the UI breathe on a large library.
        if (i % 25 === 24) await new Promise(function (r) { setTimeout(r, 0); });
      }
      sendResponse({
        total: all.length,
        moved: moved,
        already: already,
        unmatched: unmatched,
        failed: failed,
        folders: folders
      });
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  return false;
});
