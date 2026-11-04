/* Shelfmark background worker.
   - Auto-sorts new bookmarks into topic folders under "Auto-sorted".
   - Indexes saved page text locally for full-text search.
   - Sends a daily digest of bookmarks you saved and never opened.
   Plain script: runs as a service worker (Chromium) or event page (Firefox). */

importScripts(
  'lib/compat.js',
  'lib/classify.js',
  'lib/tree.js',
  'lib/extract.js',
  'lib/search.js',
  'lib/remind.js',
  'lib/store.js',
  'lib/forgotten.js'
);

const S = self.Shelfmark;
const api = S.api;
const p = S.p;

const PARENT_FOLDER = 'Auto-sorted';
const ALARM_NAME = 'shelfmark-digest';

const DEFAULT_SETTINGS = {
  autoOrganize: true,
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

async function organizeBookmark(id, url, title) {
  const s = await getSettings();
  if (!s.autoOrganize) return null;
  const folder = S.classify.classify(url, title, s.rules);
  if (!folder) return null;
  const treeRes = await p(api.bookmarks.getTree);
  const otherRoot = S.tree.findOtherRoot(treeRes);
  if (!otherRoot) return null;
  const folderId = await ensureFolderPath(otherRoot.id, [PARENT_FOLDER, folder]);
  const node = await p(api.bookmarks.get, id);
  if (!node || !node[0] || node[0].parentId === folderId) return folder;
  await p(api.bookmarks.move, id, { parentId: folderId });
  return folder;
}

/* ---------- page-text index ---------- */

async function indexPage(url, fallbackTitle) {
  if (!/^https?:/.test(url)) return false;
  try {
    const res = await fetch(url, { credentials: 'omit', redirect: 'follow' });
    if (!res.ok) return false;
    const html = await res.text();
    const text = S.extract.htmlToText(html);
    if (!text) return false;
    await S.store.putPage({
      url: url,
      title: S.extract.pageTitle(html) || fallbackTitle || url,
      text: text,
      addedAt: Date.now()
    });
    return true;
  } catch (e) {
    return false; // offline, login-walled or blocked pages just stay unindexed
  }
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
      await indexPage(job.url, job.title);
    } catch (e) { /* one bad bookmark must not kill the queue */ }
  }
  draining = false;
}

api.bookmarks.onCreated.addListener(function (id, node) {
  if (!node || !node.url) return;
  enqueue({ id: id, url: node.url, title: node.title || node.url, dateAdded: node.dateAdded || Date.now() });
});

api.bookmarks.onRemoved.addListener(function (id, info) {
  (async function () {
    try {
      const meta = await S.forgotten.loadMeta();
      const m = meta[id];
      if (m && m.url) await S.store.deletePage(m.url).catch(function () {});
      delete meta[id];
      await S.forgotten.saveMeta(meta);
    } catch (e) {}
  })();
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
        indexPage(changeInfo.url, changeInfo.title || m.title);
      } else if (m) {
        if (changeInfo.title) m.title = changeInfo.title;
        await S.forgotten.saveMeta(meta);
      }
    } catch (e) {}
  })();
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
    })();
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
  })();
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
      sendResponse({ settings: s, indexed: indexed, totalBookmarks: total });
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  if (msg.type === 'reindex') {
    (async function () {
      const treeRes = await p(api.bookmarks.getTree);
      const all = S.tree.allBookmarks(treeRes);
      let done = 0, ok = 0;
      for (let i = 0; i < all.length; i++) {
        const b = all[i];
        const have = await S.store.getPage(b.url).catch(function () { return null; });
        if (!have) {
          const good = await indexPage(b.url, b.title);
          if (good) ok++;
        }
        done++;
        if (msg.slow) await new Promise(function (r) { setTimeout(r, 250); });
      }
      sendResponse({ done: done, indexed: ok });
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

  if (msg.type === 'organizeExisting') {
    (async function () {
      const treeRes = await p(api.bookmarks.getTree);
      const all = S.tree.allBookmarks(treeRes);
      let moved = 0;
      for (let i = 0; i < all.length; i++) {
        const folder = await organizeBookmark(all[i].id, all[i].url, all[i].title).catch(function () { return null; });
        if (folder) moved++;
      }
      sendResponse({ moved: moved, total: all.length });
    })().catch(function (e) { sendResponse({ error: String(e) }); });
    return true;
  }

  return false;
});
