/* Shelfmark extract: turn page HTML into plain searchable text. Pure, testable. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { extract: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MAX_LEN = 80000; // chars kept per page

  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '-', ndash: '-', hellip: '...', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"' };

  function decodeEntities(s) {
    return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, function (m, ent) {
      if (ent[0] === '#') {
        const n = ent[1] === 'x' || ent[1] === 'X'
          ? parseInt(ent.slice(2), 16)
          : parseInt(ent.slice(1), 10);
        if (isNaN(n)) return m;
        try { return String.fromCodePoint(n); } catch (e) { return m; }
      }
      const v = NAMED[ent.toLowerCase()];
      return v === undefined ? m : v;
    });
  }

  function htmlToText(html) {
    if (!html) return '';
    let s = String(html);
    s = s.replace(/<head[\s\S]*?<\/head\s*>/gi, ' ');
    s = s.replace(/<script[\s\S]*?<\/script\s*>/gi, ' ');
    s = s.replace(/<style[\s\S]*?<\/style\s*>/gi, ' ');
    s = s.replace(/<noscript[\s\S]*?<\/noscript\s*>/gi, ' ');
    s = s.replace(/<template[\s\S]*?<\/template\s*>/gi, ' ');
    s = s.replace(/<!--[\s\S]*?-->/g, ' ');
    s = s.replace(/<svg[\s\S]*?<\/svg\s*>/gi, ' ');
    s = s.replace(/<\/(p|div|li|h[1-6]|tr|section|article|br|ul|ol|table|blockquote|pre|header|footer|nav)\s*>/gi, '\n');
    s = s.replace(/<br\s*\/?>/gi, '\n');
    s = s.replace(/<[^>]+>/g, ' ');
    s = decodeEntities(s);
    s = s.replace(/[ \t\f\v]+/g, ' ');
    s = s.replace(/ *\n */g, '\n');
    s = s.replace(/\n{3,}/g, '\n\n');
    s = s.trim();
    if (s.length > MAX_LEN) s = s.slice(0, MAX_LEN);
    return s;
  }

  function pageTitle(html) {
    const m = /<title[^>]*>([\s\S]*?)<\/title\s*>/i.exec(String(html || ''));
    return m ? decodeEntities(m[1].replace(/\s+/g, ' ').trim()) : '';
  }

  return { htmlToText: htmlToText, pageTitle: pageTitle, MAX_LEN: MAX_LEN };
});
