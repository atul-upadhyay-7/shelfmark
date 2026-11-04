(function () {
  const S = window.Shelfmark;
  const hasApi = S.hasApi;
  const $ = function (id) { return document.getElementById(id); };

  let rules = JSON.parse(JSON.stringify(S.classify.DEFAULT_RULES));

  function renderRules() {
    const tbody = document.querySelector('#rulesTable tbody');
    tbody.innerHTML = '';
    rules.forEach(function (r, i) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td><input type="text" data-f="folder" value=""></td>' +
        '<td><input type="text" data-f="domains" placeholder="github.com, gitlab.com"></td>' +
        '<td><input type="text" data-f="keywords" placeholder="api docs, sdk"></td>' +
        '<td><button class="delRule" title="Delete rule">&times;</button></td>';
      tr.querySelector('[data-f="folder"]').value = r.folder;
      tr.querySelector('[data-f="domains"]').value = (r.domains || []).join(', ');
      tr.querySelector('[data-f="keywords"]').value = (r.keywords || []).join(', ');
      tr.querySelectorAll('input').forEach(function (inp) {
        inp.addEventListener('input', function () {
          const f = inp.getAttribute('data-f');
          if (f === 'folder') rules[i].folder = inp.value;
          else rules[i][f] = inp.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        });
      });
      tr.querySelector('.delRule').addEventListener('click', function () {
        rules.splice(i, 1);
        renderRules();
      });
      tbody.appendChild(tr);
    });
  }

  async function load() {
    let s = {};
    if (hasApi) {
      try { s = (await S.p(S.api.storage.local.get, 'settings')).settings || {}; } catch (e) {}
    }
    $('autoOrganize').checked = s.autoOrganize !== false;
    $('remindersEnabled').checked = s.remindersEnabled !== false;
    $('staleDays').value = s.staleDays == null ? 14 : s.staleDays;
    $('reminderHour').value = s.reminderHour == null ? 9 : s.reminderHour;
    $('maxPerReminder').value = s.maxPerReminder == null ? 5 : s.maxPerReminder;
    if (Array.isArray(s.rules) && s.rules.length) rules = s.rules;
    renderRules();
    if (hasApi) {
      try {
        const res = await S.p(S.api.runtime.sendMessage, { type: 'getState' });
        $('indexStatus').textContent = res.indexed + ' of ' + res.totalBookmarks + ' bookmarks have their page text saved locally.';
      } catch (e) {}
    } else {
      $('indexStatus').textContent = '3 of 5 bookmarks have their page text saved locally.';
    }
  }

  $('addRule').addEventListener('click', function () {
    rules.push({ folder: 'New folder', domains: [], keywords: [] });
    renderRules();
  });
  $('resetRules').addEventListener('click', function () {
    rules = JSON.parse(JSON.stringify(S.classify.DEFAULT_RULES));
    renderRules();
  });

  $('save').addEventListener('click', async function () {
    const settings = {
      autoOrganize: $('autoOrganize').checked,
      remindersEnabled: $('remindersEnabled').checked,
      staleDays: parseInt($('staleDays').value, 10) || 14,
      reminderHour: Math.min(23, Math.max(0, parseInt($('reminderHour').value, 10) || 0)),
      maxPerReminder: parseInt($('maxPerReminder').value, 10) || 5,
      rules: rules.filter(function (r) { return r.folder && ((r.domains && r.domains.length) || (r.keywords && r.keywords.length)); })
    };
    if (hasApi) {
      try {
        await S.p(S.api.storage.local.set, { settings: settings });
        $('saveMsg').textContent = 'Saved.';
      } catch (e) { $('saveMsg').textContent = 'Save failed: ' + e.message; }
    } else {
      $('saveMsg').textContent = 'Saved (preview mode).';
    }
    setTimeout(function () { $('saveMsg').textContent = ''; }, 2500);
  });

  $('reindex').addEventListener('click', async function () {
    if (!hasApi) { $('indexStatus').textContent = 'Needs the extension loaded in a browser.'; return; }
    $('indexStatus').textContent = 'Indexing… this can take a few minutes on a big bookmark library.';
    try {
      const res = await S.p(S.api.runtime.sendMessage, { type: 'reindex' });
      $('indexStatus').textContent = 'Done: fetched text for ' + res.indexed + ' new pages (' + res.done + ' bookmarks checked).';
    } catch (e) { $('indexStatus').textContent = 'Indexing failed: ' + e.message; }
  });

  $('clearIndex').addEventListener('click', async function () {
    if (!window.confirm('Delete all saved page text? Bookmarks themselves are not touched.')) return;
    if (hasApi) {
      await S.p(S.api.runtime.sendMessage, { type: 'clearIndex' }).catch(function () {});
      $('indexStatus').textContent = 'Index cleared.';
    }
  });

  load();
})();
