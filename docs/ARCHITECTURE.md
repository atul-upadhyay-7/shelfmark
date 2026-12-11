# Architecture

Shelfmark is one extension with a single background worker and three pages. It
never talks to a server: the only network request is the fetch of a page you
bookmarked, so its text can be indexed on your machine.

## The pieces

- **Background worker** (`background.js`) listens for bookmark events, files new
  bookmarks into folders, indexes page text, runs the daily digest alarm, and
  answers messages from the pages.
- **Popup** (`popup.html`) shows the next few forgotten bookmarks and a search box.
- **Manager** (`manager.html`) is the full list, with sorting and a search box.
- **Options** (`options.html`) holds settings and the rule editor.

The three pages talk to the worker with `runtime.sendMessage` and never touch
bookmarks or IndexedDB directly, apart from reading the settings they display.

## What happens when you save a bookmark

1. `bookmarks.onCreated` fires. The worker pushes the bookmark onto a small queue
   so a burst of saves cannot overlap.
2. `lib/classify.js` picks a folder from the rules: domain and keyword matches,
   first match wins, with a fallback folder for everything else.
3. `lib/tree.js` finds the "Other bookmarks" root for the browser in use, then
   creates `Auto-sorted/<folder>` under it if it is not there yet, and the
   bookmark is moved in.
4. `lib/extract.js` fetches the page, strips the markup down to text, and
   `lib/store.js` writes `{url, title, addedAt, text}` to IndexedDB.

Nothing is fetched unless `autoOrganize` is on and the page is a normal http(s)
URL. Login-gated pages usually come back as a login form, so they are indexed as
very little text; that is expected.

## Storage

| Where | Key | Holds |
| --- | --- | --- |
| `chrome.storage.local` | `settings` | `autoOrganize`, `remindersEnabled`, `staleDays`, `reminderHour`, `maxPerReminder`, `rules` |
| `chrome.storage.local` | `meta` | Per-bookmark record: `url`, `title`, `dateAdded`, `opened` |
| IndexedDB `shelfmark` | store `pages` | One row per indexed page, keyed by `url`, with an `addedAt` index |

Defaults for settings live in `DEFAULT_SETTINGS` in `background.js`; the built-in
sorting rules live in `DEFAULT_RULES` in `lib/classify.js`.

## Messages

The pages send `{type}` and the worker replies with a plain object:

| Type | Reply |
| --- | --- |
| `getState` | Settings, bookmark and index counts |
| `forgotten` | The forgotten bookmarks the popup shows |
| `reindex` | Re-fetches and re-indexes existing bookmarks |
| `clearIndex` | Empties the page-text index |
| `organizeExisting` | Runs the sorter over bookmarks that are not sorted yet |

## Reminders

`ensureAlarm()` keeps one alarm (`shelfmark-digest`) set for the configured hour.
When it fires, `lib/forgotten.js` lists bookmarks saved at least `staleDays` ago
that have no later visit in history, and the worker shows a notification for the
oldest few. Clicking the notification opens the manager page.

## Compatibility

`lib/compat.js` picks `browser.*` when it exists and `chrome.*` otherwise, and
`S.p()` wraps both styles in a promise. Chromium's storage and namespace objects
throw "Illegal invocation" when a method is called without its owner as `this`,
which is why `S.p()` looks the function up in a map first. Firefox needs
`manifest.firefox.json` (event page, gecko id); everything else is shared.
