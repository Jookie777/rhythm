const test = require('node:test'),
  assert = require('node:assert/strict'),
  initDom = require('./dom.cjs');

test('从旧数据库和第 1、2 版备份迁移小任务；新版备份和重新读取保留关联与完成状态', async () => {
  const dom = initDom(),
    Dexie = require('dexie').default;
  const { block, newDay, initialPrefs } = require('../src/data/model.ts');
  const day = newDay('2025-01-03'),
    active = block('处理杂务', 'Focus'),
    archived = block('原来的时段', 'Rest');
  active.tasks = ['找证件', '  ', '打开预约页面'];
  archived.tasks = ['旧的想法'];
  day.blocks = [active];
  day.archived = [archived];
  const prefs = initialPrefs();
  prefs.templates = [{ id: 'weekend', title: '周末', mode: 'Slow', blocks: [active] }];
  const old = new Dexie('rhythm-fieldnotes');
  old.version(1).stores({ days: 'date', entries: 'id, date, at', settings: 'id' });
  await old.table('days').put(day);
  await old.table('settings').put({ id: 'profile', value: prefs });
  old.close();
  const store = require('../src/data/store.ts');
  const snapshot = () => store.snapshot(),
    clone = (v) => JSON.parse(JSON.stringify(v));
  try {
    await store.boot();
    const baseline = snapshot();
    assert.deepEqual(
      baseline.todos.map((t) => t.title),
      ['找证件', '打开预约页面'],
    );
    assert.deepEqual(baseline.days[0].blocks[0].tasks, []);
    assert.deepEqual(baseline.days[0].archived[0].tasks, archived.tasks);
    assert.deepEqual(baseline.prefs.templates[0].blocks[0].tasks, active.tasks);
    await store.boot();
    assert.deepEqual(snapshot().todos, baseline.todos);
    for (const version of [1, 2]) {
      const legacy = store.checkBackup(
        JSON.stringify({ version, days: [day], entries: [], prefs }),
      );
      await store.restore(legacy);
      assert.deepEqual(snapshot(), baseline);
    }
    const one = baseline.todos[0],
      two = baseline.todos[1],
      stamp = '2025-01-03T11:00:00.000Z';
    store.putTodo({ ...one, scope: 'life', completedAt: stamp });
    // A replan archives the block. Both underlying tasks survive the same transaction.
    store.updateDay(day.date, (d) => ({
      ...d,
      archived: [...d.archived, ...d.blocks],
      blocks: [],
    }));
    const expected = snapshot();
    assert.equal(expected.version, 3);
    assert.deepEqual(
      expected.todos.map((t) => t.blockId),
      [null, null],
    );
    assert.deepEqual(
      [expected.todos[0].date, expected.todos[0].scope, expected.todos[0].completedAt],
      [day.date, 'life', stamp],
    );
    const persisted = new Dexie('rhythm-fieldnotes');
    await persisted.open();
    try {
      const { waitFor } = require('@testing-library/dom');
      await waitFor(async () => {
        assert.deepEqual(await persisted.table('todos').toArray(), expected.todos);
        assert.deepEqual((await persisted.table('days').get(day.date)).blocks, []);
      });
    } finally {
      persisted.close();
    }
    await store.boot();
    assert.deepEqual(snapshot(), expected);
    const restored = store.checkBackup(JSON.stringify(expected));
    store.deleteTodo(one.id);
    await store.restore(restored);
    assert.deepEqual(snapshot(), expected);
    const invalid = [
      { ...expected, todos: undefined },
      { ...expected, todos: [one, one] },
      { ...expected, todos: [{ ...two, blockId: 'missing' }] },
      { ...expected, todos: [{ ...two, blockId: null, date: null }] },
    ];
    for (const v of invalid) assert.throws(() => store.checkBackup(JSON.stringify(v)));
    assert.deepEqual(snapshot(), expected);
    // A saved legacy template produces fresh day-specific todos only when applied.
    const other = newDay('2025-01-05');
    store.setDay({ ...other, blocks: clone(prefs.templates[0].blocks) });
    assert.equal(snapshot().todos.length, 4);
    const reapplied = snapshot().days.find((d) => d.date === other.date);
    store.setDay(reapplied);
    assert.equal(snapshot().todos.length, 4);
  } finally {
    dom.window.close();
  }
});
