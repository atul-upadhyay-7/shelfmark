(function () {
  const S = window.Shelfmark;
  const hasApi = S.hasApi;

  const $ = function (id) { return document.getElementById(id); };
  const q = $('q'), results = $('results'), hint = $('searchHint');
  const forgottenList = $('forgotten'), stats = $('stats');

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); }
    catch (e) { return String(url || '').replace(/^https?:\/\//, '').split('/')[0]; }
  }
  function tint(host) {
    let h = 0;
    for (let i = 0; i < host.length; i++) h = (h * 31 + host.charCodeAt(i)) % 100003;
    return 't' + (h % 5);
  }
  function initial(title, host) {
    const src = (title || host || '?').trim();
    const m = src.match(/[A-Za-z0-9]/);
    return (m ? m[0] : '?').toUpperCase();
  }

  function openUrl(url) {
    if (hasApi) { S.api.tabs.create({ url: url }); }
    else { window.open(url, '_blank'); }
  }

  /* ---- just saved ---- */
  let lastSaved = null;

  function paintJustSaved(rec) {
    if (!rec || !rec.url) { $('justSaved').hidden = true; return; }
    const age = Date.now() - (rec.at || 0);
    if (age > 10 * 60 * 1000) { $('justSaved').hidden = true; return; }

    const host = hostOf(rec.url);
    const tile = $('jsTile');
    tile.className = 'tile ' + tint(host);
    tile.textContent = initial(rec.title, host);
    tile.setAttribute('aria-hidden', 'true');
    $('jsTitle').textContent = rec.title || rec.url;
    const folder = $('jsFolder');
    folder.textContent = '';
    if (rec.folder) {
      folder.appendChild(document.createTextNode('Filed into Auto-sorted / '));
      const b = document.createElement('span');
      b.className = 'mono';
      b.textContent = rec.folder;
      folder.appendChild(b);
    } else {
      folder.textContent = 'Left where you saved it';
    }
    $('jsLabel').textContent = rec.folder ? 'Filed on save' : 'Saved';
    $('jsUndo').hidden = !(rec.folder && rec.parentId);
    $('justSaved').hidden = false;
  }

  async function loadJustSaved() {
    if (!hasApi) { paintJustSaved(window.ShelfmarkDemo.lastSaved); return; }
    try {
      const data = await S.p(S.api.storage.local.get, 'lastSaved');
      lastSaved = (data && data.lastSaved) || null;
    } catch (e) { lastSaved = null; }
    paintJustSaved(lastSaved);
  }

  $('jsOpen').addEventListener('click', function () {
    const rec = lastSaved || window.ShelfmarkDemo.lastSaved;
    if (rec && rec.url) openUrl(rec.url);
  });

  $('jsUndo').addEventListener('click', async function () {
    const rec = lastSaved;
    if (!rec || !rec.id || !rec.parentId) return;
    if (!hasApi) { $('jsUndo').hidden = true; return; }
    try {
      await S.p(S.api.runtime.sendMessage, { type: 'undoSort', id: rec.id, parentId: rec.parentId });
      $('jsFolder').textContent = 'Back in its original folder';
      $('jsLabel').textContent = 'Sort undone';
      $('jsUndo').hidden = true;
    } catch (e) { /* the bookmark may already be gone; leave the button */ }
  });

  $('jsRules').addEventListener('click', function () {
    if (hasApi) { S.api.runtime.openOptionsPage(); }
    else { window.open('options.html', '_blank'); }
  });

  /* ---- search ---- */
  function syncClear() { $('qClear').hidden = !q.value; }

  function renderResults(items) {
    results.innerHTML = '';
    if (!items.length) { results.hidden = true; hint.hidden = q.value.trim() === ''; return; }
    items.slice(0, 8).forEach(function (b) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      const t = document.createElement('span'); t.className = 't'; t.textContent = b.title || b.url;
      const u = document.createElement('span'); u.className = 'u'; u.textContent = hostOf(b.url);
      btn.appendChild(t); btn.appendChild(u);
      btn.addEventListener('click', function () { openUrl(b.url); });
      li.appendChild(btn);
      results.appendChild(li);
    });
    results.hidden = false;
    hint.hidden = false;
  }

  let debounce = null;
  q.addEventListener('input', function () {
    syncClear();
    clearTimeout(debounce);
    const query = q.value.trim();
    if (!query) { renderResults([]); hint.hidden = true; return; }
    debounce = setTimeout(async function () {
      if (hasApi) {
        try {
          const found = await S.p(S.api.bookmarks.search, query);
          renderResults(found.filter(function (b) { return b.url; }));
        } catch (e) { renderResults([]); }
      } else {
        const demo = window.ShelfmarkDemo.bookmarks.filter(function (b) {
          return (b.title + ' ' + b.url).toLowerCase().indexOf(query.toLowerCase()) !== -1;
        });
        renderResults(demo);
      }
    }, 90);
  });

  $('qClear').addEventListener('click', function () {
    q.value = '';
    syncClear();
    renderResults([]);
    hint.hidden = true;
    q.focus();
  });

  q.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && !results.hidden) {
      const first = results.querySelector('button');
      if (first) { e.preventDefault(); first.focus(); }
      return;
    }
    if (e.key === 'Enter' && q.value.trim()) {
      openManager('search', q.value.trim());
    }
  });

  results.addEventListener('keydown', function (e) {
    const buttons = Array.prototype.slice.call(results.querySelectorAll('button'));
    const i = buttons.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && i > -1 && i < buttons.length - 1) { e.preventDefault(); buttons[i + 1].focus(); }
    if (e.key === 'ArrowUp' && i > -1) {
      e.preventDefault();
      if (i === 0) q.focus();
      else buttons[i - 1].focus();
    }
  });

  function openManager(view, query) {
    const base = hasApi ? S.api.runtime.getURL('manager.html') : 'manager.html';
    let url = base + '#' + view;
    if (query) url += '?q=' + encodeURIComponent(query);
    openUrl(url);
  }

  /* ---- forgotten bookmarks ---- */
  async function loadForgotten() {
    let items = [];
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'forgotten' });
        items = (res && res.forgotten) || [];
      } catch (e) { items = []; }
    } else {
      items = window.ShelfmarkDemo.bookmarks.slice(0, 4);
    }
    forgottenList.innerHTML = '';
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'none';
      li.textContent = 'Nothing forgotten. Every saved page has been opened.';
      forgottenList.appendChild(li);
      return;
    }
    items.slice(0, 4).forEach(function (b) {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', 'Open ' + (b.title || b.url));
      const t = document.createElement('span'); t.className = 't'; t.textContent = b.title || b.url;
      const age = document.createElement('span'); age.className = 'age';
      age.textContent = S.remind.ageLabel(b.dateAdded);
      button.append(t, age);
      button.addEventListener('click', function () { openUrl(b.url); });
      li.appendChild(button);
      forgottenList.appendChild(li);
    });
  }

  async function loadStats() {
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'getState' });
        if (res && !res.error) {
          stats.textContent = res.indexed + ' of ' + res.totalBookmarks + ' pages searchable \u00b7 Auto-sort ' + (res.settings.autoOrganize ? 'on' : 'off');
          return;
        }
      } catch (e) {}
    }
    stats.textContent = window.ShelfmarkDemo.pages.length + ' of ' + window.ShelfmarkDemo.bookmarks.length + ' pages searchable \u00b7 Auto-sort on';
  }

  $('gear').addEventListener('click', function () {
    if (hasApi) { S.api.runtime.openOptionsPage(); }
    else { window.open('options.html', '_blank'); }
  });
  $('openManager').addEventListener('click', function () { openManager('forgotten'); });

  /* Escape clears the search, then closes the popup */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (q.value) { q.value = ''; syncClear(); renderResults([]); hint.hidden = true; q.focus(); return; }
    if (hasApi && S.api.windows && S.api.windows.getCurrent) { window.close(); }
  });

  S.settle(loadJustSaved().then(function () {
    if ($('justSaved').hidden) q.focus();
    else $('jsOpen').focus();
  }), 'showing the saved page');
  S.settle(loadForgotten(), 'counting forgotten bookmarks');
  S.settle(loadStats(), 'counting saved pages');
})();
