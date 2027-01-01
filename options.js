(function () {
  const S = window.Shelfmark;
  const hasApi = S.hasApi;
  const $ = function (id) { return document.getElementById(id); };

  let rules = JSON.parse(JSON.stringify(S.classify.DEFAULT_RULES));

  function renderRules() {
    const tbody = document.querySelector('#rulesTable tbody');
    tbody.innerHTML = '';
    if (!rules.length) {
      const tr = document.createElement('tr');
      tr.className = 'tablerow-empty';
      tr.innerHTML = '<td colspan="4">No rules yet. Add one, or reset to the defaults.</td>';
      tbody.appendChild(tr);
      return;
    }
    rules.forEach(function (r, i) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td data-label="Folder"><input type="text" data-f="folder" value="" aria-label="Folder for rule ' + (i + 1) + '"></td>' +
        '<td data-label="Domains"><input type="text" data-f="domains" placeholder="github.com, gitlab.com" aria-label="Domains for rule ' + (i + 1) + '"></td>' +
        '<td data-label="Keywords"><input type="text" data-f="keywords" placeholder="api docs, sdk" aria-label="Keywords for rule ' + (i + 1) + '"></td>' +
        '<td><button class="delRule" type="button" title="Delete rule" aria-label="Delete rule ' + (i + 1) + '">&times;</button></td>';
      tr.querySelector('[data-f="folder"]').value = r.folder;
      tr.querySelector('[data-f="domains"]').value = (r.domains || []).join(', ');
      tr.querySelector('[data-f="keywords"]').value = (r.keywords || []).join(', ');
      tr.querySelectorAll('input').forEach(function (inp) {
        inp.addEventListener('input', function () {
          const f = inp.getAttribute('data-f');
          if (f === 'folder') rules[i].folder = inp.value;
          else rules[i][f] = inp.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
          markDirty();
        });
      });
      tr.querySelector('.delRule').addEventListener('click', function () {
        rules.splice(i, 1);
        renderRules();
        markDirty();
      });
      tbody.appendChild(tr);
    });
  }

  let dirty = false;
  function markDirty() {
    dirty = true;
    $('saveMsg').textContent = '';
    $('save').classList.add('dirty');
  }

  function setVersion() {
    try {
      const v = hasApi ? S.api.runtime.getManifest().version : '0.2.0';
      $('versionChip').textContent = 'v' + v;
    } catch (e) { $('versionChip').textContent = ''; }
  }

  const gecko = hasApi && !!(S.api.runtime.getManifest().browser_specific_settings || {}).gecko;
  if (gecko) {
    $('updateSteps').textContent = 'Download and unzip the new Firefox build into the same folder. For a temporary install, use Reload on the existing Shelfmark entry in about:debugging. Firefox removes temporary extensions on restart; do not rely on a temporary install as your only copy of notes or tags.';
  }

  $('checkUpdate').addEventListener('click', async function () {
    const button = $('checkUpdate');
    const status = $('updateStatus');
    const link = $('updateDownload');
    link.hidden = true;
    link.removeAttribute('href');
    $('releaseLink').href = S.updates.RELEASES;
    if (!hasApi) { status.textContent = 'Load Shelfmark in your browser to check its installed version.'; return; }
    button.disabled = true;
    status.textContent = 'Checking GitHub…';
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 8000);
    try {
      const response = await fetch(S.updates.API, {
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal,
        headers: { accept: 'application/vnd.github+json' }
      });
      if (!response.ok) throw new Error('GitHub did not return a release');
      const update = S.updates.inspect(S.api.runtime.getManifest().version, await response.json(), gecko ? 'firefox' : 'chrome');
      if (update.order < 0) status.textContent = 'You have a newer build than the latest GitHub release (v' + update.version + ').';
      else if (!update.order) status.textContent = 'You are up to date (v' + update.version + ').';
      else {
        $('releaseLink').href = update.releaseUrl;
        status.textContent = 'v' + update.version + ' is available. ' + (update.download ? 'Follow the steps below to install it.' : 'The ZIP for this browser is not available yet.');
        if (update.download) { link.href = update.download; link.hidden = false; }
      }
    } catch (e) {
      status.textContent = 'Could not check for updates. Try again later or open GitHub releases.';
    } finally {
      clearTimeout(timer);
      button.disabled = false;
    }
  });

  async function load() {
    let s = {};
    if (hasApi) {
      try { s = (await S.p(S.api.storage.local.get, 'settings')).settings || {}; } catch (e) {}
    }
    $('autoOrganize').checked = s.autoOrganize !== false;
    $('popupOnSave').checked = s.popupOnSave !== false;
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
    rules.push({ folder: '', domains: [], keywords: [] });
    renderRules();
    markDirty();
    const rows = document.querySelectorAll('#rulesTable tbody tr');
    const last = rows[rows.length - 1];
    if (last) {
      const first = last.querySelector('input');
      if (first) first.focus();
    }
  });
  $('resetRules').addEventListener('click', function () {
    if (!window.confirm('Put back the default sorting rules? Your own rules are replaced.')) return;
    rules = JSON.parse(JSON.stringify(S.classify.DEFAULT_RULES));
    renderRules();
    markDirty();
  });

  async function save() {
    const settings = {
      autoOrganize: $('autoOrganize').checked,
      popupOnSave: $('popupOnSave').checked,
      remindersEnabled: $('remindersEnabled').checked,
      staleDays: S.remind.clampSetting($('staleDays').value, 1, 365, 14),
      reminderHour: S.remind.clampSetting($('reminderHour').value, 0, 23, 0),
      maxPerReminder: S.remind.clampSetting($('maxPerReminder').value, 1, 10, 5),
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
    dirty = false;
    $('save').classList.remove('dirty');
    setTimeout(function () { if (!dirty) $('saveMsg').textContent = ''; }, 2600);
  }

  $('save').addEventListener('click', save);

  document.addEventListener('keydown', function (e) {
    if ((e.key === 's' || e.key === 'S') && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      S.settle(save(), 'saving settings');
    }
  });

  document.querySelectorAll('input[type="checkbox"]').forEach(function (c) {
    c.addEventListener('change', markDirty);
  });
  document.querySelectorAll('input[type="number"]').forEach(function (n) {
    n.addEventListener('input', markDirty);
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

  setVersion();
  S.settle(load(), 'loading settings');
})();
