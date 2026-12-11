# Releasing

Shelfmark ships as a plain folder, so a release is a version bump, a changelog
entry, and a zip of the files the browser needs. There is no build output to
generate and no dependencies to install.

## Steps

1. Decide the version. Patch for fixes, minor for new behaviour, and keep it in
   step with the extension: `0.1.0` today.
2. Update `version` in **both** `manifest.json` and `manifest.firefox.json`.
3. Add a section to `CHANGELOG.md` for that version.
4. Run `npm run verify`. Both the tests and the manifest check have to pass.
5. Zip the extension files (not the repo):

   ```
   zip -r shelfmark-chrome-<version>.zip \
     manifest.json background.js demo-data.js popup.* manager.* options.* \
     style.css icons lib
   ```

   For Firefox, use the same file list with `manifest.firefox.json` renamed to
   `manifest.json` inside the zip.
6. Tag the commit (`v<version>`) and attach the zips to the GitHub release.
7. Store listings are a separate, deliberate step and are not automated here.

## What not to ship

`tests/`, `docs/`, `scripts/`, `node_modules/` and the repo's dotfiles are not
part of the extension. `*.zip` and `*.crx` are already ignored by git.
