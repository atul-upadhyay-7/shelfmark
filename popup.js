(function () {
  const S = window.Shelfmark;
  const hasApi = S.hasApi;

  const $ = function (id) { return document.getElementById(id); };
  const q = $('q'), results = $('results'), hint = $('searchHint');
  const forgottenList = $('forgotten'), stats = $('stats');

  function openUrl(url) {
    if (hasApi) { S.api.tabs.create({ url: url }); }
    else { window.open(url, '_blank'); }
  }

  function renderResults(items) {
    results.innerHTML = '';
    if (!items.length) { results.hidden = true; hint.hidden = q.value.trim() === ''; return; }
    items.slice(0, 8).forEach(function (b) {
      const li = document.createElement('li');
      const t = document.createElement('span'); t.className = 't'; t.textContent = b.title || b.url;
      const u = document.createElement('span'); u.className = 'u'; u.textContent = b.url;
      li.appendChild(t); li.appendChild(u);
      li.addEventListener('click', function () { openUrl(b.url); });
      results.appendChild(li);
    });
    results.hidden = false;
    hint.hidden = false;
  }

  let debounce = null;
  q.addEventListener('input', function () {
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
    }, 180);
  });

  q.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && q.value.trim()) {
      openManager('search', q.value.trim());
    }
  });

  function openManager(view, query) {
    const base = hasApi ? S.api.runtime.getURL('manager.html') : 'manager.html';
    let url = base + '#' + view;
    if (query) url += '?q=' + encodeURIComponent(query);
    openUrl(url);
  }

  async function loadForgotten() {
    let items = [];
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'forgotten' });
        items = (res && res.forgotten) || [];
      } catch (e) { items = []; }
    } else {
      items = window.ShelfmarkDemo.bookmarks.slice(0, 3);
    }
    forgottenList.innerHTML = '';
    if (!items.length) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="muted">Nothing forgotten. Nice.</span>';
      forgottenList.appendChild(li);
      return;
    }
    items.slice(0, 3).forEach(function (b) {
      const li = document.createElement('li');
      const t = document.createElement('span'); t.className = 't'; t.textContent = b.title || b.url;
      const age = document.createElement('span'); age.className = 'age';
      age.textContent = S.remind.ageLabel(b.dateAdded);
      li.appendChild(t); li.appendChild(age);
      li.addEventListener('click', function () {
        if (hasApi) S.p(S.api.runtime.sendMessage, { type: 'forgotten' }).catch(function () {});
        openUrl(b.url);
      });
      forgottenList.appendChild(li);
    });
  }

  async function loadStats() {
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'getState' });
        if (res && !res.error) {
          stats.textContent = res.indexed + ' of ' + res.totalBookmarks + ' pages indexed · Auto-sort ' + (res.settings.autoOrganize ? 'on' : 'off');
          return;
        }
      } catch (e) {}
    }
    stats.textContent = '3 of 5 pages indexed · Auto-sort on';
  }

  $('gear').addEventListener('click', function () {
    if (hasApi) { S.api.runtime.openOptionsPage(); }
    else { openUrl('options.html'); }
  });
  $('openManager').addEventListener('click', function () { openManager('forgotten'); });

  loadForgotten();
  loadStats();
})();
