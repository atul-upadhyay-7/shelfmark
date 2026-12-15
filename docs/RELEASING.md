# Releasing

Shelfmark ships as a plain folder, so a release is a version bump, a changelog
entry, and a zip of the files the browser needs. There is no build output to
generate and no dependencies to install.

## Steps

1. Decide the version. Patch for fixes, minor for new behaviour. The current
   one is the `version` in `manifest.json`.
2. Update `version` in **both** `manifest.json` and `manifest.firefox.json`.
3. Add a section to `CHANGELOG.md` for that version.
4. Run `npm run verify`. Both the tests and the manifest check have to pass.
5. Build the zips:

   ```
   npm run package
   ```

   That writes `dist/shelfmark-<version>-chrome.zip` and
   `dist/shelfmark-<version>-firefox.zip`. `scripts/package.js` carries the file
   list, puts `manifest.firefox.json` into the Firefox zip as `manifest.json`,
   and refuses to build if the description is longer than the 132 characters the
   Chrome Web Store allows. `npm run package -- --list` prints what goes in
   without writing anything.
6. Tag the commit (`v<version>`) and attach both zips to the GitHub release.
   The install instructions in `README.md` point at those files.
7. Publish only after both ZIPs are attached. Confirm that GitHub serves the files and that Settings can find a published release with the right ZIP for that browser.
8. Store listings are a separate, deliberate step. `docs/SUBMITTING.md` covers
   what each store asks for.

## What not to ship

`tests/`, `docs/`, `scripts/`, `.github/`, `node_modules/` and the repo's
dotfiles are not part of the extension. The packaging script excludes them; the
`dist/` folder is ignored by git through the existing `*.zip` rule.
