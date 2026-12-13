import { ordered } from './catalog';
import { localizedDay, localizedPrefs } from './legacyCopy';
import Dexie, { type Table } from 'dexie';
import { useSyncExternalStore } from 'react';
import {
  initialPrefs,
  keyDate,
  newDay,
  backupSchema,
  type Day,
  type Entry,
  type Prefs,
  type Backup,
} from './model';
class LocalBook extends Dexie {
  days!: Table<Day, string>;
  entries!: Table<Entry, string>;
  settings!: Table<{ id: string; value: Prefs }, string>;
  constructor() {
    super('rhythm-fieldnotes');
    this.version(1).stores({ days: 'date', entries: 'id, date, at', settings: 'id' });
  }
}
function chronological(day: Day): Day {
  const blocks = ordered(day.blocks);
  return blocks.every((b, i) => b === day.blocks[i]) ? day : { ...day, blocks };
}
const db = new LocalBook(),
  subscribers = new Set<() => void>();
type State = {
  ready: boolean;
  days: Record<string, Day>;
  entries: Record<string, Entry>;
  prefs: Prefs;
  pending: number;
  error: string;
};
let state: State = {
  ready: false,
  days: {},
  entries: {},
  prefs: initialPrefs(),
  pending: 0,
  error: '',
};
const emit = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  subscribers.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subscribers.add(f);
  return () => {
    subscribers.delete(f);
  };
};
export const useBook = () => useSyncExternalStore(subscribe, () => state);
let chain = Promise.resolve();
const channel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('rhythm-updates') : null;
async function read() {
  const [days, entries, pref] = await db.transaction('r', db.days, db.entries, db.settings, () =>
    Promise.all([db.days.toArray(), db.entries.toArray(), db.settings.get('profile')]),
  );
  if (!state.pending)
    emit({
      ready: true,
      days: Object.fromEntries(days.map((d) => [d.date, chronological(localizedDay(d))])),
      entries: Object.fromEntries(entries.map((e) => [e.id, e])),
      prefs: pref ? localizedPrefs(pref.value) : initialPrefs(),
    });
}
channel?.addEventListener('message', () => {
  void chain.then(read).catch(() => emit({ error: '未能刷新本机手记。' }));
});
export async function boot() {
  try {
    await read();
  } catch {
    emit({ ready: true, error: '浏览器无法读取本地存储。离开前请导出备份。' });
  }
}
function write(op: () => Promise<unknown>) {
  emit({ pending: state.pending + 1 });
  chain = chain.then(async () => {
    try {
      await op();
      channel?.postMessage('changed');
    } catch {
      emit({ error: '本机暂时无法保存更改。离开前请导出备份。' });
    } finally {
      emit({ pending: state.pending - 1 });
    }
  });
}
export function setDay(value: Day) {
  const day = chronological(value);
  emit({ days: { ...state.days, [day.date]: day } });
  write(() => db.days.put(day));
}
export function setPrefs(prefs: Prefs) {
  emit({ prefs });
  write(() => db.settings.put({ id: 'profile', value: prefs }));
}
export function setEntry(entry: Entry) {
  emit({ entries: { ...state.entries, [entry.id]: entry } });
  write(() => db.entries.put(entry));
}
export function deleteEntry(id: string) {
  const entries = { ...state.entries };
  delete entries[id];
  emit({ entries });
  write(() => db.entries.delete(id));
}
export function exportBook() {
  const data: Backup = {
    version: 2,
    days: Object.values(state.days),
    entries: Object.values(state.entries),
    prefs: state.prefs,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = '节律备份-' + keyDate() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export const checkBackup = (raw: string) => backupSchema.parse(JSON.parse(raw));
export async function restore(v: Backup) {
  await chain;
  await db.transaction('rw', db.days, db.entries, db.settings, async () => {
    await db.days.clear();
    await db.entries.clear();
    await db.days.bulkPut(v.days);
    await db.entries.bulkPut(v.entries);
    await db.settings.put({ id: 'profile', value: v.prefs });
  });
  await read();
  emit({ error: '' });
  channel?.postMessage('changed');
}
export function updateDay(key: string, fn: (d: Day) => Day) {
  setDay(fn(state.days[key] ?? newDay(key)));
}
window.addEventListener('beforeunload', (e) => {
  if (state.pending || state.error) {
    e.preventDefault();
    e.returnValue = '';
  }
});
