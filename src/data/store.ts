import { extractLegacyTasks, reconcileTodos } from './todos';
import { ordered } from './catalog';
import { localizedDay, localizedPrefs } from './legacyCopy';
import Dexie, { type Table } from 'dexie';
import { useSyncExternalStore } from 'react';
import { createDiskBackup, type Identity } from './diskBackup';
import {
  initialPrefs,
  withCurrentProtocols,
  keyDate,
  newDay,
  backupSchema,
  type Day,
  type Entry,
  type Prefs,
  type Backup,
  type Todo,
} from './model';
class LocalBook extends Dexie {
  days!: Table<Day, string>;
  entries!: Table<Entry, string>;
  todos!: Table<Todo, string>;
  settings!: Table<{ id: string; value: Prefs }, string>;
  backupMeta!: Table<Identity & { key: string }, string>;
  constructor() {
    super('rhythm-fieldnotes');
    this.version(1).stores({ days: 'date', entries: 'id, date, at', settings: 'id' });
    this.version(2)
      .stores({ todos: 'id,date,scope' })
      .upgrade(async (tx) => {
        const table = tx.table<Day, string>('days'),
          todos = tx.table<Todo, string>('todos');
        for (const original of await table.toArray()) {
          const { day, added } = extractLegacyTasks(original);
          if (day !== original) {
            await table.put(day);
            if (added.length) await todos.bulkPut(added);
          }
        }
      });
    this.version(3).stores({ backupMeta: 'key' });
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
  todos: Record<string, Todo>;
  pending: number;
  error: string;
};
let state: State = {
  ready: false,
  days: {},
  entries: {},
  todos: {},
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
const rows = () =>
  Promise.all([
    db.days.toArray(),
    db.entries.toArray(),
    db.settings.get('profile').then((row) => row && withCurrentProtocols(row.value)),
    db.todos.toArray(),
  ]);
const newIdentity = () => ({ key: 'disk', profile: crypto.randomUUID(), revision: 1 });
const diskBackup = createDiskBackup({
  identity: () =>
    db.transaction('rw', db.backupMeta, async () => {
      const existing = await db.backupMeta.get('disk');
      if (existing) return existing;
      const fresh = newIdentity();
      await db.backupMeta.add(fresh);
      return fresh;
    }),
  capture: () =>
    db.transaction('r', db.tables, async () => {
      const [[days, entries, prefs, todos], identity] = await Promise.all([
        rows(),
        db.backupMeta.get('disk'),
      ]);
      if (!identity) throw new Error('missing backup identity');
      const hasData =
        days.length || entries.length || todos.length || prefs || identity.revision > 1;
      const book: Backup | null = hasData
        ? { version: 3, days, entries, todos, prefs: prefs ?? initialPrefs() }
        : null;
      return { identity, book };
    }),
  forkIfUnchanged: (old) =>
    db.transaction('rw', db.backupMeta, async () => {
      const current = await db.backupMeta.get('disk');
      if (current?.profile === old.profile && current.revision === old.revision)
        await db.backupMeta.put(newIdentity());
    }),
});
export const useBackupStatus = () =>
  useSyncExternalStore(diskBackup.subscribe, diskBackup.getStatus);
export const refreshBackupStatus = diskBackup.refresh;
async function read() {
  const [days, entries, pref, todos] = await db.transaction(
    'r',
    [db.days, db.entries, db.settings, db.todos],
    rows,
  );
  if (!state.pending)
    emit({
      ready: true,
      days: Object.fromEntries(days.map((d) => [d.date, chronological(localizedDay(d))])),
      entries: Object.fromEntries(entries.map((e) => [e.id, e])),
      todos: Object.fromEntries(todos.map((t) => [t.id, t])),
      prefs: pref ? localizedPrefs(pref) : initialPrefs(),
    });
}
channel?.addEventListener('message', () => {
  diskBackup.change();
  void chain.then(read).catch(() => emit({ error: '未能刷新本机手记。' }));
});
export async function boot() {
  try {
    await read();
    diskBackup.start();
  } catch {
    emit({ ready: true, error: '浏览器无法读取本地存储。离开前请导出备份。' });
  }
}
// Commit the data and its backup revision together, including across concurrent tabs.
async function commit(op: () => Promise<unknown>) {
  await db.transaction('rw', db.tables, async () => {
    await op();
    await db.backupMeta
      .where('key')
      .equals('disk')
      .modify((m) => {
        m.revision++;
      });
  });
  diskBackup.change();
}
function write(op: () => Promise<unknown>) {
  emit({ pending: state.pending + 1 });
  chain = chain.then(async () => {
    try {
      await commit(op);
      channel?.postMessage('changed');
    } catch {
      emit({ error: '本机暂时无法保存更改。离开前请导出备份。' });
    } finally {
      emit({ pending: state.pending - 1 });
    }
  });
}
export function setDay(value: Day, edits: Todo[] = []) {
  const migrated = extractLegacyTasks(chronological(value)),
    day = migrated.day;
  const changes = reconcileTodos(day, state.todos, [...migrated.added, ...edits]);
  const days = { ...state.days, [day.date]: day };
  if (changes.length) {
    const todos = { ...state.todos };
    for (const t of changes) todos[t.id] = t;
    emit({ days, todos });
    write(() =>
      db.transaction('rw', db.days, db.todos, async () => {
        await db.days.put(day);
        await db.todos.bulkPut(changes);
      }),
    );
  } else {
    emit({ days });
    write(() => db.days.put(day));
  }
}
export function putTodo(todo: Todo) {
  const t =
    todo.blockId &&
    (!todo.date || !state.days[todo.date]?.blocks.some((b) => b.id === todo.blockId))
      ? { ...todo, blockId: null }
      : todo;
  emit({ todos: { ...state.todos, [t.id]: t } });
  write(() => db.todos.put(t));
}
export function deleteTodo(id: string) {
  const todos = { ...state.todos };
  delete todos[id];
  emit({ todos });
  write(() => db.todos.delete(id));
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
export function snapshot(): Backup {
  return {
    version: 3,
    todos: Object.values(state.todos),
    days: Object.values(state.days),
    entries: Object.values(state.entries),
    prefs: state.prefs,
  };
}
export function exportBook() {
  const data = snapshot();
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
  const imported = v.days.map(extractLegacyTasks);
  const todos = new Map(imported.flatMap((x) => x.added).map((t) => [t.id, t]));
  for (const t of v.todos ?? []) todos.set(t.id, t);
  await commit(async () => {
    await db.days.clear();
    await db.entries.clear();
    await db.todos.clear();
    await db.days.bulkPut(imported.map((x) => x.day));
    await db.todos.bulkPut([...todos.values()]);
    await db.entries.bulkPut(v.entries);
    await db.settings.put({ id: 'profile', value: v.prefs });
  });
  await read();
  emit({ error: '' });
  channel?.postMessage('changed');
}
export function updateDay(key: string, fn: (d: Day) => Day, edits: Todo[] = []) {
  setDay(fn(state.days[key] ?? newDay(key)), edits);
}
window.addEventListener('beforeunload', (e) => {
  if (state.pending || state.error) {
    e.preventDefault();
    e.returnValue = '';
  }
});
