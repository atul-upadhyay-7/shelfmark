# Development

Shelfmark is plain JavaScript. There is no build step, no bundler and no
dependencies, and that is deliberate: what you edit is what the browser runs.

## What you need

- Node.js 20 or newer (only to run the tests and the manifest check).
- Chrome, Edge or Brave for the Chromium side. Firefox if you are touching the
  Firefox manifest.

## Load it in Chrome, Edge or Brave

1. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
2. Turn on Developer mode.
3. Choose **Load unpacked** and pick the folder you cloned.
4. After an edit, press the reload button on the Shelfmark card. Changes to
   `background.js` or anything in `lib/` need that reload; changes to
   `popup.html`, `manager.html` or `options.html` need the page reopened.

## Load it in Firefox

Firefox runs an event page instead of a service worker, so it needs
`manifest.firefox.json`:

1. Copy it over `manifest.json` (`cp manifest.firefox.json manifest.json`).
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and pick `manifest.json`.
4. Before you commit, put the Chromium manifest back (`git checkout manifest.json`).
   Committing the Firefox manifest as `manifest.json` would break the Chromium build.

Temporary add-ons disappear when Firefox closes. That is normal for development.

## Run the checks

```
npm test                 # the unit tests in tests/
npm run check:manifests  # both manifests parse, versions match, referenced files exist
npm run verify           # both of the above
```

`node --test tests/*.test.js` works too if you would rather not use npm at all.

## Where things live

| Path | What it is |
| --- | --- |
| `background.js` | The worker: bookmark events, page indexing, the daily digest alarm, and the messages the UI sends it |
| `lib/compat.js` | One API handle for `chrome.*` and `browser.*`, plus `S.p()` which turns callback-style calls into promises |
| `lib/tree.js` | Finds the right root folder and walks the bookmark tree |
| `lib/classify.js` | The sorting rules (`DEFAULT_RULES`) that pick a folder for a bookmark |
| `lib/extract.js` | Turns a fetched page into plain text |
| `lib/search.js` | Ranking for the search box |
| `lib/remind.js` | Picks which forgotten bookmarks to nudge you about |
| `lib/forgotten.js` | The live forgotten list, shared by the worker and the manager page |
| `lib/store.js` | IndexedDB wrapper for the page-text index |
| `popup.html/.js` | The toolbar popup |
| `manager.html/.js` | The full-page bookmark manager |
| `options.html/.js` | Settings and the sorting rules editor |
| `demo-data.js` | Fake bookmarks and pages so the UI can be opened without a real profile |

`docs/ARCHITECTURE.md` explains how those pieces talk to each other.

## Debugging

- **Worker console:** `chrome://extensions`, find Shelfmark, click the
  "service worker" link. That is where bookmark events and indexing errors show up.
- **Page-text index:** DevTools, Application tab, IndexedDB, database `shelfmark`,
  store `pages`. One row per indexed URL, keyed by URL.
- **Settings and reminder state:** DevTools, Application tab, Extension storage,
  `chrome.storage.local`. The worker keeps `settings` and `meta` there.
- **UI without a real browser:** open `manager.html` with `demo-data.js` loaded to
  see the layout with sample data.
- **"Illegal invocation":** a `chrome.*` call was made without its owner object as
  `this`. Call it through `S.p()`, which handles that.

## Style

Match the file you are editing. Two-space indent, single quotes, semicolons,
plain `function` declarations rather than arrow functions in `lib/`. Keep it
dependency-free: a pull request that adds a package to `package.json` needs a
reason in the description.
