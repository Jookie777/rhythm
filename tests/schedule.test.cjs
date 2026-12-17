const test = require('node:test'),
  assert = require('node:assert/strict'),
  initDom = require('./dom.cjs');
test('日程：改时间自动排序，触屏拖动预览后保存，行内删除与撤销也持久化', async () => {
  const dom = initDom(),
    w = dom.window,
    { act, createElement } = require('react'),
    { createRoot } = require('react-dom/client'),
    { within, fireEvent, waitFor } = require('@testing-library/dom');
  const { initialPrefs, newDay, block, keyDate } = require('../src/data/model.ts'),
    store = require('../src/data/store.ts'),
    App = require('../src/App.tsx').default;
  const day = newDay(keyDate()),
    voice = block('练声', 'Music', '', '18:00', '18:30'),
    gym = block('健身', 'Movement', '', '19:00', '20:30'),
    cook = block('做饭', 'Nourishment', '', '21:00', '21:45');
  day.blocks = [cook, gym, voice]; // A previously saved, unsorted plan.
  voice.completedAt = '2026-12-13T18:30:00Z'; // Old checks carry no satisfaction rating.
  await store.restore({ version: 1, days: [day], prefs: initialPrefs(), entries: [] });
  const rect = (y, h) => ({
    x: 0,
    y,
    top: y,
    left: 0,
    right: 500,
    width: 500,
    bottom: y + h,
    height: h,
    toJSON() {
      return {};
    },
  });
  const original = w.HTMLElement.prototype.getBoundingClientRect;
  w.HTMLElement.prototype.getBoundingClientRect = function () {
    const row = this.closest('.draggable-line');
    if (row) return rect(100 + [...row.parentElement.children].indexOf(row) * 70, 70);
    if (this.matches('.sortable-flow')) return rect(100, this.children.length * 70);
    return original.call(this);
  };
  const root = createRoot(document.getElementById('root')),
    db = new (require('dexie').default)('rhythm-fieldnotes');
  await db.open();
  const table = db.table('days'),
    ui = within(document.body),
    click = (el) => act(async () => fireEvent.click(el)),
    btn = (n) => ui.getByRole('button', { name: n, exact: true });
  const remove = async (title) => {
    await click(btn('「' + title + '」的更多操作'));
    await click(ui.getByRole('menuitem', { name: '移除时段', exact: true }));
  };
  const titles = () =>
    ui.getAllByRole('listitem').map((e) => e.querySelector('.block-title').firstChild.textContent);
  const pointer = (type, el, y) =>
    act(async () =>
      fireEvent(
        el,
        new w.PointerEvent(type, {
          clientX: 16,
          clientY: y,
          pointerType: 'touch',
          bubbles: true,
          cancelable: true,
          button: 0,
          buttons: type === 'pointerup' ? 0 : 1,
          isPrimary: true,
          pointerId: 1,
        }),
      ),
    );
  try {
    await act(async () => root.render(createElement(App)));
    assert.deepEqual(titles(), ['练声', '健身', '做饭']);
    assert.ok(ui.getByText('19:00–20:30'));
    const gymFeeling = (label) => btn('「健身」的感受：' + label);
    assert.ok(btn('「练声」的感受：已做，未评价'));
    await click(gymFeeling('未记录'));
    assert.ok(ui.getByRole('dialog', { name: '记录「健身」的感受' }));
    await click(btn('满意'));
    await click(gymFeeling('满意'));
    assert.equal(btn('满意').getAttribute('aria-pressed'), 'true');
    await click(btn('一般'));
    assert.equal(document.activeElement, gymFeeling('一般'));
    assert.deepEqual(store.snapshot().todos, []);
    assert.equal(ui.queryByRole('dialog'), null);
    assert.equal(ui.queryByRole('menu'), null);
    await click(btn('「健身」的更多操作'));
    await act(async () => fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' }));
    assert.equal(document.activeElement.textContent, '复制一份');
    await act(async () => fireEvent.keyDown(document.activeElement, { key: 'Escape' }));
    assert.equal(ui.queryByRole('menu'), null);
    assert.equal(document.activeElement, btn('「健身」的更多操作'));
    await click(btn('「健身」的更多操作'));
    await click(ui.getByRole('menuitem', { name: '复制一份' }));
    assert.ok(ui.getByRole('heading', { name: '复制时段' }));
    assert.equal(ui.getByLabelText('开始时间（选填）').value, '21:45');
    await click(btn('关闭对话框'));
    assert.equal(titles().length, 3);
    await click(btn('编辑「做饭」'));
    await act(async () =>
      fireEvent.change(ui.getByLabelText('开始时间（选填）'), { target: { value: '17:00' } }),
    );
    assert.equal(ui.getByLabelText('结束时间（选填）').value, '17:45');
    await click(btn('保存时段'));
    assert.deepEqual(titles(), ['做饭', '练声', '健身']);
    await act(async () =>
      waitFor(async () => assert.equal((await table.get(day.date)).blocks[0].start, '17:00')),
    );
    await pointer('pointerdown', btn('拖动「健身」'), 275);
    await pointer('pointermove', document, 267);
    await pointer('pointermove', document, 205);
    await waitFor(() => assert.match(ui.getByText(/放开保存/).textContent, /18:00–19:30/));
    assert.equal((await table.get(day.date)).blocks[2].id, gym.id, 'preview must not persist');
    await pointer('pointerup', document, 205);
    // The pointer sensor suppresses the synthetic click for 50 ms after release.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 55)));
    assert.deepEqual(titles(), ['做饭', '健身', '练声']);
    const readTimes = async () =>
      (await table.get(day.date)).blocks.map((b) => [b.title, b.start, b.end]);
    const expected = [
      ['做饭', '17:00', '17:45'],
      ['健身', '18:00', '19:30'],
      ['练声', '20:00', '20:30'],
    ];
    await act(async () => waitFor(async () => assert.deepEqual(await readTimes(), expected)));
    const grip = btn('拖动「练声」');
    grip.focus();
    const key = (el, code) =>
      act(async () =>
        fireEvent.keyDown(el, { code, key: code === 'Space' ? ' ' : code, bubbles: true }),
      );
    await key(grip, 'Space');
    await waitFor(() => assert.ok(grip.closest('.dragging')));
    await key(document, 'ArrowUp');
    await waitFor(() => assert.match(ui.getByText(/放开保存/).textContent, /18:00–18:30/));
    await key(document, 'Escape');
    assert.deepEqual(await readTimes(), expected);
    await remove('健身');
    assert.equal(ui.queryByRole('dialog'), null);
    assert.deepEqual(titles(), ['做饭', '练声']);
    await act(async () =>
      waitFor(async () => assert.equal((await table.get(day.date)).blocks.length, 2)),
    );
    await click(btn('撤销'));
    await act(async () => waitFor(async () => assert.deepEqual(await readTimes(), expected)));
    await act(async () => store.boot());
    assert.deepEqual(titles(), ['做饭', '健身', '练声']);
    assert.ok(gymFeeling('一般'));
    const backup = store.checkBackup(JSON.stringify(store.snapshot()));
    await act(async () => store.restore(backup));
    const nav = within(ui.getByRole('navigation', { name: '主导航', exact: true }));
    await click(nav.getByRole('link', { name: '回望', exact: true }));
    assert.ok(ui.getByRole('button', { name: '18:00–19:30 健身，一般' }));
    assert.ok(ui.getByRole('button', { name: /练声，已做，未评价/ }));
    await click(nav.getByRole('link', { name: '今日', exact: true }));
    await click(gymFeeling('一般'));
    assert.deepEqual(
      within(ui.getByRole('dialog'))
        .getAllByRole('button', { pressed: false })
        .map((b) => b.textContent),
      ['满意', '基本没做'],
    );
    await click(btn('基本没做'));
    await click(gymFeeling('基本没做'));
    await act(async () => fireEvent.keyDown(document.activeElement, { key: 'Escape' }));
    assert.equal(ui.queryByRole('dialog'), null);
    assert.equal(document.activeElement, gymFeeling('基本没做'));
    await click(gymFeeling('基本没做'));
    await click(btn('清除记录'));
    assert.ok(gymFeeling('未记录'));
    for (const name of ['练声', '健身', '做饭']) await remove(name);
    assert.ok(ui.getByText('今天想把时间留给什么？'));
    await click(btn('撤销'));
    assert.deepEqual(titles(), ['做饭']);
  } finally {
    await act(async () => root.unmount());
    db.close();
    dom.window.close();
  }
});
