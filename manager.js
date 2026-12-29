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

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); }
    catch (e) { return String(url || '').replace(/^https?:\/\//, '').split('/')[0]; }
  }

  // Deterministic tile tint, so a site keeps the same colour between visits.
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

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /* ---- stats ---- */
  const stats = { saved: 0, indexed: 0, forgotten: 0, topics: 0, duplicates: 0 };
  function paintStats() {
    $('statSaved').textContent = stats.saved;
    $('statIndexed').textContent = stats.indexed;
    $('statForgotten').textContent = stats.forgotten;
    $('statTopics').textContent = stats.topics;
    if ($('statTopicsLabel')) $('statTopicsLabel').textContent = stats.topics === 1 ? 'topic' : 'topics';
    $('navForgotten').textContent = stats.forgotten || '';
    $('navIndexed').textContent = stats.indexed || '';
    $('navTopics').textContent = stats.topics || '';
    if ($('navDuplicates')) $('navDuplicates').textContent = stats.duplicates || '';
  }

  /* The counters are a promise to whoever reads them, so they are read again
     when something could have moved them: a new view, a bookmark that appeared
     or moved, or the background finishing a page. */
  let statsTimer = null;
  function refreshStats(delay) {
    clearTimeout(statsTimer);
    statsTimer = setTimeout(function () {
      S.settle(loadIndexNote(), 'counting indexed pages');
      S.settle(loadFolders(), 'reading your folders');
    }, delay == null ? 400 : delay);
  }

  /* ---- view routing ---- */
  function parseHash() {
    const h = window.location.hash.replace(/^#/, '') || 'forgotten';
    const parts = h.split('?');
    const params = new URLSearchParams(parts[1] || '');
    return { view: parts[0] || 'forgotten', params: params };
  }

  function show(view) {
    ['forgotten', 'search', 'topics', 'duplicates', 'transfer', 'insights'].forEach(function (v) {
      $('view-' + v).hidden = v !== view;
    });
    document.querySelectorAll('.navlink, .mobilebar a').forEach(function (a) {
      const on = a.getAttribute('data-view') === view;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  // Keep the active view and its query in the hash when skipping navigation.
  document.querySelector('.skip').addEventListener('click', function (e) {
    e.preventDefault();
    $('main').focus();
  });

  window.addEventListener('hashchange', route);

  async function route() {
    const r = parseHash();
    show(r.view);
    note('');
    refreshStats(0);
    if (r.view === 'forgotten') S.settle(loadForgotten(), 'loading forgotten bookmarks');
    if (r.view === 'topics') S.settle(loadTopics(), 'loading topics');
    if (r.view === 'duplicates') S.settle(loadDuplicates(), 'looking for duplicate bookmarks');
    if (r.view === 'insights') S.settle(loadInsights(), 'reading your shelf');
    if (r.view === 'search') {
      const q = r.params.get('q') || '';
      $('bigSearch').value = q;
      syncClearButtons();
      paintSearches();
      if (q) S.settle(runSearch(q), 'searching');
      else S.settle(renderSearchIdle(), 'clearing the search');
    }
  }

  /* ---- card builders ---- */
  function cardEl(item, index, opts) {
    opts = opts || {};
    const host = hostOf(item.url);
    const li = document.createElement('li');
    li.className = 'card';
    if (item.id) li.dataset.id = item.id;
    if (opts.selected) li.classList.add('picked');
    li.style.setProperty('--i', String(Math.min(index, 14)));

    const top = document.createElement('div');
    top.className = 'cardtop';

    const tile = document.createElement('span');
    tile.className = 'tile ' + tint(host);
    tile.textContent = initial(item.title, host);
    tile.setAttribute('aria-hidden', 'true');

    const ttl = document.createElement('div');
    ttl.className = 'ttl';
    const t = document.createElement('span');
    t.className = 't';
    const a = document.createElement('a');
    a.href = item.url || '#';
    if (opts.highlightTitle) a.innerHTML = highlight(item.title || item.url, opts.query);
    else a.textContent = item.title || item.url || '';
    a.addEventListener('click', function (e) {
      e.preventDefault();
      if (opts.onOpen) opts.onOpen();
      openUrl(item.url);
    });
    t.appendChild(a);
    const hostEl = document.createElement('span');
    hostEl.className = 'host';
    hostEl.textContent = host;
    ttl.appendChild(t);
    ttl.appendChild(hostEl);

    if (opts.onSelect) {
      const pick = document.createElement('input');
      pick.type = 'checkbox';
      pick.className = 'pick';
      pick.checked = !!opts.selected;
      pick.setAttribute('aria-label', 'Select ' + (item.title || item.url || 'this bookmark'));
      pick.addEventListener('change', function () { opts.onSelect(item.id, pick.checked); });
      top.appendChild(pick);
    }
    top.appendChild(tile);
    top.appendChild(ttl);
    li.appendChild(top);

    if (item.snippet) {
      const snip = document.createElement('div');
      snip.className = 'snip';
      snip.innerHTML = opts.highlightSnippet ? highlight(item.snippet, opts.query) : esc(item.snippet);
      li.appendChild(snip);
    }

    if (opts.note) {
      const noteEl = document.createElement('div');
      noteEl.className = 'note';
      noteEl.textContent = opts.note;
      noteEl.title = opts.note;
      li.appendChild(noteEl);
    }

    if (opts.tags && opts.tags.length) {
      const row = document.createElement('div');
      row.className = 'tagrow';
      opts.tags.forEach(function (tag) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'tagchip small';
        chip.textContent = tag;
        chip.title = 'Remove the tag ' + tag;
        chip.setAttribute('aria-label', 'Remove the tag ' + tag + ' from ' + (item.title || item.url || 'this bookmark'));
        chip.addEventListener('click', function () { if (opts.onUntag) opts.onUntag(item.id, tag); });
        row.appendChild(chip);
      });
      li.appendChild(row);
    }

    const meta = document.createElement('div');
    meta.className = 'cardmeta';
    if (item.dateAdded) {
      const age = document.createElement('span');
      age.className = 'chip mono';
      age.textContent = S.remind.ageLabel(item.dateAdded);
      meta.appendChild(age);
    }
    if (item.badge) {
      const badge = document.createElement('span');
      badge.className = 'chip plain';
      badge.textContent = item.badge;
      meta.appendChild(badge);
    }
    li.appendChild(meta);

    if (opts.actions !== false) {
      const acts = document.createElement('div');
      acts.className = 'actions';
      const open = document.createElement('button');
      open.type = 'button';
      open.textContent = 'Open';
      open.addEventListener('click', function () { if (opts.onOpen) opts.onOpen(); openUrl(item.url); });
      acts.appendChild(open);

      if (opts.onDone) {
        const done = document.createElement('button');
        done.type = 'button';
        done.textContent = 'Done';
        done.setAttribute('aria-label', 'Mark as opened: ' + (item.title || item.url));
        done.addEventListener('click', opts.onDone);
        acts.appendChild(done);
      }
      if (opts.onTag) {
        const tagBtn = document.createElement('button');
        tagBtn.type = 'button';
        tagBtn.id = 'tag-bookmark-' + item.id;
        tagBtn.className = 'ghost';
        tagBtn.textContent = 'Tag';
        tagBtn.addEventListener('click', function () {
          const wrap = document.createElement('span');
          wrap.className = 'taginput';
          const input = document.createElement('input');
          input.type = 'text';
          input.placeholder = 'tag name';
          input.setAttribute('aria-label', 'Tag ' + (item.title || item.url || 'this bookmark'));
          function finish(save, restoreFocus) {
            input.removeEventListener('blur', commit);
            wrap.replaceWith(tagBtn);
            if (save && input.value.trim()) opts.onTag(item.id, input.value);
            // Saving rebuilds the list, so focus the current button for this bookmark.
            if (restoreFocus) $(tagBtn.id)?.focus();
          }
          function commit() { finish(true, false); }
          input.addEventListener('keydown', function (e) {
            if (e.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return;
            e.preventDefault();
            e.stopPropagation();
            finish(e.key === 'Enter', true);
          });
          input.addEventListener('blur', commit);
          wrap.appendChild(input);
          acts.replaceChild(wrap, tagBtn);
          input.focus();
        });
        acts.appendChild(tagBtn);
      }
      if (opts.onNote) {
        const noteBtn = document.createElement('button');
        noteBtn.type = 'button';
        noteBtn.className = 'ghost';
        noteBtn.textContent = 'Note';
        noteBtn.addEventListener('click', function () {
          const box = document.createElement('div');
          box.className = 'noteedit';
          const area = document.createElement('textarea');
          area.rows = 2;
          area.value = opts.rawNote || '';
          area.placeholder = 'Why did you save this?';
          area.setAttribute('aria-label', 'Note on ' + (item.title || item.url || 'this bookmark'));
          const save = document.createElement('button');
          save.type = 'button';
          save.textContent = 'Save note';
          const cancel = document.createElement('button');
          cancel.type = 'button';
          cancel.className = 'ghost';
          cancel.textContent = 'Cancel';
          save.addEventListener('click', function () { opts.onNote(item.id, area.value); });
          cancel.addEventListener('click', function () { box.remove(); });
          box.appendChild(area);
          box.appendChild(save);
          box.appendChild(cancel);
          li.appendChild(box);
          area.focus();
        });
        acts.appendChild(noteBtn);
      }
      if (opts.onRemove) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'ghost danger';
        del.textContent = 'Remove';
        del.setAttribute('aria-label', 'Remove bookmark: ' + (item.title || item.url));
        del.addEventListener('click', opts.onRemove);
        acts.appendChild(del);
      }
      li.appendChild(acts);
    }

    return li;
  }

  function emptyEl(title, line) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.innerHTML = '<strong>' + esc(title) + '</strong>' + esc(line);
    return li;
  }

  /* ---- forgotten ---- */
  let forgottenItems = [];
  let ageFilter = 0;

  function matchesFilter(b) {
    const q = ($('filterText').value || '').trim().toLowerCase();
    if (ageFilter && Date.now() - (b.dateAdded || 0) < ageFilter * 86400000) return false;
    if (!q) return true;
    return (String(b.title || '') + ' ' + String(b.url || '')).toLowerCase().indexOf(q) !== -1;
  }

  function visibleForgotten() {
    return S.tags.filterByTag(forgottenItems.filter(matchesFilter), tagMap, tagFilter);
  }

  function updateForgottenCount() {
    const shown = visibleForgotten().length;
    const total = forgottenItems.length;
    const filtered = shown !== total;
    $('forgottenCount').textContent = total ? (filtered ? shown + ' of ' + total : plural(total, 'page', 'pages')) : '';
    stats.forgotten = total;
    $('statForgotten').textContent = total;
    $('navForgotten').textContent = total || '';
  }

  function paintForgotten() {
    const list = $('forgottenList');
    list.innerHTML = '';
    const shown = visibleForgotten();
    const visibleIds = new Set(shown.map(function (b) { return b.id; }));
    picked = new Set([...picked].filter(function (id) { return visibleIds.has(id); }));
    paintBulk();
    updateForgottenCount();
    if (!forgottenItems.length) {
      list.appendChild(emptyEl('Nothing forgotten.', 'Every page you saved has been opened at least once. Save something new and it will show up here once it has been sitting a while.'));
      return;
    }
    if (!shown.length) {
      list.appendChild(emptyEl('Nothing matches that filter.', 'Try All, or clear the text filter.'));
      return;
    }
    shown.forEach(function (b, i) {
      list.appendChild(cardEl(b, i, {
        selected: picked.has(b.id),
        note: S.notes.has(noteMap, b.id) ? S.notes.preview(S.notes.get(noteMap, b.id)) : '',
        rawNote: S.notes.get(noteMap, b.id),
        onNote: function (id, text) { setNote(id, text); },
        tags: S.tags.tagsFor(tagMap, b.id),
        onTag: function (id, tag) { setTag(id, tag); },
        onUntag: function (id, tag) { dropTag(id, tag); },
        onSelect: function (id, on) { picked = S.selection.toggle(picked, id, on); paintBulk(); },
        onOpen: function () { markDone(b); },
        onDone: function () {
          markDone(b);
          forgottenItems = S.selection.without(forgottenItems, [b.id]);
          paintForgotten();
        },
        onRemove: function () { S.settle(removePicked([b.id]), 'removing the bookmark'); }
      }));
    });
    paintBulk();
  }

  async function loadForgotten() {
    const list = $('forgottenList');
    list.innerHTML = '';
    list.appendChild(emptyEl('Reading your shelf…', ''));
    let items = [];
    if (hasApi) {
      try {
        const settings = (await S.p(S.api.storage.local.get, 'settings')).settings || {};
        items = await S.forgotten.listForgotten(settings.staleDays == null ? 14 : settings.staleDays, 200);
      } catch (e) { items = []; }
    } else {
      items = window.ShelfmarkDemo.bookmarks;
    }
    forgottenItems = items || [];
    paintStats();
    paintForgotten();
  }

  function markDone(b) {
    if (hasApi) S.forgotten.markOpened(b.id).catch(function () {});
  }

  /* ---- notes ---- */
  let noteMap = {};

  async function loadNotes() {
    if (!hasApi) { noteMap = (window.ShelfmarkDemo && window.ShelfmarkDemo.notes) || {}; return; }
    try {
      const data = await S.p(S.api.storage.local.get, 'notes');
      noteMap = (data && data.notes) || {};
    } catch (e) { noteMap = {}; }
  }

  async function saveNotes() {
    if (!hasApi) return;
    try { await S.p(S.api.storage.local.set, { notes: noteMap }); } catch (e) {}
  }

  function setNote(id, text) {
    const had = S.notes.has(noteMap, id);
    noteMap = S.notes.set(noteMap, id, text);
    S.settle(saveNotes(), 'saving notes');
    paintForgotten();
    const now = S.notes.has(noteMap, id);
    if (!now && had) note('Note removed.');
    else if (now) note('Note saved.');
  }

  /* ---- tags ---- */
  let tagMap = {};
  let tagFilter = '';

  async function loadTags() {
    if (!hasApi) { tagMap = (window.ShelfmarkDemo && window.ShelfmarkDemo.tags) || {}; return; }
    try {
      const data = await S.p(S.api.storage.local.get, 'tags');
      tagMap = (data && data.tags) || {};
    } catch (e) { tagMap = {}; }
  }

  async function saveTags() {
    if (!hasApi) return;
    try { await S.p(S.api.storage.local.set, { tags: tagMap }); } catch (e) {}
  }

  function setTag(id, tag) {
    const clean = S.tags.normalize(tag);
    if (!clean) return;
    tagMap = S.tags.addTag(tagMap, id, clean);
    S.settle(saveTags(), 'saving tags');
    paintTagFilter();
    paintForgotten();
    note('Tagged with ' + clean + '.');
  }

  function dropTag(id, tag) {
    tagMap = S.tags.removeTag(tagMap, id, tag);
    S.settle(saveTags(), 'saving tags');
    paintTagFilter();
    paintForgotten();
  }

  function paintTagFilter() {
    const host = $('tagFilter');
    if (!host) return;
    const list = S.tags.allTags(tagMap);
    host.textContent = '';
    host.hidden = list.length === 0;
    if (!list.length) { tagFilter = ''; return; }
    list.forEach(function (t) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'tagchip' + (tagFilter === t.tag ? ' on' : '');
      chip.setAttribute('aria-pressed', tagFilter === t.tag ? 'true' : 'false');
      chip.textContent = t.tag + ' ' + t.count;
      chip.addEventListener('click', function () {
        tagFilter = tagFilter === t.tag ? '' : t.tag;
        note('');
        paintTagFilter();
        paintForgotten();
      });
      host.appendChild(chip);
    });
  }

  /* ---- picking several at once ---- */
  /* Nothing here acts on a bookmark until the person presses a button, and
     removing asks first, because a removed bookmark does not come back. */
  let picked = new Set();
  let noteTimer = null;

  function note(text) {
    const el = $('bulkNote');
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
    clearTimeout(noteTimer);
    if (text) noteTimer = setTimeout(function () { el.hidden = true; }, 7000);
  }

  function paintBulk() {
    const bar = $('bulkBar');
    if (!bar) return;
    bar.hidden = picked.size === 0;
    $('bulkConfirm').hidden = true;
    $('bulkCount').textContent = S.selection.label(picked.size);
    const shownIds = visibleForgotten().map(function (b) { return b.id; });
    if ($('selectAll')) {
      $('selectAll').checked = S.selection.isAll(shownIds, picked);
      $('selectAll').indeterminate = !$('selectAll').checked && S.selection.isSome(shownIds, picked);
    }
    document.querySelectorAll('#forgottenList .card').forEach(function (li) {
      const selected = !!(li.dataset.id && picked.has(li.dataset.id));
      li.classList.toggle('picked', selected);
      const box = li.querySelector('input.pick');
      if (box) box.checked = selected;
    });
  }

  function clearPicks() {
    picked = new Set();
    paintBulk();
  }

  function pickedItems() {
    return visibleForgotten().filter(function (b) { return picked.has(b.id); });
  }

  async function loadFolders() {
    const sel = $('bulkFolder');
    if (!sel) return;
    let folders = [];
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'folders' });
        folders = (res && res.folders) || [];
      } catch (e) { folders = []; }
    } else {
      folders = (window.ShelfmarkDemo.topics || []).map(function (t) { return { title: t, count: 0 }; });
    }
    const was = sel.value;
    sel.textContent = '';
    if (!folders.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No folders yet';
      sel.appendChild(opt);
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    folders.forEach(function (f) {
      const opt = document.createElement('option');
      opt.value = f.title;
      opt.textContent = f.count ? f.title + ' (' + f.count + ')' : f.title;
      sel.appendChild(opt);
    });
    if (was && folders.some(function (f) { return f.title === was; })) sel.value = was;
  }

  function afterBulk(goneIds, message) {
    if (goneIds && goneIds.length) forgottenItems = S.selection.without(forgottenItems, goneIds);
    clearPicks();
    paintForgotten();
    paintStats();
    refreshStats(0);
    S.settle(loadFolders(), 'reading your folders');
    note(message);
  }

  if ($('selectAll')) {
    $('selectAll').addEventListener('change', function () {
      const on = $('selectAll').checked;
      visibleForgotten().forEach(function (b) { picked = S.selection.toggle(picked, b.id, on); });
      paintForgotten();
    });
  }
  $('bulkClear').addEventListener('click', function () { clearPicks(); note(''); });
  $('bulkConfirmNo').addEventListener('click', function () { $('bulkConfirm').hidden = true; });
  $('bulkRemove').addEventListener('click', function () {
    const items = pickedItems();
    if (!items.length) return;
    $('bulkConfirmText').textContent = S.selection.confirmLine(items.map(function (b) { return b.title || b.url; }));
    $('bulkConfirm').hidden = false;
    $('bulkConfirmYes').focus();
  });
  let removing = false;
  async function removePicked(ids) {
    if (removing || !ids.length) return;
    removing = true;
    try {
      const res = hasApi ? await S.p(S.api.runtime.sendMessage, { type: 'removeBookmarks', ids: ids }) : { removedIds: ids };
      const gone = res && Array.isArray(res.removedIds) ? res.removedIds.filter(function (id) { return ids.includes(id); }) : [];
      const failed = ids.length - gone.length;
      if (!gone.length) { note('Could not remove the selected bookmarks. Nothing was changed.'); return; }
      tagMap = S.tags.forget(tagMap, gone);
      S.settle(saveTags(), 'saving tags');
      noteMap = S.notes.forget(noteMap, gone);
      S.settle(saveNotes(), 'saving notes');
      paintTagFilter();
      let message = 'Removed ' + plural(gone.length, 'bookmark', 'bookmarks') + '.';
      if (failed) message += ' Could not remove ' + plural(failed, 'bookmark', 'bookmarks') + '.';
      if (res.cleanupFailed) message += ' The search index could not be updated.';
      afterBulk(gone, message);
    } catch (e) {
      note('Could not confirm which bookmarks were removed. Reopen this view to check.');
    } finally { removing = false; }
  }

  $('bulkConfirmYes').addEventListener('click', function () {
    const ids = pickedItems().map(function (b) { return b.id; });
    $('bulkConfirm').hidden = true;
    S.settle(removePicked(ids), 'removing the selected bookmarks');
  });
  $('bulkMove').addEventListener('click', async function () {
    const folder = $('bulkFolder').value;
    const items = pickedItems();
    if (!folder || !items.length) return;
    const ids = items.map(function (b) { return b.id; });
    let moved = ids.length;
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'moveBookmarks', ids: ids, folder: folder });
        if (res && typeof res.moved === 'number') moved = res.moved;
      } catch (e) { note('Could not move those bookmarks.'); return; }
    }
    afterBulk([], moved === 1 ? 'Moved 1 bookmark to ' + folder + '.' : 'Moved ' + moved + ' bookmarks to ' + folder + '.');
  });

  function syncClearButtons() {
    $('filterClear').hidden = !$('filterText').value;
    $('searchClear').hidden = !$('bigSearch').value;
  }

  $('filterText').addEventListener('input', function () { syncClearButtons(); paintForgotten(); });
  $('filterClear').addEventListener('click', function () {
    $('filterText').value = '';
    syncClearButtons();
    paintForgotten();
    $('filterText').focus();
  });

  document.querySelectorAll('.segbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.segbtn').forEach(function (b) {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      ageFilter = Number(btn.getAttribute('data-age')) || 0;
      paintForgotten();
    });
  });

  /* ---- search ---- */
  function pickExamples(docs) {
    const out = [];
    docs.forEach(function (d) {
      const title = String(d.title || '');
      const text = String(d.text || '').toLowerCase();
      const words = title.match(/[A-Za-z][A-Za-z-]{4,}/g) || [];
      for (let i = 0; i < words.length && out.length < 3; i++) {
        const w = words[i].toLowerCase();
        if (out.indexOf(w) !== -1) continue;
        // only offer a word that actually appears in a page's text, so a click cannot dead-end
        if (text.indexOf(w) !== -1) out.push(w);
      }
    });
    return out;
  }

  async function renderSearchIdle() {
    const out = $('searchResults');
    out.innerHTML = '';
    $('searchCount').textContent = '';
    const li = emptyEl('Type a phrase you remember.', 'Search runs over the text of every saved page, not just the title.');
    const docs = await allDocs();
    const examples = pickExamples(docs);
    if (examples.length) {
      const box = document.createElement('div');
      box.className = 'examples';
      examples.forEach(function (q) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = q;
        b.addEventListener('click', function () {
          $('bigSearch').value = q;
          syncClearButtons();
          S.settle(runSearch(q), 'searching');
          $('bigSearch').focus();
        });
        box.appendChild(b);
      });
      li.appendChild(box);
    }
    out.appendChild(li);
  }

  let docsCache = null;
  async function allDocs(fresh) {
    if (!fresh && docsCache) return docsCache;
    if (hasApi) {
      try { docsCache = await S.store.getAllPages(); } catch (e) { docsCache = []; }
    } else {
      docsCache = window.ShelfmarkDemo.pages;
    }
    return docsCache;
  }

  let searchToken = 0;
  async function runSearch(query) {
    const out = $('searchResults');
    const token = ++searchToken;
    const docs = await allDocs(true);
    if (token !== searchToken) return;
    const hits = S.search.searchDocs(docs, query, 50);
    out.innerHTML = '';
    if (!hits.length) {
      $('searchCount').textContent = 'no matches';
      out.appendChild(emptyEl('No saved page mentions that.', 'Only pages saved while indexing was on have their text. New bookmarks get indexed as you save them.'));
      return;
    }
    $('searchCount').textContent = plural(hits.length, 'match', 'matches') + ' in ' + plural(docs.length, 'page', 'pages');
    hits.forEach(function (h, i) {
      out.appendChild(cardEl(
        { url: h.url, title: h.title || h.url, snippet: h.snippet, badge: h.textMatched ? 'in page text' : 'in title' },
        i,
        { highlightTitle: true, highlightSnippet: true, query: query, actions: false }
      ));
    });
  }

  let deb = null;
  $('bigSearch').addEventListener('input', function () {
    syncClearButtons();
    paintSearches();
    clearTimeout(deb);
    const q = $('bigSearch').value.trim();
    if (!q) { searchToken++; S.settle(renderSearchIdle(), 'clearing the search'); return; }
    deb = setTimeout(function () { S.settle(runSearch(q), 'searching'); }, 90);
  });
  $('searchClear').addEventListener('click', function () {
    $('bigSearch').value = '';
    syncClearButtons();
    searchToken++;
    clearTimeout(deb);
    paintSearches();
    S.settle(renderSearchIdle(), 'clearing the search');
    $('bigSearch').focus();
  });

  /* ---- saved searches ---- */
  let savedSearches = [];

  async function loadSearches() {
    if (!hasApi) { savedSearches = []; return; }
    try {
      const data = await S.p(S.api.storage.local.get, 'searches');
      savedSearches = (data && data.searches) || [];
    } catch (e) { savedSearches = []; }
  }

  async function saveSearches() {
    if (!hasApi) return;
    try { await S.p(S.api.storage.local.set, { searches: savedSearches }); } catch (e) {}
  }

  function paintSearches() {
    const host = $('savedSearches');
    if (!host) return;
    const typed = ($('bigSearch').value || '').trim();
    if ($('saveSearch')) $('saveSearch').hidden = !typed || S.searches.has(savedSearches, typed);
    host.textContent = '';
    host.hidden = savedSearches.length === 0;
    savedSearches.forEach(function (item) {
      const wrap = document.createElement('span');
      wrap.className = 'searchchip';
      const run = document.createElement('button');
      run.type = 'button';
      run.className = 'q';
      run.textContent = S.searches.label(item);
      run.addEventListener('click', function () {
        $('bigSearch').value = item.q;
        syncClearButtons();
        note('');
        S.settle(runSearch(item.q), 'searching');
        paintSearches();
      });
      const forget = document.createElement('button');
      forget.type = 'button';
      forget.className = 'x';
      forget.textContent = '\u00d7';
      forget.setAttribute('aria-label', 'Forget the saved search ' + item.q);
      forget.addEventListener('click', function () {
        savedSearches = S.searches.remove(savedSearches, item.q);
        S.settle(saveSearches(), 'saving searches');
        paintSearches();
      });
      wrap.appendChild(run);
      wrap.appendChild(forget);
      host.appendChild(wrap);
    });
  }

  /* ---- insights ---- */
  function barRow(label, count, max) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'barlabel';
    name.textContent = label;
    const track = document.createElement('span');
    track.className = 'bartrack';
    const fill = document.createElement('span');
    fill.className = 'barfill';
    fill.style.width = S.insights.pct(count, max) + '%';
    track.appendChild(fill);
    const num = document.createElement('span');
    num.className = 'barcount mono';
    num.textContent = count;
    li.appendChild(name);
    li.appendChild(track);
    li.appendChild(num);
    return li;
  }

  function statCard(label, value) {
    const box = document.createElement('div');
    box.className = 'statcard';
    const v = document.createElement('strong');
    v.textContent = value;
    const l = document.createElement('span');
    l.textContent = label;
    box.appendChild(v);
    box.appendChild(l);
    return box;
  }

  async function loadInsights() {
    const shelf = await currentShelf();
    const s = S.insights.summarise(shelf);
    let folders = [];
    let indexed = 0;
    let failures = 0;
    if (hasApi) {
      try {
        const f = await S.p(S.api.runtime.sendMessage, { type: 'folders' });
        folders = (f && f.folders) || [];
      } catch (e) { folders = []; }
      try {
        const state = await S.p(S.api.runtime.sendMessage, { type: 'getState' });
        indexed = state.indexed || 0;
        failures = (state.indexFailures || []).length;
      } catch (e) { /* the numbers that matter still render */ }
    }
    $('insightsCount').textContent = plural(s.total, 'page', 'pages');

    const totals = $('insightTotals');
    totals.textContent = '';
    totals.appendChild(statCard('pages saved', s.total));
    totals.appendChild(statCard('sites', s.hosts));
    totals.appendChild(statCard('topics in use', folders.length));
    totals.appendChild(statCard('pages searchable', indexed));

    const ages = $('insightAges');
    ages.textContent = '';
    const buckets = S.insights.ageBuckets(shelf);
    const maxAge = Math.max.apply(null, buckets.map(function (b) { return b.count; }));
    buckets.forEach(function (b) { ages.appendChild(barRow(b.label, b.count, maxAge)); });

    const hosts = $('insightHosts');
    hosts.textContent = '';
    const top = S.insights.topHosts(shelf, 6);
    const maxHost = top.length ? top[0].count : 0;
    if (!top.length) hosts.appendChild(emptyEl('No sites yet.', 'Save a page and it shows up here.'));
    top.forEach(function (h) { hosts.appendChild(barRow(h.host, h.count, maxHost)); });

    const topics = $('insightTopics');
    topics.textContent = '';
    const maxTopic = folders.length ? folders[0].count : 0;
    if (!folders.length) topics.appendChild(emptyEl('No topics yet.', 'Run "Sort my existing bookmarks now" and this fills in.'));
    folders.forEach(function (f) { topics.appendChild(barRow(f.title, f.count, maxTopic)); });

    const note = [];
    if (s.total) note.push(s.overAYear ? s.overAYear + ' of these were saved over a year ago.' : 'Nothing here is over a year old.');
    if (failures) note.push(failures + ' ' + (failures === 1 ? 'page' : 'pages') + ' did not index; the search view lists them with the reason.');
    $('insightNote').textContent = note.join(' ');
  }

  /* ---- import and export ---- */
  function transferNote(text) {
    const el = $('transferNote');
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
  }

  function download(name, text, type) {
    const blob = new Blob([text], { type: type || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  async function currentShelf() {
    if (!hasApi) return (window.ShelfmarkDemo && window.ShelfmarkDemo.bookmarks) || [];
    try {
      const treeRes = await S.p(S.api.bookmarks.getTree);
      return S.tree.allBookmarks(treeRes);
    } catch (e) { return []; }
  }

  if ($('exportJson')) {
    $('exportJson').addEventListener('click', async function () {
      const shelf = await currentShelf();
      const count = S.transfer.rows(shelf).length;
      if (!count) { transferNote('There is nothing to export yet.'); return; }
      const stamp = new Date().toISOString().slice(0, 10);
      download('shelfmark-' + stamp + '.json', S.transfer.toJSON(shelf, tagMap, noteMap), 'application/json');
      transferNote('Exported ' + plural(count, 'bookmark', 'bookmarks') + ' as JSON, with tags and notes.');
    });
    $('exportHtml').addEventListener('click', async function () {
      const shelf = await currentShelf();
      const count = S.transfer.rows(shelf).length;
      if (!count) { transferNote('There is nothing to export yet.'); return; }
      const stamp = new Date().toISOString().slice(0, 10);
      download('shelfmark-' + stamp + '.html', S.transfer.toNetscape(shelf), 'text/html');
      transferNote('Exported ' + plural(count, 'bookmark', 'bookmarks') + ' as a bookmarks file.');
    });
    $('importFile').addEventListener('change', function () {
      $('importGo').disabled = !($('importFile').files && $('importFile').files.length);
      transferNote('');
    });
    $('importGo').addEventListener('click', async function () {
      const file = $('importFile').files && $('importFile').files[0];
      if (!file) return;
      let text;
      try { text = await file.text(); } catch (e) { transferNote('Could not read that file.'); return; }
      const isJson = /\.json$/i.test(file.name) || /^\s*[\[{]/.test(text);
      const parsed = isJson ? S.transfer.fromJSON(text) : S.transfer.fromNetscape(text);
      if (parsed.error) { transferNote(parsed.error); return; }
      let added = 0;
      let skipped = 0;
      let failed = 0;
      if (!hasApi) { transferNote('Load the extension to import bookmarks.'); return; }
      if (hasApi) {
        try {
          const res = await S.p(S.api.runtime.sendMessage, { type: 'importBookmarks', items: parsed.bookmarks });
          if (!res || res.error || typeof res.added !== 'number') throw new Error('Import did not finish');
          added = res.added;
          skipped = res.skipped || 0;
          failed = res.failed || 0;
        } catch (e) { transferNote('Could not add those bookmarks.'); return; }
      }
      // A backup carries tags and notes by address; put them back on the ids
      // the bookmarks have here.
      if (hasApi && (parsed.tags.length || parsed.notes.length)) {
        await Promise.all([loadTags(), loadNotes()]);
        const shelf = await currentShelf();
        const byUrl = new Map();
        shelf.forEach(function (b) {
          const key = S.transfer.urlKey(b.url);
          if (key && !byUrl.has(key)) byUrl.set(key, b.id);
        });
        parsed.tags.forEach(function (t) {
          const id = byUrl.get(S.transfer.urlKey(t.url));
          if (!id) return;
          t.tags.forEach(function (tag) { tagMap = S.tags.addTag(tagMap, id, tag); });
        });
        parsed.notes.forEach(function (n) {
          const id = byUrl.get(S.transfer.urlKey(n.url));
          if (id && !S.notes.has(noteMap, id)) noteMap = S.notes.set(noteMap, id, n.note);
        });
        try { await S.p(S.api.storage.local.set, { tags: tagMap, notes: noteMap }); }
        catch (e) { transferNote('Bookmarks processed, but tags and notes could not be restored.'); return; }
        paintTagFilter();
      }
      refreshStats(0);
      let result = 'Added ' + plural(added, 'bookmark', 'bookmarks') + ', skipped ' + skipped + ' already here.';
      if (failed) result += ' Could not add ' + plural(failed, 'bookmark', 'bookmarks') + '.';
      transferNote(result);
    });
  }

  if ($('saveSearch')) {
    $('saveSearch').addEventListener('click', function () {
      const q = ($('bigSearch').value || '').trim();
      if (!q) return;
      savedSearches = S.searches.add(savedSearches, q);
      S.settle(saveSearches(), 'saving searches');
      paintSearches();
      note('Saved that search.');
    });
  }

  async function loadIndexNote() {
    let indexed = 0, total = 0, failures = [], summary = null;
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'getState' });
        indexed = res.indexed; total = res.totalBookmarks;
        failures = res.indexFailures || [];
        summary = res.indexFailureSummary || null;
      } catch (e) {}
    } else {
      indexed = window.ShelfmarkDemo.pages.length;
      total = window.ShelfmarkDemo.bookmarks.length;
    }
    stats.indexed = indexed;
    stats.saved = total;
    stats.topics = await countTopics();
    stats.forgotten = await countForgotten();
    paintStats();
    const note = indexed + ' of ' + total + ' bookmarks indexed.';
    $('indexNote').textContent = summary && summary.count ? note + ' ' + summary.message + '.' : note;
    renderIndexFailures(failures);
    $('sideStats').textContent = plural(indexed, 'page', 'pages') + ' searchable';
  }

  /* The pages that did not make it, named, so a person can see which ones and
     decide whether to open them or let the retry have another go. */
  function renderIndexFailures(failures) {
    const list = $('indexFailures');
    if (!list) return;
    const items = (failures || []).slice(0, 8);
    list.textContent = '';
    if (!items.length) { list.hidden = true; return; }
    for (const item of items) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = item.url;
      link.textContent = item.title || item.url;
      link.rel = 'noreferrer noopener';
      link.target = '_blank';
      li.appendChild(link);
      li.appendChild(document.createTextNode(' \u2014 ' + (item.message || 'could not be indexed')));
      list.appendChild(li);
    }
    if (failures.length > items.length) {
      const more = document.createElement('li');
      more.textContent = 'and ' + (failures.length - items.length) + ' more';
      list.appendChild(more);
    }
    list.hidden = false;
  }

  async function countForgotten() {
    if (!hasApi) return window.ShelfmarkDemo.bookmarks.length;
    try {
      const settings = (await S.p(S.api.storage.local.get, 'settings')).settings || {};
      const list = await S.forgotten.listForgotten(settings.staleDays == null ? 14 : settings.staleDays, 1000);
      return list.length;
    } catch (e) { return 0; }
  }

  async function countTopics() {
    if (!hasApi) return window.ShelfmarkDemo.topics.length;
    try {
      const treeRes = await S.p(S.api.bookmarks.getTree);
      const other = S.tree.findOtherRoot(treeRes);
      const parent = S.tree.findChildFolder(other, 'Auto-sorted');
      if (parent && parent.children) return parent.children.filter(function (f) { return !f.url; }).length;
    } catch (e) {}
    return 0;
  }

  /* ---- topics ---- */
  /* ---- duplicates: the same page saved more than once ---- */
  async function loadDuplicates() {
    const list = $('duplicatesList');
    if (!list) return;
    list.textContent = '';
    list.appendChild(emptyEl('Looking for duplicates\u2026', ''));
    let groups = [];
    try {
      const res = await S.p(S.api.runtime.sendMessage, { type: 'duplicates' });
      if (res && res.error) throw new Error(res.error);
      groups = (res && res.groups) || [];
    } catch (e) {
      list.textContent = '';
      list.appendChild(emptyEl('Could not read your bookmarks.', e && e.message ? e.message : 'Try again in a moment.'));
      return;
    }
    list.textContent = '';
    const copies = groups.reduce(function (n, g) { return n + g.items.length; }, 0);
    stats.duplicates = groups.length;
    $('duplicatesCount').textContent = groups.length
      ? plural(groups.length, 'page', 'pages') + ', ' + copies + ' copies'
      : '';
    if ($('navDuplicates')) $('navDuplicates').textContent = groups.length || '';
    if (!groups.length) {
      list.appendChild(emptyEl('No duplicates.', 'Every saved page is in your bookmarks once. Save the same page twice and it will show up here.'));
      return;
    }
    groups.forEach(function (g) {
      const li = document.createElement('li');
      li.className = 'dupgroup';
      const head = document.createElement('div');
      head.className = 'duphead';
      const title = document.createElement('a');
      title.href = g.items[0].url;
      title.rel = 'noreferrer noopener';
      title.target = '_blank';
      title.textContent = g.key;
      title.className = 'mono';
      head.appendChild(title);
      const chip = document.createElement('span');
      chip.className = 'chip mono';
      chip.textContent = g.items.length + ' copies';
      head.appendChild(chip);
      li.appendChild(head);
      const rows = document.createElement('ul');
      rows.className = 'dupcopies';
      g.items.forEach(function (b, i) {
        const row = document.createElement('li');
        const when = document.createElement('span');
        when.className = 'muted';
        when.textContent = (i === 0 ? 'First saved ' : 'Saved ') + S.remind.ageLabel(b.dateAdded);
        const link = document.createElement('a');
        link.href = b.url;
        link.rel = 'noreferrer noopener';
        link.target = '_blank';
        link.textContent = b.title || b.url;
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'ghost';
        open.textContent = 'Open';
        open.addEventListener('click', function () { openUrl(b.url); });
        row.appendChild(link);
        row.appendChild(when);
        row.appendChild(open);
        rows.appendChild(row);
      });
      li.appendChild(rows);
      list.appendChild(li);
    });
  }

  async function loadTopics() {
    const box = $('topicList');
    box.innerHTML = '';
    const loading = document.createElement('div');
    loading.className = 'empty';
    loading.textContent = 'Reading your bookmark tree…';
    box.appendChild(loading);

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
        return {
          folder: t.folder,
          items: t.items.map(function (i) {
            return typeof i === 'string' ? { title: i, url: '' } : { title: i.title, url: i.url };
          })
        };
      });
    }
    box.innerHTML = '';
    stats.topics = topics.length;
    if (!stats.forgotten) stats.forgotten = await countForgotten();
    paintStats();
    $('topicsCount').textContent = topics.length
      ? plural(topics.length, 'folder', 'folders') + ', ' + plural(topics.reduce(function (n, t) { return n + t.items.length; }, 0), 'bookmark', 'bookmarks')
      : '';
    if (!topics.length) {
      const none = document.createElement('div');
      none.className = 'empty';
      none.innerHTML = '<strong>No sorted topics yet.</strong>Save a bookmark and it lands here automatically, or sort the ones you already have below.';
      box.appendChild(none);
      return;
    }
    topics.forEach(function (t, i) {
      const div = document.createElement('div');
      div.className = 'topic';
      div.style.setProperty('--i', String(Math.min(i, 14)));
      const h = document.createElement('h2');
      h.appendChild(document.createTextNode(t.folder));
      const count = document.createElement('span');
      count.className = 'chip';
      count.textContent = t.items.length;
      h.appendChild(count);
      div.appendChild(h);

      const ul = document.createElement('ul');
      ul.className = 'topiclist';
      t.items.forEach(function (item) {
        const li = document.createElement('li');
        if (item.url) {
          const a = document.createElement('a');
          a.href = item.url;
          a.textContent = item.title || item.url;
          a.title = item.url;
          const host = document.createElement('span');
          host.className = 'host';
          host.textContent = hostOf(item.url);
          a.appendChild(host);
          a.addEventListener('click', function (e) { e.preventDefault(); openUrl(item.url); });
          li.appendChild(a);
        } else {
          const span = document.createElement('span');
          span.textContent = item.title;
          li.appendChild(span);
        }
        ul.appendChild(li);
      });
      div.appendChild(ul);
      box.appendChild(div);
    });
  }

  $('organizeNow').addEventListener('click', async function () {
    if (!hasApi) { $('organizeStatus').textContent = 'Needs the extension loaded in a browser.'; return; }
    if (!window.confirm('Sort all existing bookmarks into topic folders? Bookmarks stay yours; they just move into an "Auto-sorted" folder you can undo.')) return;
    $('organizeStatus').textContent = 'Sorting… this walks every bookmark, so give it a moment on a large library.';
    try {
      const res = await S.p(S.api.runtime.sendMessage, { type: 'organizeExisting' });
      if (res && res.error) { $('organizeStatus').textContent = 'Sorting failed: ' + res.error; return; }
      const parts = ['Sorted ' + res.moved + ' of ' + res.total + ' bookmarks'];
      if (res.already) parts.push(res.already + ' were already in the right folder');
      if (res.unmatched) parts.push(res.unmatched + ' matched no rule and stayed where they were');
      if (res.failed) parts.push(res.failed + ' could not be moved');
      $('organizeStatus').textContent = parts.join('. ') + '.';
      if (res.unmatched) $('organizeRest').hidden = false;
      S.settle(loadTopics(), 'loading topics');
      S.settle(loadIndexNote(), 'counting indexed pages');
    } catch (e) {
      $('organizeStatus').textContent = 'Sorting failed: ' + e.message;
    }
  });

  $('organizeRest').addEventListener('click', async function () {
    if (!hasApi) return;
    if (!window.confirm('File the bookmarks that matched no rule into folders by site? Sites with a single bookmark go to Misc.')) return;
    $('organizeStatus').textContent = 'Filing the rest by site…';
    try {
      const res = await S.p(S.api.runtime.sendMessage, { type: 'organizeBySite' });
      if (res && res.error) { $('organizeStatus').textContent = 'Failed: ' + res.error; return; }
      $('organizeStatus').textContent = 'Filed ' + res.moved + ' of ' + res.considered + ' remaining bookmarks into ' + res.sites + ' site folders.';
      $('organizeRest').hidden = true;
      S.settle(loadTopics(), 'loading topics');
    } catch (e) {
      $('organizeStatus').textContent = 'Failed: ' + e.message;
    }
  });

  if (hasApi) {
    $('settingsLink').addEventListener('click', function (e) {
      e.preventDefault();
      S.api.runtime.openOptionsPage();
    });
  }

  /* ---- keyboard: / or cmd-K to search, arrows between cards, Escape to clear ---- */
  function activeView() {
    return parseHash().view;
  }

  function cardsInView() {
    const view = activeView();
    if (view === 'forgotten') return Array.prototype.slice.call($('forgottenList').querySelectorAll('.card .t a'));
    if (view === 'search') return Array.prototype.slice.call($('searchResults').querySelectorAll('.card .t a'));
    return Array.prototype.slice.call($('topicList').querySelectorAll('.topiclist a'));
  }

  function focusPrimarySearch() {
    const view = activeView();
    if (view === 'search') { $('bigSearch').focus(); $('bigSearch').select(); return true; }
    if (view === 'forgotten') { $('filterText').focus(); $('filterText').select(); return true; }
    return false;
  }

  document.addEventListener('keydown', function (e) {
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      focusPrimarySearch();
      return;
    }
    if (e.key === '/' && !typing) {
      if (focusPrimarySearch()) e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      if (typing) {
        t.value = '';
        t.dispatchEvent(new Event('input', { bubbles: true }));
        t.blur();
      }
      return;
    }
    // Down from the search field steps into the results, the way a search page should behave.
    if (e.key === 'ArrowDown' && typing && (t.id === 'filterText' || t.id === 'bigSearch')) {
      const items = cardsInView();
      if (items.length) { e.preventDefault(); items[0].focus(); }
      return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !typing) {
      const items = cardsInView();
      if (!items.length) return;
      const i = items.indexOf(document.activeElement);
      e.preventDefault();
      if (i === -1) { items[0].focus(); return; }
      if (i === 0 && e.key === 'ArrowUp') { focusPrimarySearch(); return; }
      items[Math.min(items.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
    }
  });


  /* ---- theme: light, dark, or the system ---- */
  function syncThemeButton() {
    const b = $('themeToggle');
    if (!b || !S.theme) return;
    const resolved = document.documentElement.getAttribute('data-theme');
    b.setAttribute('aria-pressed', resolved === 'dark' ? 'true' : 'false');
    b.title = resolved === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme';
  }

  /* ---- command palette: one field for everything ---- */
  const COMMANDS = [
    { label: 'Go to Forgotten', hint: 'View', run: function () { location.hash = '#forgotten'; } },
    { label: 'Search inside saved pages', hint: 'View', run: function () { location.hash = '#search'; } },
    { label: 'Go to Topics', hint: 'View', run: function () { location.hash = '#topics'; } },
    { label: 'Show duplicate bookmarks', hint: 'View', run: function () { location.hash = '#duplicates'; } },
    { label: 'Import or export bookmarks', hint: 'View', run: function () { location.hash = '#transfer'; } },
    { label: 'Show insights about my shelf', hint: 'View', run: function () { location.hash = '#insights'; } },
    { label: 'Sort my existing bookmarks now', hint: 'Action', run: function () {
        location.hash = '#topics';
        setTimeout(function () { const b = $('organizeNow'); if (b) b.click(); }, 200);
      } },
    { label: 'Index my saved pages now', hint: 'Action', run: function () { S.settle(runReindex(), 'reindexing saved pages'); } },
    { label: 'Switch between light and dark', hint: 'Theme', run: function () {
        if (S.theme) S.theme.toggle();
        syncThemeButton();
      } },
    { label: 'Open settings', hint: 'Page', run: function () { S.api.runtime.openOptionsPage(); } }
  ];

  async function runReindex() {
    if (!hasApi) return;
    try {
      const res = await S.p(S.api.runtime.sendMessage, { type: 'reindex' });
      if (res && res.indexed != null) docsCache = null;
      await loadIndexNote();
    } catch (e) {}
  }

  let palItems = [];
  let palIndex = 0;
  let palOpen = false;
  let palReturnFocus = null;

  function fuzzy(hay, needle) {
    if (!needle) return 1;
    const h = String(hay || '').toLowerCase();
    const n = String(needle).toLowerCase();
    if (h.indexOf(n) !== -1) return 100 - h.indexOf(n);
    let i = 0, score = 0;
    for (let j = 0; j < h.length && i < n.length; j++) {
      if (h[j] === n[i]) { i++; score++; }
    }
    return i === n.length ? score : 0;
  }

  async function palResults(query) {
    const q = String(query || '').trim();
    const out = [];
    COMMANDS.forEach(function (c) {
      const score = fuzzy(c.label, q);
      if (score > 0) out.push({ label: c.label, hint: c.hint, run: c.run, score: score + 40 });
    });
    const docs = await allDocs();
    (docs || []).forEach(function (d) {
      const host = hostOf(d.url);
      const score = Math.max(fuzzy(d.title, q), fuzzy(host, q) - 10);
      if (score > 0) out.push({ label: d.title || d.url, hint: host, run: function () { openUrl(d.url); }, score: score });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, 12);
  }

  function palRender() {
    const list = $('paletteList');
    list.textContent = '';
    if (!palItems.length) {
      const li = document.createElement('li');
      li.className = 'pal-empty';
      li.textContent = 'Nothing matches that.';
      list.appendChild(li);
      return;
    }
    palItems.forEach(function (item, i) {
      const li = document.createElement('li');
      li.id = 'pal-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', i === palIndex ? 'true' : 'false');
      const label = document.createElement('span');
      label.className = 'pal-label';
      label.textContent = item.label;
      const hint = document.createElement('span');
      hint.className = 'pal-hint';
      hint.textContent = item.hint;
      li.appendChild(label);
      li.appendChild(hint);
      li.addEventListener('mousedown', function (e) { e.preventDefault(); palRun(i); });
      list.appendChild(li);
    });
    const input = $('paletteInput');
    if (input && palItems[palIndex]) input.setAttribute('aria-activedescendant', 'pal-' + palIndex);
    const active = list.children[palIndex];
    if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest' });
  }

  function palRun(i) {
    const item = palItems[i];
    if (!item) return;
    palClose();
    try { item.run(); } catch (e) {}
  }

  function palClose() {
    palOpen = false;
    $('palette').hidden = true;
    document.body.classList.remove('pal-open');
    if (palReturnFocus && palReturnFocus.focus) palReturnFocus.focus();
  }

  async function palOpenWith(query) {
    palReturnFocus = document.activeElement;
    palOpen = true;
    $('palette').hidden = false;
    document.body.classList.add('pal-open');
    const input = $('paletteInput');
    input.value = query || '';
    palIndex = 0;
    palItems = await palResults(input.value);
    palRender();
    input.focus();
  }

  async function palUpdate(query) {
    palIndex = 0;
    palItems = await palResults(query);
    if (!palOpen) return;
    palRender();
  }

  if ($('openPalette')) {
    $('openPalette').addEventListener('click', function () { S.settle(palOpenWith(''), 'opening the palette'); });
  }
  if ($('themeToggle')) {
    $('themeToggle').addEventListener('click', function () {
      if (S.theme) S.theme.toggle();
      syncThemeButton();
    });
  }
  if ($('palette')) {
    $('palette').addEventListener('mousedown', function (e) {
      if (e.target === $('palette')) palClose();
    });
    $('paletteInput').addEventListener('input', function (e) { S.settle(palUpdate(e.target.value), 'updating the palette'); });
    $('paletteInput').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (palItems.length) { palIndex = (palIndex + 1) % palItems.length; palRender(); } return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (palItems.length) { palIndex = (palIndex - 1 + palItems.length) % palItems.length; palRender(); } return; }
      if (e.key === 'Enter') { e.preventDefault(); palRun(palIndex); return; }
      if (e.key === 'Escape') { e.preventDefault(); palClose(); return; }
      if (e.key === 'Tab') { e.preventDefault(); }
    });
  }
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (palOpen) palClose(); else S.settle(palOpenWith(''), 'opening the palette');
    }
  });
  syncThemeButton();

  syncClearButtons();

  /* A save in another tab, an import, or the sorter filing a bookmark all
     change the numbers above the list, so listen for them instead of trusting
     the numbers from when the page opened. */
  if (hasApi && S.api.bookmarks) {
    ['onCreated', 'onRemoved', 'onChanged', 'onMoved', 'onChildrenReordered', 'onImportEnded'].forEach(function (name) {
      const ev = S.api.bookmarks[name];
      if (ev && typeof ev.addListener === 'function') ev.addListener(function () { refreshStats(); });
    });
  }
  if (hasApi && S.api.runtime && S.api.runtime.onMessage) {
    S.api.runtime.onMessage.addListener(function (msg) {
      if (msg && msg.type === 'stateChanged') { docsCache = null; refreshStats(); }
    });
  }

  S.settle(loadIndexNote(), 'counting indexed pages');
  S.settle(loadFolders(), 'reading your folders');
  const ready = Promise.all([loadTags(), loadSearches(), loadNotes()]);
  S.settle(ready.then(function () {
    paintTagFilter();
    paintSearches();
    return route();
  }), 'showing the first view');
})();
