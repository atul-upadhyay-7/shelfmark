# Contributing to Shelfmark

Thanks for looking. Shelfmark is a browser extension that sorts your bookmarks,
reminds you about the ones you never opened, and lets you search inside the pages
you saved. Everything stays on your machine.

Bug reports, fixes, docs, tests and rule ideas are all welcome. You do not need
to be a maintainer to open an issue or ask a question.

Two things worth reading before your first pull request: the
[code of conduct](CODE_OF_CONDUCT.md), which is short, and, if you are here
through Winter of Code 2027, the [contributor path](docs/ECWOC-2027.md) that
walks through the whole flow from claiming an issue to getting it merged.

## The four rules

1. **Join the Discord server.** The invite comes with your first assignment, in the
   comment that assigns you the issue.
2. **Do not take another contributor's issue.** If someone else opened it, or is
   already assigned, it is theirs. Open your own issue if you have found something.
3. **To get an issue, comment `/assign`.** The workflow assigns it if it is free and
   you are not already holding two.
4. **To get a pull request merged, explain your approach on the Discord channel
   first.** Post what you plan to change and why, then open the pull request. A
   maintainer reviews it after that. A pull request that arrives without that
   explanation is not a rejection, it just waits until the approach is clear.

## Ways to contribute

| Type | Examples |
| --- | --- |
| Bug reports | A page that sorted into the wrong folder, a reminder that never came, a page that failed to index |
| Code | Fixes, new sorting rules, Firefox behaviour, UI polish |
| Docs | `README.md`, `docs/`, clearer error messages |
| Tests | New cases in `tests/`, edge cases in extraction and ranking |

For anything bigger than a fix, open an issue first and agree on the shape before
you write it. It saves you redoing work.

## Run it

Chrome, Edge or Brave:

1. Open `chrome://extensions` and turn on Developer mode.
2. Choose "Load unpacked" and pick this folder.

Firefox:

1. Copy `manifest.firefox.json` over `manifest.json`.
2. Open `about:debugging`, choose "This Firefox", then "Load Temporary Add-on"
   and pick `manifest.json`.
3. Put the Chromium manifest back with `git checkout manifest.json` before you commit.

`docs/DEVELOPMENT.md` has the longer version, a file map and debugging notes.

## Tests

The sorting rules, text extraction, search ranking, reminder picking and the
Chrome/Firefox API shim are plain JavaScript with no browser dependencies.

```
npm test                 # or: node --test tests/*.test.js
npm run check:manifests  # both manifests parse and point at files that exist
npm run verify           # both
```

Node 20 or newer. All tests should pass before you open a pull request, and CI
runs the same commands on Node 20 and 22.

## Claim an issue before you start

Two issues at a time, per person. That is not distrust: there are a handful of
starter issues and plenty of people arriving for Winter of Code, so one person
sitting on five of them leaves newcomers with nothing to pick.

- Comment `/assign` on its own line to claim an issue. A workflow in
  `.github/workflows/issue-claims.yml` assigns it to you if it is free and you
  are not already holding two.
- Comment `/unassign` to hand an issue back. You do not need permission, and
  nobody will mind. A one-line reason helps the next person.
- If you are blocked, say so on the issue and keep it. Waiting on a review is
  not a reason to lose your claim.
- Maintainers are exempt from the limit.

If you assign yourself from the GitHub interface instead, the same rule still
applies: the workflow releases the extras and says why.

## What to work on

- **Bugs:** open an issue with the page you were on, the browser and version, and
  what you expected to happen. Comment `/assign` on the issue before you start, so
  two people do not write the same patch.
- **New sorting rules:** the rules live in `lib/classify.js` under `DEFAULT_RULES`
  and can also be edited in the settings page. A rule needs a folder name and
  either domains or keywords.
- **Features:** open an issue first so we can agree on the shape.

## Pull requests

- One change per pull request, with the reason in the description.
- Link the issue it closes (`Fixes #12`) when there is one.
- Add or update a test in `tests/` when you change logic in `lib/`.
- Say how you checked the change: the test you added, or the page you loaded it on.
- Keep it dependency-free. The extension has no build step and no npm
  dependencies, and that is deliberate.
- Match the surrounding style: two-space indent, single quotes, semicolons, plain
  `function` declarations in `lib/`.

A maintainer reviews when the checks are green. If a review asks for a change,
push it to the same branch; there is no need to open a second pull request.

## Privacy rules

Shelfmark sends nothing anywhere. Please do not add analytics, telemetry, remote
logging or a server call. The only network request in the codebase is the one
that fetches a page you bookmarked so its text can be indexed locally.

## Where the rules live

- [Architecture](docs/ARCHITECTURE.md): how the worker, pages and storage fit together.
- [Releasing](docs/RELEASING.md): version bump, changelog and zips.
- [Changelog](CHANGELOG.md): what changed and when.

