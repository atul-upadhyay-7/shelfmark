(function () {
  const S = window.Shelfmark;
  const hasApi = S.hasApi;
  const $ = function (id) { return document.getElementById(id); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function highlight(text, query) {
    let html = esc(text);
    S.search.terms(query).forEach(function (t) {
      if (!t) return;
      const re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
      html = html.replace(re, '<mark>$1</mark>');
    });
    return html;
  }

  function openUrl(url) {
    if (hasApi) { S.api.tabs.create({ url: url }); }
    else { window.open(url, '_blank'); }
  }

  /* ---- view routing ---- */
  function parseHash() {
    const h = window.location.hash.replace(/^#/, '') || 'forgotten';
    const parts = h.split('?');
    const params = new URLSearchParams(parts[1] || '');
    return { view: parts[0] || 'forgotten', params: params };
  }

  function show(view) {
    ['forgotten', 'search', 'topics'].forEach(function (v) {
      $('view-' + v).hidden = v !== view;
    });
    document.querySelectorAll('.navlink, .mobilebar a').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-view') === view);
    });
  }

  window.addEventListener('hashchange', route);

  async function route() {
    const r = parseHash();
    show(r.view);
    if (r.view === 'forgotten') loadForgotten();
    if (r.view === 'topics') loadTopics();
    if (r.view === 'search') {
      const q = r.params.get('q') || '';
      $('bigSearch').value = q;
      if (q) runSearch(q);
    }
  }

  /* ---- forgotten ---- */
  async function loadForgotten() {
    const list = $('forgottenList');
    list.innerHTML = '<li class="empty">Checking your bookmarks&hellip;</li>';
    let items = [];
    if (hasApi) {
      try {
        const settings = (await S.p(S.api.storage.local.get, 'settings')).settings || {};
        items = await S.forgotten.listForgotten(settings.staleDays == null ? 14 : settings.staleDays, 200);
      } catch (e) { items = []; }
    } else {
      items = window.ShelfmarkDemo.bookmarks;
    }
    list.innerHTML = '';
    if (!items.length) {
      list.innerHTML = '<li class="empty">Nothing forgotten. Every saved page has been opened. Nice.</li>';
      return;
    }
    items.forEach(function (b) {
      const li = document.createElement('li');
      li.className = 'card';
      li.innerHTML =
        '<div class="t"><a href="' + esc(b.url) + '">' + esc(b.title || b.url) + '</a></div>' +
        '<div class="u">' + esc(b.url) + '</div>' +
        '<div class="meta"><span class="chip">' + esc(S.remind.ageLabel(b.dateAdded)) + '</span>' +
        '<button data-act="open">Open</button><button data-act="done">Done</button><button data-act="del" class="danger">Remove</button></div>';
      li.querySelector('a').addEventListener('click', function (e) { e.preventDefault(); markDone(b); openUrl(b.url); });
      li.querySelector('[data-act="open"]').addEventListener('click', function () { markDone(b); openUrl(b.url); });
      li.querySelector('[data-act="done"]').addEventListener('click', function () { markDone(b); li.remove(); });
      li.querySelector('[data-act="del"]').addEventListener('click', async function () {
        if (hasApi) { try { await S.p(S.api.bookmarks.remove, b.id); } catch (e) {} }
        li.remove();
      });
      list.appendChild(li);
    });
  }

  function markDone(b) {
    if (hasApi) S.forgotten.markOpened(b.id).catch(function () {});
  }

  /* ---- search ---- */
  async function runSearch(query) {
    const out = $('searchResults');
    out.innerHTML = '<li class="empty">Searching&hellip;</li>';
    let docs = [];
    if (hasApi) {
      try { docs = await S.store.getAllPages(); } catch (e) { docs = []; }
    } else {
      docs = window.ShelfmarkDemo.pages;
    }
    const hits = S.search.searchDocs(docs, query, 50);
    out.innerHTML = '';
    if (!hits.length) {
      out.innerHTML = '<li class="empty">No saved page mentions that yet. New bookmarks get indexed as you save them.</li>';
      return;
    }
    hits.forEach(function (h) {
      const li = document.createElement('li');
      li.className = 'card';
      li.innerHTML =
        '<div class="t"><a href="' + esc(h.url) + '">' + highlight(h.title || h.url, query) + '</a></div>' +
        '<div class="u">' + esc(h.url) + '</div>' +
        '<div class="snip">' + highlight(h.snippet, query) + '</div>' +
        '<div class="meta">' + (h.textMatched ? '<span class="chip">matched page text</span>' : '<span class="chip">matched title</span>') + '</div>';
      li.querySelector('a').addEventListener('click', function (e) { e.preventDefault(); openUrl(h.url); });
      out.appendChild(li);
    });
  }

  let deb = null;
  $('bigSearch').addEventListener('input', function () {
    clearTimeout(deb);
    const q = $('bigSearch').value.trim();
    if (!q) { $('searchResults').innerHTML = ''; return; }
    deb = setTimeout(function () { runSearch(q); }, 250);
  });

  async function loadIndexNote() {
    let indexed = 0, total = 0;
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'getState' });
        indexed = res.indexed; total = res.totalBookmarks;
      } catch (e) {}
    } else {
      indexed = 3; total = 5;
    }
    $('indexNote').textContent = indexed + ' of ' + total + ' bookmarks indexed.';
    $('sideStats').textContent = indexed + ' pages indexed';
  }

  /* ---- topics ---- */
  async function loadTopics() {
    const box = $('topicList');
    box.innerHTML = '<div class="empty">Reading your bookmark tree&hellip;</div>';
    let topics = [];
    if (hasApi) {
      try {
        const treeRes = await S.p(S.api.bookmarks.getTree);
        const other = S.tree.findOtherRoot(treeRes);
        const parent = S.tree.findChildFolder(other, 'Auto-sorted');
        if (parent && parent.children) {
          topics = parent.children.filter(function (f) { return !f.url; }).map(function (f) {
            return { folder: f.title, items: S.tree.allBookmarks([f]).map(function (b) { return { title: b.title, url: b.url }; }) };
          });
        }
      } catch (e) { topics = []; }
    } else {
      topics = window.ShelfmarkDemo.topics.map(function (t) {
        return { folder: t.folder, items: t.items.map(function (i) { return { title: i, url: '' }; }) };
      });
    }
    box.innerHTML = '';
    if (!topics.length) {
      box.innerHTML = '<div class="empty">No sorted topics yet. Save a bookmark and it lands here automatically.</div>';
      return;
    }
    topics.forEach(function (t) {
      const div = document.createElement('div');
      div.className = 'topic';
      div.innerHTML = '<h3>' + esc(t.folder) + ' <span class="chip">' + t.items.length + '</span></h3>';
      const ul = document.createElement('ul');
      t.items.slice(0, 12).forEach(function (i) {
        const li = document.createElement('li');
        if (i.url) {
          const a = document.createElement('a');
          a.href = i.url; a.textContent = i.title || i.url;
          a.addEventListener('click', function (e) { e.preventDefault(); openUrl(i.url); });
          li.appendChild(a);
        } else {
          li.textContent = i.title;
        }
        ul.appendChild(li);
      });
      if (t.items.length > 12) {
        const more = document.createElement('li');
        more.className = 'muted';
        more.textContent = 'and ' + (t.items.length - 12) + ' more';
        ul.appendChild(more);
      }
      div.appendChild(ul);
      box.appendChild(div);
    });
  }

  $('organizeNow').addEventListener('click', async function () {
    if (!hasApi) { $('organizeStatus').textContent = 'Needs the extension loaded in a browser.'; return; }
    if (!window.confirm('Sort all existing bookmarks into topic folders? Bookmarks stay yours; they just move into an "Auto-sorted" folder you can undo.')) return;
    $('organizeStatus').textContent = 'Sorting…';
    try {
      const res = await S.p(S.api.runtime.sendMessage, { type: 'organizeExisting' });
      $('organizeStatus').textContent = 'Moved ' + res.moved + ' of ' + res.total + ' bookmarks.';
      loadTopics();
    } catch (e) {
      $('organizeStatus').textContent = 'Sorting failed: ' + e.message;
    }
  });

  if (hasApi) {
    $('settingsLink').addEventListener('click', function (e) {
      e.preventDefault();
      S.api.runtime.openOptionsPage();
    });
  }

  loadIndexNote();
  route();
})();
