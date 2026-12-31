# Changelog

All notable changes to Shelfmark are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Internationalisation: manager and popup strings now go through a single
  `chrome.i18n` lookup (`lib/i18n.js`) with English fallback, the manifests
  use `__MSG_` name/description with `default_locale: en`, and Arabic (`ar`)
  ships as the first translation.

## [0.3.0] - 2026-12-15

### Added

- A command palette, dark mode, and layouts that work at narrow widths.
- Duplicate suggestions; bulk move and removal on Forgotten saves; local tags and notes; and saved searches.
- JSON and browser-bookmark HTML import/export, plus Insights for save ages, sites, and topic counts.
- An on-demand update check in Settings for GitHub ZIP releases. Existing unpacked installs need one manual in-place upgrade before the check appears.


- The extension now records every page it could not index, with the reason and
  when it happened, and the manager names them instead of only counting the
  successes. "Index my saved pages now" retries those pages with a 45 second
  deadline rather than the 15 seconds that already failed.
- A code of conduct, and a contributor path for Winter of Code 2027 that walks
  through claiming an issue to getting a pull request merged.
- Store listing copy for Chrome, Edge and Firefox in `docs/STORE-LISTING.md`.

### Changed

- Issues and pull requests are labelled by type as well as by Winter of Code:
  bug, enhancement, documentation, tests, refactor, accessibility, and the two
  path labels for workflow and dependency changes. An issue is labelled when it
  is created; a pull request when it is merged, worked out from the boxes ticked
  and the files it touched.
- A promise nobody awaits is no longer left to fail silently. Page loaders and
  background handlers report the failure instead of leaving a panel blank.
- Two sorts use a locale-aware comparator, so folder and file order is stable.

## [0.2.0] - 2026-12-14

### Added

- A popup that opens when you save a bookmark. It shows the page, the folder it
  was filed into, and three actions: Open page, Undo sort, Rules. It stays shut
  for folder creation, bulk imports and restored bookmarks, two quick saves do
  not stack windows, and a save older than ten minutes does not reopen on browser
  start. There is a "When you save" toggle in Settings.
- The manager is a card grid instead of a list: a tinted monogram per bookmark,
  the hostname, an age chip, and Open, Done and Remove. Above it, a sticky stat
  strip, an age filter (All / 30+ / 90+), and a text filter.
- A Topics page where each folder lists every bookmark it holds, in a scrollable
  panel, instead of "and N more".
- A phone layout: one column, a 2x2 stat block, and a fixed bottom bar.

### Fixed

- "Sort my existing bookmarks now" stopped partway through a large library. The
  run read the whole bookmark tree, then each bookmark node, then that node's
  children, once per bookmark: roughly 1,400 round trips on a 477-bookmark tree,
  which died at 65. It now reads the tree once per run, and reports what it did:
  moved, already sorted, unmatched, failed, and a count per folder.
- Bookmarks no rule could classify get a second pass that files them by site, so
  a bulk sort leaves nothing behind.

### Changed

- The tests cover the popup-on-save decision, 41 in total.

## [0.1.0] - 2026-12-10

### Added

- Automatic sorting: new bookmarks are filed into topic folders under an
  "Auto-sorted" folder, using rules you can edit in the settings page.
- Daily reminders for bookmarks you saved and never opened again.
- Full-text search inside saved pages, indexed locally in IndexedDB.
- Firefox support through `manifest.firefox.json`.
- MIT licence, contribution guide, CI workflow, issue and pull request templates.
- Unit tests for sorting, extraction, search ranking, reminders and the bookmark tree.

### Fixed

- Sorting, settings and the reminder no longer fail in Chrome when storage and
  bookmark calls are made without their owner object as `this`.
