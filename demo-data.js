/* Demo data so the UI can be previewed (and screenshotted) without browser APIs. */
window.ShelfmarkDemo = {
  bookmarks: [
    { id: 'd1', url: 'https://github.com/garrytan/gstack', title: 'garrytan/gstack: my Claude Code setup', dateAdded: Date.now() - 21 * 86400000 },
    { id: 'd2', url: 'https://zektek.com/shelved/', title: 'Shelved - Revisit forgotten bookmarks', dateAdded: Date.now() - 34 * 86400000 },
    { id: 'd3', url: 'https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/bookmarks', title: 'bookmarks - Mozilla | MDN', dateAdded: Date.now() - 9 * 86400000 },
    { id: 'd4', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'Build a Chrome extension in 20 minutes', dateAdded: Date.now() - 47 * 86400000 },
    { id: 'd5', url: 'https://karakeep.app', title: 'Karakeep - the bookmark-everything app', dateAdded: Date.now() - 63 * 86400000 }
  ],
  pages: [
    { url: 'https://github.com/garrytan/gstack', title: 'garrytan/gstack', addedAt: Date.now() - 21 * 86400000, text: 'gstack is an opinionated pack of slash commands for Claude Code. It includes office hours, code review, QA with a real browser, security audits and release automation. MIT licensed and completely free to use.' },
    { url: 'https://karakeep.app', title: 'Karakeep', addedAt: Date.now() - 63 * 86400000, text: 'Karakeep is a self-hosted bookmark-everything app with AI tagging. It supports local models through Ollama for auto-tagging and full-text search of your saved pages.' },
    { url: 'https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/bookmarks', title: 'bookmarks - MDN', addedAt: Date.now() - 9 * 86400000, text: 'The bookmarks API lets an extension create, read, update and organize bookmarks. The onCreated event fires when a bookmark or folder is created, and bookmarks.move changes its parent folder.' }
  ],
  topics: [
    { folder: 'Dev & Code', items: ['garrytan/gstack', 'bookmarks - Mozilla | MDN', 'webextension-polyfill'] },
    { folder: 'Videos', items: ['Build a Chrome extension in 20 minutes'] },
    { folder: 'News & Reading', items: ['Shelved - Revisit forgotten bookmarks', 'Karakeep - the bookmark-everything app'] }
  ]
};
