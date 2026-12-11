const test = require('node:test');
const assert = require('node:assert');

// compat.js reads the global object when it loads, so each case loads it fresh
// against a fake chrome.* namespace.
function load(fake) {
  delete require.cache[require.resolve('../lib/compat.js')];
  if (fake) global.chrome = fake; else delete global.chrome;
  delete global.browser;
  return require('../lib/compat.js');
}

function fakeChrome() {
  const chrome = { runtime: { lastError: null }, storage: { local: {} } };
  chrome.storage.local.get = function (key, cb) {
    // Chromium throws this when the method is called without its owner as `this`.
    if (this !== chrome.storage.local) throw new Error('Illegal invocation');
    cb({ [key]: 'value-of-' + key });
  };
  chrome.storage.local.set = function () {
    if (this !== chrome.storage.local) throw new Error('Illegal invocation');
    return Promise.resolve('set-through-promise');
  };
  chrome.bookmarks = {
    getTree: function (cb) { if (cb) cb([{ id: '0', children: [] }]); }
  };
  return chrome;
}

test('without a browser API, hasApi is false and api is null', () => {
  const S = load(null);
  assert.strictEqual(S.hasApi, false);
  assert.strictEqual(S.api, null);
});

test('with bookmarks and storage present, hasApi is true', () => {
  const S = load(fakeChrome());
  assert.strictEqual(S.hasApi, true);
});

test('p() resolves from the callback style', async () => {
  const S = load(fakeChrome());
  const out = await S.p(S.api.storage.local.get, 'settings');
  assert.deepStrictEqual(out, { settings: 'value-of-settings' });
});

test('p() calls the method with its owner object, not a bare function', async () => {
  // The Chrome fix this guards: a bare call throws "Illegal invocation".
  const S = load(fakeChrome());
  const out = await S.p(S.api.storage.local.get, 'meta');
  assert.deepStrictEqual(out, { meta: 'value-of-meta' });
});

test('p() uses the returned promise when there is one', async () => {
  const S = load(fakeChrome());
  assert.strictEqual(await S.p(S.api.storage.local.set, {}), 'set-through-promise');
});

test('p() rejects with the runtime error when one is set', async () => {
  const chrome = fakeChrome();
  chrome.runtime.lastError = { message: 'no permission' };
  const S = load(chrome);
  await assert.rejects(() => S.p(S.api.storage.local.get, 'settings'), /no permission/);
});

test('p() rejects when the call throws', async () => {
  const S = load(fakeChrome());
  const broken = function () { throw new Error('gone'); };
  await assert.rejects(() => S.p(broken), /gone/);
});

test('isFirefox follows the browser namespace', () => {
  delete require.cache[require.resolve('../lib/compat.js')];
  delete global.chrome;
  global.browser = { runtime: {} };
  const S = require('../lib/compat.js');
  assert.strictEqual(S.isFirefox, true);
  delete global.browser;
});
