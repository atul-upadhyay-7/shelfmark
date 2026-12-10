# Contributing to Shelfmark

Thanks for looking. Shelfmark is a browser extension that sorts your bookmarks,
reminds you about the ones you never opened, and lets you search inside the pages
you saved. Everything stays on your machine.

## Run it

Chrome, Edge or Brave:

1. Open `chrome://extensions` and turn on Developer mode.
2. Choose "Load unpacked" and pick this folder.

Firefox:

1. Copy `manifest.firefox.json` over `manifest.json`.
2. Open `about:debugging`, choose "This Firefox", then "Load Temporary Add-on"
   and pick `manifest.json`.

## Tests

The sorting rules, text extraction, search ranking and reminder picking are
plain JavaScript with no browser dependencies.

```
node --test tests/*.test.js
```

Node 18 or newer. All tests should pass before you open a pull request.

## What to work on

- Bugs: open an issue with the page you were on, the browser and version, and
  what you expected to happen.
- New sorting rules: the rules live in `lib/classify.js` under `DEFAULT_RULES`
  and can also be edited in the settings page. A rule needs a folder name and
  either domains or keywords.
- Features: open an issue first so we can agree on the shape before you write it.

## Pull requests

- One change per pull request, with the reason in the description.
- Add or update a test in `tests/` when you change logic in `lib/`.
- Keep it dependency-free. The extension has no build step and no npm
  dependencies, and that is deliberate.
- Run the tests before you push.

## Privacy

Shelfmark sends nothing anywhere. Please do not add analytics, telemetry, remote
logging or a server call. The only network request in the codebase is the one
that fetches a page you bookmarked so its text can be indexed locally.
