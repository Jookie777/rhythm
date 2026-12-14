const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { mkdtemp, rm, readFile, readdir, stat, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { randomUUID } = require('node:crypto');

async function fixture(t) {
  const { createBackupHandler } = await import('../scripts/local-backup.mjs');
  const root = await mkdtemp(join(tmpdir(), 'rhythm-backup-test-'));
  let now = new Date('2026-02-01T12:00:00Z');
  const server = createServer(createBackupHandler(root, () => now));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(root, { recursive: true, force: true });
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const url = origin + '/api/local-backup';
  const status = (profile) => fetch(url, { headers: { 'X-Rhythm-Profile': profile } });
  const post = (profile, token, rev, book, overrides = {}) =>
    fetch(url, {
      method: 'POST',
      headers: {
        origin,
        'X-Rhythm-Profile': profile,
        'X-Rhythm-Token': token,
        'X-Rhythm-Revision': String(rev),
        'Content-Type': 'application/json',
        ...overrides,
      },
      body: JSON.stringify(book),
    });
  return {
    root,
    url,
    status,
    post,
    origin,
    time: (date) => {
      now = date;
    },
  };
}
test('磁盘备份限制来源和格式；过时标签页、空白新配置和坏文件不能覆盖已有备份', async (t) => {
  const f = await fixture(t);
  const { initialPrefs, backupSchema } = await import('../src/data/model.ts');
  const profile = randomUUID(),
    book = { version: 3, days: [], entries: [], todos: [], prefs: initialPrefs() };
  assert.equal((await fetch(f.url)).status, 400);
  for (const headers of [{ origin: 'https://example.invalid' }, { host: 'example.invalid' }]) {
    // Node fetch overrides Host; the raw local HTTP request below preserves it.
    const result = await new Promise((resolve, reject) => {
      require('node:http')
        .get(f.url, { headers: { 'x-rhythm-profile': profile, ...headers } }, (res) => {
          res.resume();
          resolve(res.statusCode);
        })
        .on('error', reject);
    });
    assert.equal(result, 403);
  }
  const info = await (await f.status(profile)).json();
  assert.equal(info.savedAt, null);
  assert.deepEqual(await readdir(f.root), []);
  const send = (rev, payload = book, headers) => f.post(profile, info.token, rev, payload, headers);
  for (const headers of [
    { origin: '' },
    { origin: 'https://example.invalid' },
    { 'X-Rhythm-Token': 'wrong' },
  ])
    assert.equal((await send(1, book, headers)).status, 403);
  assert.equal((await send(1, book, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await send(2)).status, 200);
  const file = join(info.folder, 'latest.json'),
    original = await readFile(file, 'utf8');
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  assert.equal((await stat(info.folder)).mode & 0o777, 0o700);
  assert.deepEqual(backupSchema.parse(JSON.parse(original)), book);
  assert.equal((await send(1)).status, 409);
  assert.equal((await send(3, { ...book, todos: undefined })).status, 422);
  assert.equal((await send(2)).status, 200);
  assert.equal(await readFile(file, 'utf8'), original);
  const other = randomUUID();
  const empty = await (await f.status(other)).json();
  assert.equal(empty.savedAt, null);
  assert.notEqual(empty.folder, info.folder);
  await f.post(other, empty.token, 1, { ...book, prefs: { ...book.prefs, north: '另一份测试' } });
  assert.equal(await readFile(file, 'utf8'), original);
  assert.deepEqual(await readdir(join(info.folder, 'history')), []);
  const metadata = await f.status(profile);
  assert.equal(metadata.headers.get('cache-control'), 'no-store');
  assert.equal(metadata.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(Object.keys(await metadata.json()).sort(), [
    'folder',
    'protocol',
    'revision',
    'savedAt',
    'token',
  ]);
  await writeFile(file, '{bad file');
  assert.equal((await send(4)).status, 503);
  assert.equal(await readFile(file, 'utf8'), '{bad file');
});

test('保留最近五个历史版本和最近三十个有记录日期的版本，恢复文件使用同一份校验', async (t) => {
  const f = await fixture(t);
  const { initialPrefs, backupSchema, keyDate } = await import('../src/data/model.ts');
  const profile = randomUUID(),
    info = await (await f.status(profile)).json();
  const book = { version: 3, entries: [], days: [], todos: [], prefs: initialPrefs() };
  const history = join(info.folder, 'history');
  const lastByDay = new Map();
  for (let i = 1; i <= 42; i++) {
    const day = new Date(2026, 0, Math.min(i, 34), 12, i);
    f.time(day);
    book.prefs.north = '测试版本 ' + i;
    const response = await f.post(profile, info.token, i, book);
    assert.equal(response.status, 200);
    if (i < 42) lastByDay.set(keyDate(day), i);
  }
  const files = await readdir(history);
  const retained = new Set([...Array.from(lastByDay.values()).slice(-30), 37, 38, 39, 40, 41]);
  assert.deepEqual(new Set(files.map((p) => Number(p.match(/_r(\d+)\.json$/)[1]))), retained);
  for (const file of files) {
    const saved = JSON.parse(await readFile(join(history, file), 'utf8'));
    assert.equal(backupSchema.parse(saved).prefs.north, '测试版本 ' + saved._disk.revision);
  }
});

test('浏览器已有手记自动落盘；连续编辑合并，服务中断不阻碍保存，删除和恢复都自动备份', async (t) => {
  const f = await fixture(t);
  const dom = require('./dom.cjs')();
  t.after(() => dom.window.close());
  dom.reconfigure({ url: 'http://127.0.0.1:5173/' });
  const Dexie = require('dexie').default;
  const old = new Dexie('rhythm-fieldnotes');
  old.version(1).stores({ days: 'date', entries: 'id, date, at', settings: 'id' });
  const entry = {
    id: 'test',
    date: '2026-02-01',
    at: '2026-02-01T12:00:00Z',
    updated: '',
    title: '测试',
    body: '原来的测试手记',
    source: '',
    tags: '',
  };
  await old.table('entries').put(entry);
  old.close();
  let offline = false,
    failures = 0,
    posts = 0,
    folder = '';
  window.fetch = async (path, options) => {
    assert.equal(path, '/api/local-backup');
    assert.equal(options.redirect, 'error');
    if (offline) {
      failures++;
      throw new TypeError('test offline');
    }
    const res = await fetch(f.url, {
      ...options,
      headers: { ...options.headers, origin: f.origin },
    });
    if (options.method === 'POST' && res.ok) {
      posts++;
      folder = (await res.clone().json()).folder;
    }
    return res;
  };
  const store = require('../src/data/store.ts');
  async function until(fn) {
    const deadline = Date.now() + 8500;
    while (!(await fn())) {
      if (Date.now() > deadline) assert.fail('等待自动备份超时');
      await new Promise((r) => setTimeout(r, 30));
    }
  }
  const latest = () => readFile(join(folder, 'latest.json'), 'utf8');
  await store.boot();
  await until(() => posts === 1);
  assert.equal(store.checkBackup(await latest()).entries[0].body, entry.body);
  offline = true;
  for (let i = 0; i < 4; i++) store.setEntry({ ...entry, body: '新的测试手记 ' + i });
  await until(() => failures > 0);
  const persisted = new Dexie('rhythm-fieldnotes');
  await persisted.open();
  assert.equal((await persisted.table('entries').get('test')).body, '新的测试手记 3');
  persisted.close();
  offline = false; // No further user action or edit: the retry itself must succeed.
  await until(() => posts === 2);
  const revised = store.checkBackup(await latest());
  assert.equal(revised.entries[0].body, '新的测试手记 3');
  store.deleteEntry('test');
  await until(() => posts === 3);
  assert.deepEqual(store.checkBackup(await latest()).entries, []);
  const names = await readdir(join(folder, 'history'));
  const revisions = await Promise.all(
    names.map((n) => readFile(join(folder, 'history', n), 'utf8')),
  );
  const beforeDeletion = revisions
    .map(store.checkBackup)
    .find((doc) => doc.entries[0]?.body === '新的测试手记 3');
  await store.restore(beforeDeletion);
  await until(() => posts === 4);
  assert.deepEqual(store.checkBackup(await latest()), revised);
});

test('手机版和静态站点不发送数据；即使在本机地址也要先验证备份服务', async (t) => {
  const dom = require('./dom.cjs')();
  t.after(() => dom.window.close());
  const { createDiskBackup } = require('../src/data/diskBackup.ts');
  const profile = randomUUID(),
    counts = { identity: 0, network: 0, capture: 0 };
  const source = {
    identity: async () => {
      counts.identity++;
      return { profile, revision: 1 };
    },
    capture: async () => {
      counts.capture++;
      throw Error('no snapshot expected');
    },
  };
  window.fetch = async (path, options) => {
    counts.network++;
    assert.equal(options.method, undefined);
    return new Response('<html>static site</html>', { headers: { 'content-type': 'text/html' } });
  };
  for (const url of [
    'http://192.168.1.5:5175',
    'https://example.invalid',
    'http://127.0.0.1:5174',
  ]) {
    dom.reconfigure({ url });
    const backup = createDiskBackup(source);
    backup.start();
    backup.change();
    assert.equal(backup.getStatus().phase, 'browser');
  }
  assert.deepEqual(counts, { identity: 0, network: 0, capture: 0 });
  dom.reconfigure({ url: 'http://127.0.0.1:5173' });
  const backup = createDiskBackup(source);
  const attempted = new Promise((resolve) => {
    backup.subscribe(() => {
      if (backup.getStatus().phase === 'retry') resolve();
    });
  });
  backup.start();
  await attempted;
  assert.deepEqual(counts, { identity: 1, network: 1, capture: 0 });
});
