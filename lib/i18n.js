/* Shelfmark i18n: the single lookup for user-facing strings.
   In the extension this delegates to chrome.i18n.getMessage, which resolves
   _locales/<locale>/messages.json and falls back to default_locale (en).
   Outside the extension (demo pages, tests) it falls back to the English
   catalogue below, which mirrors _locales/en/messages.json; a test keeps
   the two in sync. Substitutions are positional, matching the $1..$n
   placeholder contents declared in messages.json. */
(function (root, factory) {
  const out = factory(root);
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { i18n: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const EN = {
  "appName": "Shelfmark",
  "appDescription": "Sorts new bookmarks into topic folders, reminds you about pages you never opened, and searches inside them. All local.",
  "settings": "Settings",
  "filedOnSave": "Filed on save",
  "saved": "Saved",
  "openPage": "Open page",
  "undoSort": "Undo sort",
  "rules": "Rules",
  "searchTitlesLinks": "Search titles and links",
  "searchBookmarks": "Search bookmarks",
  "clearSearch": "Clear the search",
  "searchHint": "Press Enter to search inside saved pages",
  "matchingBookmarks": "Matching bookmarks",
  "revisitBookmark": "Revisit a bookmark",
  "openManager": "Open bookmark manager →",
  "filedInto": "Filed into Auto-sorted / ",
  "leftWhereSaved": "Left where you saved it",
  "backOriginalFolder": "Back in its original folder",
  "sortUndone": "Sort undone",
  "nothingForgottenPopup": "Nothing forgotten. Every saved page has been opened.",
  "openItem": "Open $TITLE$",
  "popupStats": "$INDEXED$ of $TOTAL$ pages searchable · Auto-sort $STATE$",
  "on": "on",
  "off": "off",
  "skipToBookmarks": "Skip to your bookmarks",
  "views": "Views",
  "library": "Library",
  "forgotten": "Forgotten",
  "searchPages": "Search pages",
  "topics": "Topics",
  "topic": "topic",
  "manage": "Manage",
  "duplicates": "Duplicates",
  "transfer": "Transfer",
  "insights": "Insights",
  "sideHint": "/ to search · ↑↓ to move",
  "findBookmarkCommand": "Find a bookmark or command",
  "switchLightDark": "Switch between light and dark",
  "lightOrDark": "Light or dark",
  "statSaved": "saved",
  "statSearchable": "searchable",
  "statForgotten": "forgotten",
  "rediscover": "Rediscover your bookmarks",
  "rediscoverSub": "Saved pages you haven’t returned to yet, oldest first.",
  "filterByAge": "Filter by age",
  "all": "All",
  "days30": "30+ days",
  "days90": "90+ days",
  "selectAll": "Select all",
  "filterTitleSite": "Filter by title or site",
  "filterSavedPages": "Filter saved pages",
  "clearFilter": "Clear the filter",
  "selectedBookmarks": "Selected bookmarks",
  "folderToMove": "Folder to move the selected bookmarks into",
  "move": "Move",
  "remove": "Remove",
  "clear": "Clear",
  "removeThem": "Remove them",
  "keepThem": "Keep them",
  "filterByTag": "Filter by tag",
  "insightsSub": "What the shelf is made of, worked out from your own bookmarks.",
  "howOldSaves": "How old the saves are",
  "sitesSaveMost": "Sites you save most",
  "importExport": "Import and export",
  "transferSub": "Export your bookmarks to a file or bring them in from another browser. The file is read on this device. Shelfmark may fetch imported pages for search.",
  "export": "Export",
  "exportSub": "JSON includes bookmarks, tags and notes. HTML exports bookmarks only for use in other browsers. Both formats export one row per address without folders.",
  "exportJson": "Export as JSON",
  "exportHtml": "Export as HTML",
  "import": "Import",
  "importSub": "Import a Shelfmark JSON backup or a bookmarks HTML file. Existing addresses are not added again. JSON combines tags and only fills blank notes.",
  "chooseBookmarksFile": "Choose a bookmarks file",
  "searchInsidePages": "Search inside pages",
  "searchSub": "Searches the actual text of pages you saved, not just titles.",
  "searchPlaceholder": "Try a phrase you remember from the page",
  "searchInsideSaved": "Search inside saved pages",
  "saveThisSearch": "Save this search",
  "savedSearches": "Saved searches",
  "topicsSub": "New bookmarks are sorted here automatically, inside an “Auto-sorted” folder in Other bookmarks.",
  "sortExistingNow": "Sort my existing bookmarks now",
  "sortRestBySite": "Sort the rest by site",
  "duplicatesSub": "The same page saved more than once. Two links count as the same page when they differ only by http or https, a www., a trailing slash, a #section, or a tracking parameter such as utm_source.",
  "searchAndCommands": "Search and commands",
  "searchBookmarksCommands": "Search bookmarks and commands",
  "palettePlaceholder": "Search bookmarks, or type a command",
  "results": "Results",
  "paletteFoot": "↑↓ to move · ⏎ to open · esc to close",
  "search": "Search",
  "page": "page",
  "pages": "pages",
  "bookmark": "bookmark",
  "bookmarks": "bookmarks",
  "match": "match",
  "matches": "matches",
  "folder": "folder",
  "folders": "folders",
  "thisBookmark": "this bookmark",
  "selectItem": "Select $TITLE$",
  "removeTag": "Remove the tag $TAG$",
  "removeTagFrom": "Remove the tag $TAG$ from $TITLE$",
  "open": "Open",
  "done": "Done",
  "markOpened": "Mark as opened: $TITLE$",
  "tag": "Tag",
  "tagName": "tag name",
  "tagItem": "Tag $TITLE$",
  "note": "Note",
  "whySave": "Why did you save this?",
  "noteOn": "Note on $TITLE$",
  "saveNote": "Save note",
  "cancel": "Cancel",
  "removeBookmark": "Remove bookmark: $TITLE$",
  "nothingForgotten": "Nothing forgotten.",
  "nothingForgottenSub": "Every page you saved has been opened at least once. Save something new and it will show up here once it has been sitting a while.",
  "nothingMatchesFilter": "Nothing matches that filter.",
  "tryAllClear": "Try All, or clear the text filter.",
  "readingShelf": "Reading your shelf…",
  "noteRemoved": "Note removed.",
  "noteSaved": "Note saved.",
  "taggedWith": "Tagged with $TAG$.",
  "noFoldersYet": "No folders yet",
  "couldNotRemoveSelected": "Could not remove the selected bookmarks. Nothing was changed.",
  "removedCount": "Removed $COUNT$.",
  "couldNotConfirmRemoved": "Could not confirm which bookmarks were removed. Reopen this view to check.",
  "couldNotMove": "Could not move those bookmarks.",
  "movedTo": "Moved $COUNT$ to $FOLDER$.",
  "typePhrase": "Type a phrase you remember.",
  "typePhraseSub": "Search runs over the text of every saved page, not just the title.",
  "noMatches": "no matches",
  "noPageMentions": "No saved page mentions that.",
  "noPageMentionsSub": "Only pages saved while indexing was on have their text. New bookmarks get indexed as you save them.",
  "matchesInPages": "$MATCHES$ in $PAGES$",
  "forgetSavedSearch": "Forget the saved search $QUERY$",
  "pagesSaved": "pages saved",
  "sites": "sites",
  "topicsInUse": "topics in use",
  "pagesSearchable": "pages searchable",
  "age_week": "Last 7 days",
  "age_month": "8 to 30 days",
  "age_quarter": "31 to 90 days",
  "age_year": "91 days to a year",
  "age_older": "Over a year",
  "noSitesYet": "No sites yet.",
  "savePageShows": "Save a page and it shows up here.",
  "noTopicsYet": "No topics yet.",
  "runSortFills": "Run \"Sort my existing bookmarks now\" and this fills in.",
  "overAYear": "$COUNT$ of these were saved over a year ago.",
  "nothingOverYear": "Nothing here is over a year old.",
  "pagesDidNotIndex": "$COUNT$ did not index; the search view lists them with the reason.",
  "nothingToExport": "There is nothing to export yet.",
  "exportedJson": "Exported $COUNT$ as JSON, with tags and notes.",
  "exportedHtml": "Exported $COUNT$ as a bookmarks file.",
  "couldNotReadFile": "Could not read that file.",
  "loadExtensionImport": "Load the extension to import bookmarks.",
  "couldNotAddBookmarks": "Could not add those bookmarks.",
  "tagsNotesNotRestored": "Bookmarks processed, but tags and notes could not be restored.",
  "importResult": "Added $ADDED$, skipped $SKIPPED$ already here.",
  "savedThatSearch": "Saved that search.",
  "indexedNote": "$INDEXED$ of $TOTAL$ bookmarks indexed.",
  "pagesSearchableCount": "$COUNT$ searchable",
  "andMore": "and $COUNT$ more",
  "lookingDuplicates": "Looking for duplicates…",
  "couldNotReadBookmarks": "Could not read your bookmarks.",
  "tryAgainMoment": "Try again in a moment.",
  "duplicatesCount": "$PAGES$, $COPIES$ copies",
  "noDuplicates": "No duplicates.",
  "noDuplicatesSub": "Every saved page is in your bookmarks once. Save the same page twice and it will show up here.",
  "copies": "$COUNT$ copies",
  "firstSaved": "First saved $AGE$",
  "savedAge": "Saved $AGE$",
  "readingTree": "Reading your bookmark tree…",
  "topicsCount": "$FOLDERS$, $BOOKMARKS$",
  "noSortedTopics": "No sorted topics yet.",
  "noSortedTopicsSub": "Save a bookmark and it lands here automatically, or sort the ones you already have below.",
  "needsExtension": "Needs the extension loaded in a browser.",
  "confirmSortAll": "Sort all existing bookmarks into topic folders? Bookmarks stay yours; they just move into an \"Auto-sorted\" folder you can undo.",
  "sortingWait": "Sorting… this walks every bookmark, so give it a moment on a large library.",
  "sortingFailed": "Sorting failed: $ERROR$",
  "failed": "Failed: $ERROR$",
  "sortedOf": "Sorted $MOVED$ of $TOTAL$ bookmarks",
  "alreadyRightFolder": "$COUNT$ were already in the right folder",
  "matchedNoRule": "$COUNT$ matched no rule and stayed where they were",
  "couldNotBeMoved": "$COUNT$ could not be moved",
  "confirmFileBySite": "File the bookmarks that matched no rule into folders by site? Sites with a single bookmark go to Misc.",
  "filingBySite": "Filing the rest by site…",
  "filedRest": "Filed $MOVED$ of $CONSIDERED$ remaining bookmarks into $SITES$ site folders.",
  "switchToLight": "Switch to the light theme",
  "switchToDark": "Switch to the dark theme",
  "cmdForgotten": "Go to Forgotten",
  "cmdSearch": "Search inside saved pages",
  "cmdTopics": "Go to Topics",
  "cmdDuplicates": "Show duplicate bookmarks",
  "cmdTransfer": "Import or export bookmarks",
  "cmdInsights": "Show insights about my shelf",
  "cmdSort": "Sort my existing bookmarks now",
  "cmdIndex": "Index my saved pages now",
  "cmdTheme": "Switch between light and dark",
  "cmdSettings": "Open settings",
  "hintView": "View",
  "hintAction": "Action",
  "hintTheme": "Theme",
  "hintPage": "Page",
  "nothingMatches": "Nothing matches that.",
  "selectedCount": "$COUNT$ selected",
  "cannotUndo": "This cannot be undone.",
  "confirmRemoveLine": "$NAMES$$TAIL$. This cannot be undone.",
  "andMoreTail": " and $COUNT$ more",
  "shownOfTotal": "$SHOWN$ of $TOTAL$",
  "today": "today",
  "dayAgo": "1 day ago",
  "daysAgo": "$COUNT$ days ago",
  "monthAgo": "1 month ago",
  "monthsAgo": "$COUNT$ months ago",
  "yearAgo": "1 year ago",
  "yearsAgo": "$COUNT$ years ago"
};

  function fill(message, subs) {
    const names = [];
    return String(message).replace(/\$([A-Z_]+)\$/g, function (whole, name) {
      let i = names.indexOf(name);
      if (i === -1) { names.push(name); i = names.length - 1; }
      return subs && subs[i] != null ? String(subs[i]) : whole;
    });
  }

  function t(key, subs) {
    const list = subs == null ? [] : (Array.isArray(subs) ? subs : [subs]);
    const api = (root.chrome && root.chrome.i18n) || (root.browser && root.browser.i18n);
    if (api && api.getMessage) {
      const hit = api.getMessage(key, list.map(String));
      if (hit) return hit;
    }
    if (Object.prototype.hasOwnProperty.call(EN, key)) return fill(EN[key], list);
    return key;
  }

  function locale() {
    const api = (root.chrome && root.chrome.i18n) || (root.browser && root.browser.i18n);
    if (api && api.getUILanguage) return api.getUILanguage();
    return (root.navigator && root.navigator.language) || 'en';
  }

  /* Translate static markup: data-i18n="key" sets text, and
     data-i18n-attr="placeholder:key;aria-label:key" sets attributes.
     The English text already in the HTML stays as the no-JS fallback. */
  function apply(doc) {
    doc = doc || root.document;
    if (!doc) return;
    doc.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    doc.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        const i = pair.indexOf(':');
        if (i > 0) el.setAttribute(pair.slice(0, i).trim(), t(pair.slice(i + 1).trim()));
      });
    });
    if (doc.documentElement) {
      const lang = locale();
      doc.documentElement.setAttribute('lang', lang);
      doc.documentElement.setAttribute('dir', /^(ar|he|fa|ur)\b/.test(lang) ? 'rtl' : 'ltr');
    }
    doc.title = t('appName');
  }

  return { t: t, apply: apply, locale: locale, EN: EN };
});
