# Shelfmark

**New here? Four rules, in order:**

1. Join the Discord server. The invite arrives with your first assignment.
2. Do not take another contributor's issue, ever.
3. To get an issue, comment `/assign` on it. Two at a time is the limit.
4. To get a pull request merged, explain your approach on the Discord channel first. It is reviewed after that.

The detail is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Leaderboard

Merged pull requests first, then closed issues that were assigned to the person,
then commits, so a small, real contribution is not buried under a long tail of
small commits. It is rebuilt from GitHub by `npm run contributors`, which a
scheduled workflow runs every day, so nobody has to keep it current by hand.

<!-- contributors:start -->
<p><a href="https://github.com/atul-upadhyay-7" title="atul-upadhyay-7"><img src="https://avatars.githubusercontent.com/u/157039069?v=4&s=64" width="40" height="40" alt="atul-upadhyay-7"></a> <a href="https://github.com/Vuap12" title="Vuap12"><img src="https://avatars.githubusercontent.com/u/180910092?v=4&s=64" width="40" height="40" alt="Vuap12"></a> <a href="https://github.com/Senthil455" title="Senthil455"><img src="https://avatars.githubusercontent.com/u/181909908?v=4&s=64" width="40" height="40" alt="Senthil455"></a> <a href="https://github.com/Tejoshkumar" title="Tejoshkumar"><img src="https://avatars.githubusercontent.com/u/220753803?v=4&s=64" width="40" height="40" alt="Tejoshkumar"></a></p>

| Contributor | Merged pull requests | Issues closed | Commits | First merged pull request |
| --- | --- | --- | --- | --- |
| [@atul-upadhyay-7](https://github.com/atul-upadhyay-7) | 21 | 0 | 315 | 2026-12-10 |
| [@Vuap12](https://github.com/Vuap12) | 1 | 1 | 3 | 2026-12-29 |
| [@Senthil455](https://github.com/Senthil455) | 1 | 1 | 1 | 2026-12-14 |
| [@Tejoshkumar](https://github.com/Tejoshkumar) | 1 | 1 | 1 | 2026-12-29 |

4 contributors, 24 merged pull requests, 3 issues closed, 320 commits on main. Sorted by merged pull requests, then issues closed.
<!-- contributors:end -->

Want your name here? The [good first issues](../../labels/good%20first%20issue)
are small and self-contained, and `CONTRIBUTING.md` has the rules.


My bookmarks were a graveyard. I saved things with good intentions and never saw
them again, and when I did go looking, the browser only searched titles.

Shelfmark is my attempt to fix that. It is a browser extension that sits on top of
the bookmarks I already have and does three things:

- **Sorts new bookmarks for me.** The moment I save a page it gets filed into a
  topic folder (Dev, Videos, Reading, Shopping and so on) under an "Auto-sorted"
  folder in Other bookmarks. The rules are plain domain and keyword lists that I
  can edit in the settings page.
- **Reminds me what I forgot.** Once a day it checks which saved pages I never
  opened again and nudges me with the oldest few.
- **Lets me search inside the pages, not just the titles.** When I bookmark a
  page, its text is fetched and kept locally in IndexedDB, so I can search for a
  phrase I remember instead of the exact title.

Everything runs locally. No account, no server, nothing leaves the browser.


## Install

Shelfmark is not in a browser store yet. Install it from a release:

**Chrome, Edge or Brave**

1. Download `shelfmark-<version>-chrome.zip` from [Releases](../../releases) and
   unzip it somewhere permanent.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`) and
   turn on Developer mode.
3. Choose "Load unpacked" and pick the unzipped folder.

**Updating an existing Chrome, Edge or Brave install**

1. Get the new Chrome ZIP from [Releases](../../releases). For v0.2.0 and earlier, check Releases manually; those versions do not have an update button.
2. Replace the files inside the existing unpacked Shelfmark folder. Do not move the folder, uninstall Shelfmark, or load a second copy.
3. Open the browser's Extensions page and click Reload on the existing Shelfmark card. Reopen Settings to check the installed version. If Reload is unavailable, restart the browser with the same profile and folder.

From v0.3.0 on, use **Settings → Updates → Check for updates** to find future GitHub ZIPs. It checks on request; it does not install them automatically.

**Firefox**

1. Download `shelfmark-<version>-firefox.zip` from [Releases](../../releases).
   Do not unzip it.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose "Load Temporary Add-on" and pick the zip.

Firefox treats it as a temporary add-on, so it goes away when Firefox closes. A
signed build is in progress; until then that is the Firefox route.

One page on what it does and how to install it:
https://atul-upadhyay-7.github.io/shelfmark/

## Running it

Load it unpacked from `chrome://extensions` (Developer mode on) in Chrome, Edge
or Brave. For Firefox, copy `manifest.firefox.json` over `manifest.json` first
(Firefox wants an event page rather than a service worker), then load it from
`about:debugging`.

## Why the permissions

- `bookmarks`: to read and sort the bookmark tree.
- `alarms` + `notifications`: the daily reminder.
- `storage` + IndexedDB: settings and the local page-text index.
- `history`: to notice when I opened a saved page, so it stops reminding me.
- `<all_urls>`: to fetch the text of pages I bookmark. The fetch goes straight
  from my browser to the site; there is nowhere else for it to go.

## Tests

The core logic (sorting rules, text extraction, search ranking, reminder
picking) is plain JavaScript with no browser dependencies and has real tests:

```
node --test tests/*.test.js
```

## Contributing

Issues and pull requests are welcome. Start with `CONTRIBUTING.md`, and run the
tests with `node --test tests/*.test.js` before opening a pull request.

## License

MIT. See `LICENSE`.

## For contributors

Issues and pull requests are welcome, and you do not need permission to ask a
question.

- [CONTRIBUTING.md](CONTRIBUTING.md): how to run it, what to work on, what a good
  pull request looks like.
- [docs/ECWOC-2027.md](docs/ECWOC-2027.md): the whole path for a Winter of Code
  2027 contributor, from claiming an issue to getting it merged.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md): how people here are expected to treat
  each other, and where to report it when they do not.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): setup, file map, debugging.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the worker, the pages and the
  storage fit together.
- [CHANGELOG.md](CHANGELOG.md): what changed and when.
