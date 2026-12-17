const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');
const { spawnSync, execFileSync } = require('node:child_process');

test('只允许已登记的个人私有备份仓库；公开、转移、替换或没有写入权限时不上传', async () => {
  const { checkDestination } = await import('../scripts/github-backup.mjs');
  const r = {
    id: 7,
    full_name: 'example/rhythm-backups',
    owner: { type: 'User', login: 'example' },
    private: true,
    visibility: 'private',
    permissions: { push: true },
  };
  assert.equal(checkDestination(r, 'example', r.full_name, 7), r);
  for (const change of [
    { private: false, visibility: 'public' },
    { archived: true },
    { fork: true },
    { id: 8 },
    { permissions: { push: false } },
    { owner: { type: 'Organization', login: 'example' } },
    { full_name: 'example/rhythm' },
  ])
    assert.throws(() => checkDestination({ ...r, ...change }, 'example', r.full_name, 7));
  assert.throws(() => checkDestination(r, 'other', r.full_name, 7));
});

test(
  '完整备份在传输前加密，无变化不上传；失败后重试；异机密钥还原相同字节',
  {
    skip:
      spawnSync('age', ['--version']).status !== 0 ||
      spawnSync('age-keygen', ['--version']).status !== 0,
  },
  async (t) => {
    const { saveProfiles, decryptBook } = await import('../scripts/github-backup.mjs');
    const { initialPrefs } = await import('../src/data/model.ts');
    const dir = await fs.mkdtemp(join(tmpdir(), 'rhythm-offsite-test-'));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    const key = join(dir, 'test.key'),
      profile = randomUUID();
    execFileSync('age-keygen', ['-o', key], { stdio: 'ignore' });
    const recipient = execFileSync('age-keygen', ['-y', key], { encoding: 'utf8' }).trim();
    const config = { device: randomUUID(), recipient };
    const book = { version: 3, days: [], entries: [], todos: [], prefs: initialPrefs() };
    book.prefs.north = '加密测试：这句话不应出现在上传文件中。';
    const root = join(dir, 'backups'),
      pd = join(root, profile),
      latest = join(pd, 'latest.json');
    await fs.mkdir(join(pd, 'history'), { recursive: true });
    await fs.writeFile(latest, JSON.stringify(book));
    await fs.writeFile(join(pd, 'history', 'irrelevant.json'), 'never upload');
    await fs.writeFile(join(root, 'private-note.txt'), 'never upload');
    const state = { files: {} },
      blobs = [],
      remote = {
        files: new Map(),
        put(path, ciphertext, sha) {
          assert.equal(sha, this.files.get(path));
          assert.equal(path, 'snapshots/' + config.device + '/' + profile + '.json.gz.age');
          blobs.push(ciphertext);
          const blob = 'blob-' + blobs.length;
          this.files.set(path, blob);
          return blob;
        },
      };
    let commits = 0;
    const sync = (r = remote) =>
      saveProfiles(root, config, state, r, async () => {
        commits++;
      });
    assert.deepEqual(await sync(), { found: 1, updated: 1 });
    assert.deepEqual(await sync(), { found: 1, updated: 0 });
    assert.ok(!blobs[0].includes(Buffer.from(book.prefs.north)));
    assert.deepEqual(decryptBook(blobs[0], key), await fs.readFile(latest));
    book.prefs.north = '仅在本地的测试手记';
    await fs.writeFile(latest, JSON.stringify(book, null, 2));
    await assert.rejects(
      sync({
        ...remote,
        put() {
          throw Error('offline');
        },
      }),
      /offline/,
    );
    assert.equal(commits, 1);
    await sync();
    assert.equal(commits, 2);
    assert.deepEqual(decryptBook(blobs[1], key), await fs.readFile(latest));
    const damaged = Buffer.from(blobs[1]);
    damaged[damaged.length - 1] ^= 1;
    assert.throws(() => decryptBook(damaged, key));
  },
);
