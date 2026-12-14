// The desktop preview is the only process that writes backup files. Nothing here is in dist/.
import { randomBytes, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { constants } from 'node:fs';
import { copyFile, mkdir, open, readdir, rename, rm } from 'node:fs/promises';
import { backupSchema, keyDate } from '../src/data/model.ts';

export const backupRoot = join(homedir(), 'Desktop', '节律数据');
const protocol = 'rhythm-disk-v1';
const limit = 32 * 1024 * 1024;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const historyName = /^(\d{4}-\d{2}-\d{2})_r([1-9]\d*)\.json$/;
class InvalidRequest extends Error {
  constructor(status) {
    super();
    this.status = status;
  }
}
async function body(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? ''))
    throw new InvalidRequest(415);
  if (Number(req.headers['content-length']) > limit) throw new InvalidRequest(413);
  let length = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > limit) throw new InvalidRequest(413);
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value?.version === 3) return backupSchema.parse(value);
  } catch {
    /* Keep validation details and journal text private. */
  }
  throw new InvalidRequest(422);
}
async function prune(history) {
  const files = (await readdir(history))
    .flatMap((name) => {
      const m = historyName.exec(name);
      return m ? [{ name, day: m[1], rev: Number(m[2]) }] : [];
    })
    .sort((a, b) => b.rev - a.rev);
  const days = new Set();
  for (const [i, file] of files.entries()) {
    const daily = !days.has(file.day) && days.size < 30;
    if (daily) days.add(file.day);
    if (i >= 5 && !daily) await rm(join(history, file.name));
  }
}
function metadataReader() {
  // Ordinary status checks need only metadata. Revalidate if the actual file changes.
  let last;
  return async (file) => {
    let handle;
    try {
      handle = await open(file, 'r');
      const stat = await handle.stat({ bigint: true });
      const key = [file, stat.ino, stat.mtimeNs, stat.size].join(':');
      if (last?.key === key) return last.meta;
      const doc = JSON.parse(await handle.readFile('utf8'));
      const meta = doc?._disk;
      if (
        doc?.version !== 3 ||
        !Number.isSafeInteger(meta?.revision) ||
        meta.revision < 1 ||
        typeof meta.savedAt !== 'string' ||
        !Number.isFinite(Date.parse(meta.savedAt)) ||
        !backupSchema.safeParse(doc).success
      )
        throw new Error('invalid disk backup');
      last = { key, meta: { revision: meta.revision, savedAt: meta.savedAt } };
      return last.meta;
    } catch (e) {
      if (e.code === 'ENOENT') return { revision: 0, savedAt: null };
      throw e; // Never replace an unreadable last backup.
    } finally {
      await handle?.close();
    }
  };
}
async function atomicSave(folder, latest, doc, meta) {
  const temp = join(folder, '.' + randomUUID() + '.tmp');
  const handle = await open(temp, 'wx', 0o600);
  try {
    try {
      await handle.writeFile(JSON.stringify({ ...doc, _disk: meta }, null, 2) + '\n');
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temp, latest);
  } finally {
    await rm(temp, { force: true });
  }
}
export function createBackupHandler(root = backupRoot, now = () => new Date(), offsiteStatus) {
  const token = randomBytes(24).toString('hex');
  const previous = metadataReader();
  let queue = Promise.resolve();
  return async (req, res) => {
    const answer = (code, value) =>
      res
        .writeHead(code, {
          'Cache-Control': 'no-store',
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin',
        })
        .end(value ? JSON.stringify(value) : undefined);
    try {
      const host = '127.0.0.1:' + req.socket.localPort,
        origin = 'http://' + host;
      if (
        req.socket.localAddress !== '127.0.0.1' ||
        req.headers.host !== host ||
        (req.headers.origin !== undefined && req.headers.origin !== origin) ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
      )
        throw new InvalidRequest(403);
      const profile = req.headers['x-rhythm-profile'];
      if (typeof profile !== 'string' || !uuid.test(profile)) throw new InvalidRequest(400);
      const dir = join(root, profile),
        latest = join(dir, 'latest.json');
      if (req.method === 'GET') {
        const meta = await previous(latest);
        const github = offsiteStatus && (await offsiteStatus(profile).catch(() => null));
        return answer(200, {
          protocol,
          token,
          folder: dir,
          ...meta,
          ...(github ? { github } : {}),
        });
      }
      if (req.method !== 'POST') throw new InvalidRequest(405);
      if (req.headers.origin !== origin || req.headers['x-rhythm-token'] !== token)
        throw new InvalidRequest(403);
      const revision = Number(req.headers['x-rhythm-revision']);
      if (!Number.isSafeInteger(revision) || revision < 1) throw new InvalidRequest(400);
      const doc = await body(req);
      const save = queue.then(async () => {
        const old = await previous(latest);
        if (old.revision > revision) throw new InvalidRequest(409);
        if (old.revision === revision) return old; // Retry after a lost acknowledgement.
        const history = join(dir, 'history');
        await mkdir(history, { recursive: true, mode: 0o700 });
        if (old.savedAt) {
          const name = keyDate(new Date(old.savedAt)) + '_r' + old.revision + '.json';
          // Synced Desktop folders need not support hard links. Publish only a complete copy.
          const temp = join(history, '.' + randomUUID() + '.tmp');
          try {
            await copyFile(latest, temp, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
            await rename(temp, join(history, name));
          } finally {
            await rm(temp, { force: true });
          }
          await prune(history);
        }
        const meta = { revision, savedAt: now().toISOString() };
        await atomicSave(dir, latest, doc, meta);
        return meta;
      });
      queue = save.catch(() => {});
      return answer(200, { protocol, folder: dir, ...(await save) });
    } catch (e) {
      req.resume();
      return answer(e instanceof InvalidRequest ? e.status : 503);
    }
  };
}
