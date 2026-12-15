/* Compare the installed build with Shelfmark's public GitHub release. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { updates: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const REPO = 'https://github.com/atul-upadhyay-7/shelfmark';
  const API = 'https://api.github.com/repos/atul-upadhyay-7/shelfmark/releases/latest';
  const RELEASES = REPO + '/releases';

  function version(value) {
    const match = /^v?(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.exec(String(value));
    return match ? match.slice(1).map(Number) : null;
  }

  function inspect(installed, release, target) {
    const have = version(installed);
    const latest = version(release && release.tag_name);
    if (!have || !latest || release.draft || release.prerelease) throw new Error('No stable version found');
    let order = 0;
    for (let i = 0; i < have.length && !order; i++) order = Math.sign(latest[i] - have[i]);
    const name = latest.join('.');
    const tag = 'v' + name;
    const asset = 'shelfmark-' + name + '-' + (target === 'firefox' ? 'firefox' : 'chrome') + '.zip';
    const download = RELEASES + '/download/' + tag + '/' + asset;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const zipReady = assets.some(function (a) {
      return a && a.name === asset && a.browser_download_url === download && a.state === 'uploaded' && a.size > 0;
    });
    return { order: order, version: name, releaseUrl: RELEASES + '/tag/' + tag, download: zipReady ? download : '' };
  }

  return { API: API, RELEASES: RELEASES, inspect: inspect };
});
