import type { Backup } from './model';

export type Identity = { profile: string; revision: number };
type Source = {
  identity: () => Promise<Identity>;
  capture: () => Promise<{ identity: Identity; book: Backup | null }>;
  forkIfUnchanged: (identity: Identity) => Promise<void>;
};
type Phase = 'browser' | 'pending' | 'empty' | 'saved' | 'retry' | 'too-large' | 'invalid';
type GithubStatus = { savedAt: string | null; failed: boolean };
type Status = { phase: Phase; folder: string; savedAt: string | null; github?: GithubStatus };
const origin = 'http://127.0.0.1:5173',
  path = '/api/local-backup',
  protocol = 'rhythm-disk-v1';

export function createDiskBackup(source: Source) {
  const supported = window.location.origin === origin;
  let status: Status = { phase: supported ? 'pending' : 'browser', folder: '', savedAt: null };
  const observers = new Set<() => void>();
  function update(patch: Partial<Status>) {
    status = { ...status, ...patch };
    observers.forEach((f) => f());
  }
  let started = false,
    busy = false,
    dirty = false,
    firstChange = 0,
    failures = 0;
  let timer: number | undefined;
  function schedule(delay: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void send(), delay);
  }
  function change() {
    if (!started) return;
    dirty = true;
    if (busy || failures) return;
    firstChange ||= Date.now();
    if (status.phase !== 'pending') update({ phase: 'pending' });
    // Typing normally produces one write after a pause; continuous typing still gets checkpoints.
    schedule(Math.max(0, Math.min(1200, firstChange + 15000 - Date.now())));
  }
  function wake() {
    if (!started) return;
    dirty = true;
    if (!busy) schedule(0);
  }
  async function request(id: Identity, extra: RequestInit = {}) {
    const response = await window.fetch(path, {
      mode: 'same-origin',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
      ...extra,
      headers: { 'X-Rhythm-Profile': id.profile, ...extra.headers },
    });
    if (!response.ok) throw response.status;
    if (!response.headers.get('content-type')?.includes('application/json')) throw 503;
    const reply = await response.json();
    if (
      reply?.protocol !== protocol ||
      typeof reply.folder !== 'string' ||
      !Number.isSafeInteger(reply.revision) ||
      reply.revision < 0 ||
      (reply.revision ? !Number.isFinite(Date.parse(reply.savedAt)) : reply.savedAt !== null)
    )
      throw 503;
    return reply as {
      folder: string;
      revision: number;
      savedAt: string | null;
      token?: string;
      github?: GithubStatus;
    };
  }
  async function send() {
    if (busy || !dirty) return;
    busy = true;
    dirty = false;
    firstChange = 0;
    try {
      const id = await source.identity();
      // A static site or development server must never receive journal contents.
      let remote = await request(id);
      if (!remote.token || !/^[a-f0-9]{48}$/.test(remote.token)) throw 503;
      update({ folder: remote.folder, savedAt: remote.savedAt, github: remote.github });
      if (remote.revision !== id.revision) {
        const current = await source.capture();
        if (current.identity.profile !== id.profile) {
          dirty = true;
        } else if (remote.revision > current.identity.revision) {
          // An older restored browser profile may carry an old counter. Preserve both histories.
          await source.forkIfUnchanged(current.identity);
          dirty = true;
        } else if (
          remote.revision < current.identity.revision &&
          (current.book || remote.revision)
        ) {
          if (!current.book) throw 422;
          remote = await request(current.identity, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Rhythm-Revision': String(current.identity.revision),
              'X-Rhythm-Token': remote.token,
            },
            body: JSON.stringify(current.book),
          });
          if (remote.revision !== current.identity.revision || !remote.savedAt) throw 503;
        }
      }
      failures = 0;
      update({
        phase: dirty ? 'pending' : remote.savedAt ? 'saved' : 'empty',
        folder: remote.folder,
        savedAt: remote.savedAt,
      });
    } catch (e) {
      dirty = true;
      failures++;
      update({ phase: e === 413 ? 'too-large' : e === 422 ? 'invalid' : 'retry' });
    } finally {
      busy = false;
      if (dirty)
        schedule(failures ? Math.min(300000, 3000 * 2 ** Math.min(7, failures - 1)) : 1200);
    }
  }
  function start() {
    if (!supported || started) return;
    started = true;
    window.addEventListener('online', wake);
    window.addEventListener('focus', wake);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' || dirty) wake();
    });
    wake(); // Seed existing data, or catch up if a tab closed before the last disk write.
  }
  return {
    change,
    start,
    refresh: wake,
    getStatus: () => status,
    subscribe(f: () => void) {
      observers.add(f);
      return () => {
        observers.delete(f);
      };
    },
  };
}
