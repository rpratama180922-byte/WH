'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

// Stub minimal electron module for pure unit testing outside Electron runtime
const electronStub = {
  app: {
    isPackaged: false,
    getVersion: () => '1.2.0',
    getName: () => 'WealthRio',
    getPath: () => path.join(os.tmpdir(), 'wealthrio-updater-tests'),
  },
  net: {
    fetch: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        tag_name: 'v1.3.0',
        name: 'WealthRio v1.3.0',
        body: '<h2>Perubahan</h2><ul><li>Fitur baru</li><li>Perbaikan bug</li></ul>',
        published_at: '2026-12-10T00:00:00Z',
      }),
    }),
  },
  ipcMain: {
    _handlers: new Map(),
    handle(ch, fn) {
      this._handlers.set(ch, fn);
    },
    removeHandler(ch) {
      this._handlers.delete(ch);
    },
  },
  shell: {
    openExternal: async () => {},
  },
};

const origLoad = Module._load;
let electronUpdaterStub = null;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'electron') return electronStub;
  if (request === 'electron-updater' && electronUpdaterStub) return electronUpdaterStub;
  return origLoad.apply(this, arguments);
};

const {
  compareSemver,
  formatReleaseNotes,
  createUpdaterService,
  parseGitHubRepositoryUrl,
  MSG_UP_TO_DATE,
} = require('./updater');
const {
  validateExternalUrl,
  isAllowedAuthNavigation,
  createWindowOpenHandler,
  isTrustedSender,
  registerIpcHandlers,
} = require('./ipc-handlers');

test('compareSemver compares semantic versions accurately', () => {
  assert.equal(compareSemver('1.0.1', '1.0.0'), 1);
  assert.equal(compareSemver('v1.3.0', '1.2.0'), 1);
  assert.equal(compareSemver('1.2.0', '1.2.0'), 0);
  assert.equal(compareSemver('1.2.0', '2.0.0'), -1);
  assert.equal(compareSemver('v2.0.0', 'v1.9.9'), 1);
});

test('formatReleaseNotes sanitizes HTML safely into plain text lines', () => {
  const html = '<h3>Release v1.2.0</h3><ul><li>Fix chart</li><li><script>alert(1)</script>Perf boost</li></ul>';
  const cleaned = formatReleaseNotes(html);
  assert.ok(!cleaned.includes('<script>'));
  assert.ok(!cleaned.includes('<h3>'));
  assert.ok(cleaned.includes('Release v1.2.0'));
  assert.ok(cleaned.includes('- Fix chart'));
});

test('parseGitHubRepositoryUrl accepts repository URLs and rejects non-repository URLs', () => {
  assert.deepEqual(parseGitHubRepositoryUrl(' https://github.com/acme/wealthrio/ '), {
    owner: 'acme',
    repo: 'wealthrio',
    url: 'https://github.com/acme/wealthrio',
  });
  assert.deepEqual(parseGitHubRepositoryUrl('https://github.com/acme/wealthrio.git'), {
    owner: 'acme',
    repo: 'wealthrio',
    url: 'https://github.com/acme/wealthrio',
  });
  assert.throws(() => parseGitHubRepositoryUrl('http://github.com/acme/wealthrio'));
  assert.throws(() => parseGitHubRepositoryUrl('https://github.com/acme/wealthrio/releases'));
  assert.throws(() => parseGitHubRepositoryUrl('https://github.com.evil.example/acme/wealthrio'));
});

test('updater saves the selected source and uses it for subsequent release checks', async () => {
  const userDataPath = fs.mkdtempSync(path.join(os.tmpdir(), 'wealthrio-updater-'));
  const originalFetch = electronStub.net.fetch;
  const requestedUrls = [];
  electronStub.net.fetch = async (url) => {
    requestedUrls.push(url);
    return originalFetch(url);
  };

  try {
    const updater = createUpdaterService({
      buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-source' },
      broadcast: () => {},
      userDataPath,
    });
    const invalid = updater.setRepositoryUrl('https://example.com/acme/wealthrio');
    assert.equal(invalid.ok, false);
    assert.equal(invalid.error, 'INVALID_REPOSITORY_URL');
    const saved = updater.setRepositoryUrl('https://github.com/acme/wealthrio');
    assert.equal(saved.ok, true);
    assert.equal(saved.state.repositoryUrl, 'https://github.com/acme/wealthrio');
    updater.dispose();

    const restartedUpdater = createUpdaterService({
      buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-source-reload' },
      broadcast: () => {},
      userDataPath,
    });
    assert.equal(restartedUpdater.getState().repositoryUrl, 'https://github.com/acme/wealthrio');
    await restartedUpdater.checkForUpdates({ silent: false });
    assert.equal(
      requestedUrls[0],
      'https://api.github.com/repos/acme/wealthrio/releases/latest'
    );
    restartedUpdater.dispose();
  } finally {
    electronStub.net.fetch = originalFetch;
    fs.rmSync(userDataPath, { recursive: true, force: true });
  }
});

test('packaged updater applies the saved source to electron-updater feed settings', () => {
  const userDataPath = fs.mkdtempSync(path.join(os.tmpdir(), 'wealthrio-packaged-updater-'));
  const originalPackaged = electronStub.app.isPackaged;
  const feedSources = [];
  const autoUpdater = new EventEmitter();
  autoUpdater.setFeedURL = (source) => feedSources.push(source);
  const originalAutoUpdater = electronUpdaterStub;
  electronUpdaterStub = { autoUpdater, CancellationToken: class CancellationToken {} };

  try {
    electronStub.app.isPackaged = true;
    const updater = createUpdaterService({
      buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-packaged-source' },
      broadcast: () => {},
      userDataPath,
    });
    const initialSource = parseGitHubRepositoryUrl(updater.getState().repositoryUrl);
    assert.deepEqual(feedSources[0], {
      provider: 'github',
      owner: initialSource.owner,
      repo: initialSource.repo,
    });

    const saved = updater.setRepositoryUrl('https://github.com/acme/wealthrio');
    assert.equal(saved.ok, true);
    assert.deepEqual(feedSources[1], {
      provider: 'github',
      owner: 'acme',
      repo: 'wealthrio',
    });
    updater.dispose();

    const restartedUpdater = createUpdaterService({
      buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-packaged-source-reload' },
      broadcast: () => {},
      userDataPath,
    });
    assert.deepEqual(feedSources[2], {
      provider: 'github',
      owner: 'acme',
      repo: 'wealthrio',
    });
    restartedUpdater.dispose();
  } finally {
    electronStub.app.isPackaged = originalPackaged;
    electronUpdaterStub = originalAutoUpdater;
    fs.rmSync(userDataPath, { recursive: true, force: true });
  }
});

test('repository source IPC rejects untrusted senders and saves trusted requests', () => {
  const userDataPath = fs.mkdtempSync(path.join(os.tmpdir(), 'wealthrio-updater-ipc-'));
  const updater = createUpdaterService({
    buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-ipc-source' },
    broadcast: () => {},
    userDataPath,
  });
  const cleanup = registerIpcHandlers({
    updater,
    buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-ipc-source', releaseDate: null },
    getAllowedOrigins: () => ['http://127.0.0.1:46666'],
    getBackendStatus: () => ({ state: 'ready', mode: 'embedded', port: 46666 }),
    restartBackend: async () => ({ ok: true }),
    getDataDir: () => path.join(os.tmpdir(), 'wealthrio-data'),
    createWindow: () => {},
  });

  try {
    const setRepositoryHandler = electronStub.ipcMain._handlers.get('updater:set-repository-url');
    assert.throws(
      () => setRepositoryHandler({ senderFrame: { url: 'https://untrusted.example.com/' } }, 'https://github.com/acme/wealthrio'),
      /Unauthorized IPC sender/
    );
    const result = setRepositoryHandler(
      { senderFrame: { url: 'http://127.0.0.1:46666/update-center' } },
      'https://github.com/acme/wealthrio'
    );
    assert.equal(result.ok, true);
    assert.equal(result.state.repositoryUrl, 'https://github.com/acme/wealthrio');
  } finally {
    cleanup();
    updater.dispose();
    fs.rmSync(userDataPath, { recursive: true, force: true });
  }
});

test('validateExternalUrl enforces https and strict GitHub allowlist', () => {
  assert.equal(
    validateExternalUrl('https://github.com/shoesre7-wq/WealthRio/releases'),
    'https://github.com/shoesre7-wq/WealthRio/releases'
  );
  assert.equal(validateExternalUrl('http://github.com/shoesre7-wq/WealthRio'), null);
  assert.equal(validateExternalUrl('javascript:alert(1)'), null);
  assert.equal(validateExternalUrl('file:///etc/passwd'), null);
  assert.equal(validateExternalUrl('https://evil.example.com/phish'), null);
});

test('isTrustedSender accepts app origin and rejects untrusted origins', () => {
  const getAllowed = () => ['http://127.0.0.1:41234'];
  assert.equal(isTrustedSender({ senderFrame: { url: 'http://127.0.0.1:41234/dashboard' } }, getAllowed), true);
  assert.equal(isTrustedSender({ senderFrame: { url: 'https://evil.example.com/' } }, getAllowed), false);
  assert.equal(isTrustedSender({ senderFrame: { url: 'file:///tmp/index.html' } }, getAllowed), false);
  assert.equal(isTrustedSender({}, getAllowed), false);
});

test('isAllowedAuthNavigation permits only Google/Firebase OAuth navigation', () => {
  assert.equal(
    isAllowedAuthNavigation('https://accounts.google.com/o/oauth2/auth', 'keen-order-l4cnq.firebaseapp.com'),
    true
  );
  assert.equal(
    isAllowedAuthNavigation('https://keen-order-l4cnq.firebaseapp.com/__/auth/handler', 'keen-order-l4cnq.firebaseapp.com'),
    true
  );
  assert.equal(
    isAllowedAuthNavigation('https://evil.example.com/steal', 'keen-order-l4cnq.firebaseapp.com'),
    false
  );
  assert.equal(
    isAllowedAuthNavigation('http://accounts.google.com/o/oauth2/auth', 'keen-order-l4cnq.firebaseapp.com'),
    false
  );
});

test('window open handler allows only Google/Firebase OAuth popups', () => {
  const externalUrls = [];
  const handleWindowOpen = createWindowOpenHandler(
    'wealthrio.firebaseapp.com',
    (url) => externalUrls.push(url)
  );

  assert.deepEqual(
    handleWindowOpen({ url: 'https://accounts.google.com/o/oauth2/auth' }),
    { action: 'allow' }
  );
  assert.deepEqual(
    handleWindowOpen({ url: 'https://wealthrio.firebaseapp.com/__/auth/handler' }),
    { action: 'allow' }
  );
  assert.deepEqual(
    handleWindowOpen({ url: 'https://evil.example.com/steal' }),
    { action: 'deny' }
  );
  assert.deepEqual(
    handleWindowOpen({ url: 'https://github.com/acme/project' }),
    { action: 'deny' }
  );
  assert.deepEqual(externalUrls, ['https://github.com/acme/project']);
});

test('updater detects newer release in dev read-only check and enforces packaged-only download', async () => {
  const events = [];
  const updater = createUpdaterService({
    buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-1' },
    broadcast: (ch, payload) => events.push({ ch, payload }),
  });

  const state = await updater.checkForUpdates({ silent: false });
  assert.equal(state.status, 'available');
  assert.equal(state.currentVersion, '1.2.0');
  assert.equal(state.latestVersion, '1.3.0');
  assert.ok(state.changelog.includes('Fitur baru'));
  assert.ok(events.some((e) => e.ch === 'updater:status' && e.payload.status === 'available'));

  const dl = await updater.downloadUpdate();
  assert.equal(dl.ok, false);
  updater.dispose();
});

test('updater reports up-to-date message when latest equals current version', async () => {
  electronStub.net.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      tag_name: 'v1.2.0',
      name: 'WealthRio v1.2.0',
      body: 'Network SWR, Multi-Provider AI, PIN Security release',
      published_at: '2026-12-10T00:00:00Z',
    }),
  });
  const updater = createUpdaterService({
    buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-2' },
    broadcast: () => {},
  });
  const state = await updater.checkForUpdates({ silent: false });
  assert.equal(state.status, 'up-to-date');
  assert.equal(state.message, MSG_UP_TO_DATE);
  updater.dispose();
});

test('registerIpcHandlers rejects untrusted senders and serves trusted app:get-version', async () => {
  const updater = createUpdaterService({
    buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-3' },
    broadcast: () => {},
  });
  const cleanup = registerIpcHandlers({
    updater,
    buildMeta: { appName: 'WealthRio', version: '1.2.0', buildNumber: 'test-3', releaseDate: null },
    getAllowedOrigins: () => ['http://127.0.0.1:45555'],
    getBackendStatus: () => ({ state: 'ready', mode: 'embedded', port: 45555 }),
    restartBackend: async () => ({ ok: true }),
    getDataDir: () => path.join('/tmp', 'wealthrio-data'),
    createWindow: () => {},
  });

  const getVersionHandler = electronStub.ipcMain._handlers.get('app:get-version');
  assert.equal(
    getVersionHandler({ senderFrame: { url: 'http://127.0.0.1:45555/settings' } }),
    '1.2.0'
  );
  assert.throws(() => {
    getVersionHandler({ senderFrame: { url: 'https://untrusted.example.com/' } });
  }, /Unauthorized IPC sender/);

  const openExtHandler = electronStub.ipcMain._handlers.get('app:open-external');
  const blocked = await openExtHandler(
    { senderFrame: { url: 'http://127.0.0.1:45555/settings' } },
    'https://malicious.example.com'
  );
  assert.equal(blocked.ok, false);
  assert.equal(blocked.error, 'URL_NOT_ALLOWED');

  cleanup();
  updater.dispose();
});
