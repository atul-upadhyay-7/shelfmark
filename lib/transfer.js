/* Shelfmark transfer: export your shelf as JSON or as a bookmarks file other
   browsers read, and read either one back. Pure, so the round trips can be
   tested without a browser. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { transfer: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  const VERSION = 1;

  function cleanUrl(url) {
    const raw = String(url == null ? '' : url).trim();
    if (!/^(https?|ftp):\/\//i.test(raw)) return '';
    try { return new URL(raw).href; } catch (e) { return ''; }
  }

  // Browser URL serialization normalizes the host, not the path or query.
  function urlKey(url) { return cleanUrl(url); }

  function titleOf(item) {
    const t = String((item && item.title) || '').trim();
    return t || cleanUrl(item && item.url);
  }

  function rows(bookmarks) {
    const out = [];
    const seen = new Set();
    (bookmarks || []).forEach(function (b) {
      const url = cleanUrl(b && b.url);
      if (!url) return;
      const key = urlKey(url);
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        title: titleOf(b),
        url: url,
        dateAdded: Number(b && b.dateAdded) || 0
      });
    });
    return out;
  }

  // A full backup: the bookmarks plus the tags and notes that hang off their ids.
  function toJSON(bookmarks, tags, notes, now) {
    const list = rows(bookmarks);
    const ids = {};
    (bookmarks || []).forEach(function (b) {
      if (b && b.id) ids[b.id] = cleanUrl(b.url);
    });
    const tagOut = [];
    Object.keys(tags || {}).forEach(function (id) {
      const url = ids[id];
      const list2 = (tags[id] || []).filter(Boolean);
      if (url && list2.length) tagOut.push({ url: url, tags: list2 });
    });
    const noteOut = [];
    Object.keys(notes || {}).forEach(function (id) {
      const url = ids[id];
      const text = notes[id] && notes[id].text;
      if (url && text) noteOut.push({ url: url, note: text });
    });
    return JSON.stringify({
      app: 'shelfmark',
      version: VERSION,
      exportedAt: new Date(now || Date.now()).toISOString(),
      bookmarks: list,
      tags: tagOut,
      notes: noteOut
    }, null, 2);
  }

  function fromJSON(text) {
    let data;
    try { data = JSON.parse(String(text || '')); } catch (e) { return { error: 'That file is not JSON.' }; }
    if (!data || typeof data !== 'object') return { error: 'That file is not a backup.' };
    const list = Array.isArray(data) ? data : data.bookmarks;
    if (!Array.isArray(list)) return { error: 'That file has no bookmarks list in it.' };
    const bookmarks = rows(list);
    const tags = [];
    (Array.isArray(data.tags) ? data.tags : []).forEach(function (t) {
      const url = cleanUrl(t && t.url);
      const list2 = (t && Array.isArray(t.tags) ? t.tags : []).filter(Boolean);
      if (url && list2.length) tags.push({ url: url, tags: list2 });
    });
    const notes = [];
    (Array.isArray(data.notes) ? data.notes : []).forEach(function (n) {
      const url = cleanUrl(n && n.url);
      const body = String((n && n.note) || '').trim();
      if (url && body) notes.push({ url: url, note: body });
    });
    return { bookmarks: bookmarks, tags: tags, notes: notes };
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function unescapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#0*39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  // The Netscape bookmarks file every browser can read.
  function toNetscape(bookmarks, now) {
    const list = rows(bookmarks);
    const lines = [
      '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
      '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
      '<TITLE>Bookmarks</TITLE>',
      '<H1>Bookmarks</H1>',
      '<DL><p>'
    ];
    const stamp = Math.floor((now || Date.now()) / 1000);
    list.forEach(function (b) {
      const added = b.dateAdded ? Math.floor(b.dateAdded / 1000) : stamp;
      lines.push('    <DT><A HREF="' + escapeHtml(b.url) + '" ADD_DATE="' + added + '">' + escapeHtml(b.title) + '</A>');
    });
    lines.push('</DL><p>');
    return lines.join('\n') + '\n';
  }

  // Folder structure is flattened on purpose: Shelfmark sorts into its own
  // topics, so the folder a bookmark came from would be thrown away anyway.
  function fromNetscape(text) {
    const src = String(text || '');
    const found = [];
    const re = /<a\s[^>]*href\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(src)) !== null) {
      const url = cleanUrl(unescapeHtml(m[1]));
      if (!url) continue;
      const addedMatch = /add_date\s*=\s*"(\d+)"/i.exec(m[0]);
      found.push({
        title: unescapeHtml(m[2].replace(/<[^>]*>/g, '')).trim() || url,
        url: url,
        dateAdded: addedMatch ? Number(addedMatch[1]) * 1000 : 0
      });
    }
    if (!found.length) return { error: 'No bookmarks found in that file.' };
    return { bookmarks: rows(found), tags: [], notes: [] };
  }

  return {
    VERSION: VERSION,
    urlKey: urlKey,
    rows: rows,
    toJSON: toJSON,
    fromJSON: fromJSON,
    toNetscape: toNetscape,
    fromNetscape: fromNetscape,
    escapeHtml: escapeHtml,
    unescapeHtml: unescapeHtml
  };
});
