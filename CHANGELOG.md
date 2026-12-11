# Changelog

All notable changes to Shelfmark are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
