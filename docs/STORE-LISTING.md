# Store listing copy

Text to paste into the Chrome Web Store, the Edge Add-ons store and addons.mozilla.org.
Character limits are the store's own, checked before writing each field.

## Name

`Shelfmark: sort and search your bookmarks`

Chrome allows 45 characters, Mozilla 50. This is 41.

## Short summary

`Files your bookmarks into topic folders, reminds you about pages you never opened, and searches inside the pages you saved. Everything stays on your machine.`

Chrome allows 132 characters for its short description, so the whole paragraph
does not fit there at 157 characters. Paste the first sentence, which is 123
characters and fits, and use the whole paragraph for Mozilla's summary field,
which allows 250.

First sentence alone: `Files your bookmarks into topic folders, reminds you about pages you never opened, and searches inside the pages you saved.`

## Detailed description

```
Your bookmarks are where pages go to be forgotten. Shelfmark is a small
extension that keeps them useful.

It files a new bookmark into a topic folder as you save it, from a rule list you
can edit: recipes, papers, tools, whatever your reading actually looks like.
Pages that do not match a rule are filed by site, so nothing is left in a heap.

It reminds you about the pages you saved and never opened. Once a day, at most,
it tells you how many are waiting. If you open one, it stops mentioning it.

It searches inside the pages you saved, not just their titles. Save a page about
a pasta sauce, search for "fennel" three months later, and find it.

What it does not do: no account, no sync service, no telemetry, no analytics, no
network calls of its own. The page text it indexes is stored in your browser's
own storage, on your device. Uninstalling removes it.

Built for people who read a lot and save more.
```

## Category

- Chrome Web Store: **Productivity** (alternatives: Functionality & UI)
- Edge Add-ons: **Productivity**
- addons.mozilla.org: **Bookmarks**

## Search terms (Edge, up to seven)

`bookmarks`, `bookmark manager`, `bookmark search`, `full text search`,
`bookmark organizer`, `tab clutter`, `reading list`

## What the listing needs that is not text

- Screenshots at 1280x800: the manager with a real library, the search view with a
  query typed, and the save popup. Store screenshots are not in the repository
  yet; create a `docs/store/` folder for them when they are taken.
- Extension logo, 128x128 already in the package; Edge additionally wants 300x300.
- Privacy policy URL: `https://atul-upadhyay-7.github.io/shelfmark/privacy.html`.
- A contact email the store can use for review questions. This is his to choose;
  nothing is invented here.

## What the listing must not claim

- No "AI", no "smart" or "intelligent" sorting. The sorting is a rule list and
  saying otherwise is the kind of claim a review turns down.
- No promise about sync, cross-device anything, or a mobile app. None exists.
- No numbers about users, ratings or popularity.
