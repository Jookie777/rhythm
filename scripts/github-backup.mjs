// Optional Mac backup worker. Only encrypted snapshots leave this device.
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { access, mkdir, open, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { backupSchema } from '../src/data/model.ts';
import { backupRoot } from './local-backup.mjs';

const base = join(homedir(), 'Library', 'Application Support', 'Rhythm', 'Offsite');
const configFile = join(base, 'config.json'),
  stateFile = join(base, 'status.json');
const keyFile = join(base, '恢复密钥.txt');
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const maxBytes = 128 * 1024 * 1024;
const digest = (data) => createHash('sha256').update(data).digest('hex');
const env = {
  ...process.env,
  GH_HOST: 'github.com',
  GH_PROMPT_DISABLED: '1',
  GH_NO_UPDATE_NOTIFIER: '1',
};
function run(bin, args, input) {
  const child = spawnSync(bin, args, {
    env,
    input,
    encoding: null,
    timeout: 90000,
    maxBuffer: maxBytes,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  if (child.error || child.status !== 0) {
    const http = child.stderr?.toString().match(/HTTP (\d{3})/)?.[1];
    throw Error(bin + ' 未成功' + (http ? '（HTTP ' + http + '）' : '') + '。');
  }
  return child.stdout;
}
function api(path, payload) {
  const args = ['api', '--hostname', 'github.com', '-H', 'Accept: application/vnd.github+json'];
  if (payload) args.push('--method', 'PUT', '--input', '-');
  const bytes = run('gh', [...args, path], payload && JSON.stringify(payload));
  return JSON.parse(bytes);
}
async function json(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw e;
  }
}
async function atomicJson(file, value) {
  const temp = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temp, JSON.stringify(value) + '\n', { mode: 0o600, flag: 'wx' });
    await rename(temp, file);
  } finally {
    await rm(temp, { force: true });
  }
}
const repoName = /^[a-z\d-]+\/rhythm-backups$/i;
const remotePath = (device, profile) => 'snapshots/' + device + '/' + profile + '.json.gz.age';
// The browser sees only the result for its own profile, never credentials, keys or file hashes.
export async function githubBackupStatus(profile) {
  const config = await json(configFile, null);
  if (!config || !repoName.test(config.repo) || !uuid.test(config.device)) return null;
  const state = await json(stateFile, {});
  return {
    savedAt: state.files?.[remotePath(config.device, profile)]?.savedAt ?? null,
    failed: state.ok === false,
  };
}
export function checkDestination(repo, login, name, id) {
  if (
    !repoName.test(name) ||
    repo.full_name?.toLowerCase() !== name.toLowerCase() ||
    repo.owner?.type !== 'User' ||
    repo.owner.login.toLowerCase() !== login.toLowerCase() ||
    !repo.private ||
    repo.visibility !== 'private' ||
    repo.fork ||
    repo.archived ||
    repo.disabled ||
    !repo.permissions?.push ||
    (id !== undefined && repo.id !== id)
  )
    throw Error('目标不是已登记的个人私有备份仓库，未上传。');
  return repo;
}
function target(name, id) {
  if (!repoName.test(name)) throw Error('请使用「个人用户名/rhythm-backups」。');
  return checkDestination(api('repos/' + name), api('user').login, name, id);
}
async function init(name) {
  const repo = target(name);
  await mkdir(base, { recursive: true, mode: 0o700 });
  const existing = await json(configFile, null);
  if (existing) {
    if (existing.repo !== repo.full_name || existing.id !== repo.id)
      throw Error('本机已绑定其他备份仓库。');
    return;
  }
  // age-keygen will not overwrite an existing key. Reuse one if setup was interrupted.
  try {
    await access(keyFile);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    run('age-keygen', ['-o', keyFile]);
  }
  const recipient = run('age-keygen', ['-y', keyFile]).toString().trim();
  await atomicJson(configFile, {
    repo: repo.full_name,
    id: repo.id,
    device: randomUUID(),
    recipient,
  });
}
function checkBook(bytes) {
  let valid = false;
  try {
    const book = JSON.parse(bytes.toString());
    valid = book.version === 3 && backupSchema.safeParse(book).success;
  } catch {
    /* never log journal text */
  }
  if (!valid) throw Error('文件不是完整的节律备份。');
}
export function encryptBook(bytes, recipient) {
  checkBook(bytes);
  if (!/^age1[a-z0-9]{58,4096}$/.test(recipient)) throw Error('备份公钥无效。');
  const encrypted = run('age', ['--encrypt', '-r', recipient], gzipSync(bytes));
  if (!encrypted.subarray(0, 21).equals(Buffer.from('age-encryption.org/v1')))
    throw Error('加密未完成。');
  return encrypted;
}
export function decryptBook(bytes, key) {
  const book = gunzipSync(run('age', ['--decrypt', '-i', key], bytes), {
    maxOutputLength: maxBytes,
  });
  checkBook(book);
  return book;
}
function apiRemote(config) {
  const repo = target(config.repo, config.id);
  const basePath = 'repos/' + repo.full_name;
  const tree = api(
    basePath + '/git/trees/' + encodeURIComponent(repo.default_branch) + '?recursive=1',
  );
  if (tree.truncated || !Array.isArray(tree.tree)) throw Error('无法核实仓库文件列表。');
  const files = new Map(tree.tree.filter((x) => x.type === 'blob').map((x) => [x.path, x.sha]));
  return {
    files,
    put(path, encrypted, sha) {
      const result = api(basePath + '/contents/' + path, {
        message: '自动保存加密备份',
        branch: repo.default_branch,
        content: encrypted.toString('base64'),
        ...(sha ? { sha } : {}),
      });
      const blob = createHash('sha1')
        .update('blob ' + encrypted.length + '\0')
        .update(encrypted)
        .digest('hex');
      if (result.content?.sha !== blob) throw Error('GitHub 未确认文件完整写入。');
      return blob;
    },
  };
}
// Dependency injection lets tests exercise retries and local file selection without contacting GitHub.
export async function saveProfiles(root, config, state, remote, remember) {
  if (!uuid.test(config.device)) throw Error('本机备份配置无效。');
  let found = 0,
    updated = 0;
  for (const profile of await readdir(root, { withFileTypes: true })) {
    if (!profile.isDirectory() || !uuid.test(profile.name)) continue;
    let handle;
    try {
      handle = await open(
        join(root, profile.name, 'latest.json'),
        constants.O_RDONLY | constants.O_NOFOLLOW,
      );
    } catch (e) {
      if (e.code === 'ENOENT') continue;
      throw e;
    }
    let bytes;
    try {
      const st = await handle.stat();
      if (!st.isFile() || st.size > maxBytes) throw Error('备份文件过大或不是普通文件。');
      bytes = await handle.readFile();
    } finally {
      await handle.close();
    }
    const path = remotePath(config.device, profile.name);
    const hash = digest(bytes),
      prior = state.files[path],
      remoteSha = remote.files.get(path);
    found++;
    if (prior?.digest === hash && prior.blob === remoteSha) continue;
    const encrypted = encryptBook(bytes, config.recipient);
    const blob = remote.put(path, encrypted, remoteSha);
    const at = new Date().toISOString();
    state.files[path] = { digest: hash, blob, savedAt: at };
    state.lastUpload = at;
    await remember(state);
    updated++;
  }
  return { found, updated };
}
async function sync() {
  const config = await json(configFile);
  const state = await json(stateFile, { files: {}, lastUpload: null });
  try {
    const remote = apiRemote(config);
    const { found, updated } = await saveProfiles(backupRoot, config, state, remote, (s) =>
      atomicJson(stateFile, s),
    );
    Object.assign(state, {
      ok: true,
      checkedAt: new Date().toISOString(),
      profiles: found,
      updated,
    });
    await atomicJson(stateFile, state);
  } catch (e) {
    Object.assign(state, { ok: false, checkedAt: new Date().toISOString() });
    await atomicJson(stateFile, state);
    throw e;
  }
}
async function verify() {
  const config = await json(configFile),
    state = await json(stateFile);
  const remote = apiRemote(config);
  let count = 0;
  for (const [path, item] of Object.entries(state.files)) {
    if (!path.startsWith('snapshots/' + config.device + '/')) continue;
    if (remote.files.get(path) !== item.blob) throw Error('GitHub 当前文件与上次上传的版本不同。');
    const data = api('repos/' + config.repo + '/git/blobs/' + item.blob);
    if (data.encoding !== 'base64') throw Error('下载的备份格式不正确。');
    const encrypted = Buffer.from(data.content, 'base64');
    if (digest(decryptBook(encrypted, keyFile)) !== item.digest)
      throw Error('恢复文件与已备份文件不一致。');
    count++;
  }
  if (!count) throw Error('尚无已上传的备份。');
  console.log('已从 GitHub 下载、解密并逐字节核对：' + count + ' 份完整备份。');
}
async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'init') await init(args[0] ?? '');
  else if (cmd === 'sync') await sync();
  else if (cmd === 'verify') await verify();
  else if (cmd === 'status') {
    const state = await json(stateFile, {});
    console.log(
      '上次成功上传：' +
        (state.lastUpload ?? '尚无记录') +
        '；最近检查：' +
        (state.checkedAt ?? '尚未运行') +
        (state.ok === false ? '（失败，将自动重试）' : ''),
    );
  } else if (cmd === 'restore' && args.length === 3) {
    const restored = decryptBook(await readFile(args[0]), args[1]);
    await writeFile(args[2], restored, { flag: 'wx', mode: 0o600 });
    console.log('已还原 JSON，可在「生活手册 → 设备与备份 → 导出或恢复」导入。');
  } else
    throw Error(
      '命令：init 用户名/rhythm-backups | sync | status | verify | restore 密文文件 密钥文件 新JSON文件',
    );
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
