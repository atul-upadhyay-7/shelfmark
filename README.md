# Shelfmark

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
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): setup, file map, debugging.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the worker, the pages and the
  storage fit together.
- [CHANGELOG.md](CHANGELOG.md): what changed and when.
