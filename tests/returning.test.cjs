const test = require('node:test');
const assert = require('node:assert/strict');
const initDom = require('./dom.cjs');

test('从昨天接着排，把旧待办挪进今天，按时段重排；随手记和调整经验可以回来重读', async () => {
  const dom = initDom();
  const { act, createElement } = require('react');
  const { createRoot } = require('react-dom/client');
  const { within, fireEvent } = require('@testing-library/dom');
  const store = require('../src/data/store.ts');
  const {
    block,
    newDay,
    initialPrefs,
    keyDate,
    dateLabel,
    offset,
    withBlockFeeling,
  } = require('../src/data/model.ts');
  const App = require('../src/App.tsx').default;
  const today = keyDate(),
    yesterday = offset(today, -1);
  const source = newDay(yesterday);
  const stamp = new Date().toISOString();
  source.blocks = [
    withBlockFeeling(block('练声', 'Music', '', '07:00', '07:30'), 'neutral'),
    block('晚饭', 'Connection', '', '18:00', '19:30'),
  ];
  source.moments = [
    { at: stamp, mind: 'Calm', energy: '', sleep: '', quality: '', note: '工作到傍晚' },
  ];
  const old = {
    id: 'old',
    date: yesterday,
    at: stamp,
    updated: stamp,
    source: 'Free writing',
    title: '河边',
    body: '沿着河边走到咖啡馆',
    tags: '散步',
  };
  const todo = {
    id: 'passport',
    scope: 'day',
    blockId: source.blocks[0].id,
    title: '取护照',
    createdAt: stamp,
    date: yesterday,
    completedAt: null,
  };
  await store.restore({
    version: 3,
    days: [source],
    entries: [old],
    prefs: initialPrefs(),
    todos: [todo],
  });
  const root = createRoot(document.getElementById('root'));
  const ui = within(document.body),
    main = () => within(ui.getByRole('main')),
    dlg = () => within(ui.getByRole('dialog'));
  const click = (el) => act(async () => fireEvent.click(el));
  const press = (area, name) => click(area.getByRole('button', { name, exact: true }));
  const fill = (field, value) => act(async () => fireEvent.change(field, { target: { value } }));
  const nav = (name) =>
    click(within(ui.getByRole('navigation', { name: '主导航' })).getByRole('link', { name }));
  const readDay = (key) => store.snapshot().days.find((d) => d.date === key);
  try {
    await act(async () => root.render(createElement(App)));
    await press(main(), /沿用前一天/);
    assert.equal(readDay(today), undefined);
    await press(dlg(), '加入当天行程');
    assert.equal(readDay(today).blocks[0].feeling, undefined);
    assert.equal(store.snapshot().todos[0].date, yesterday);
    await click(main().getByText('从昨天挑选'));
    await press(main(), '取护照');
    assert.equal(store.snapshot().todos[0].date, today);
    assert.equal(store.snapshot().todos[0].blockId, null);
    await press(main(), '重排余下时间');
    await fill(dlg().getByLabelText('从几点开始'), '15:00');
    await click(dlg().getByText(/从之前的/));
    await click(dlg().getByRole('checkbox', { name: /练声/ }));
    await fill(dlg().getByLabelText('再加一件事（选填）'), '走到公园');
    await press(dlg(), '采用这个安排');
    assert.deepEqual(
      readDay(today).blocks.map((b) => [b.title, b.start]),
      [
        ['走到公园', '15:00'],
        ['练声', '15:30'],
        ['晚饭', '18:00'],
      ],
    );
    await press(main(), '随手写几句');
    assert.equal(store.snapshot().entries.length, 1);
    await fill(dlg().getByLabelText('随手记正文'), '刚才在公园');
    await press(dlg(), '展开写');
    await fill(main().getByLabelText('手记正文'), '刚才在公园，想到一件事。');
    await press(main(), '写一篇手记');
    await fill(main().getByLabelText('手记正文'), '    ');
    assert.equal(main().getByLabelText('手记正文').value, '    ');
    await nav('今日');
    assert.equal(store.snapshot().entries.length, 2);
    await nav('手记');
    assert.equal(main().getByLabelText('手记正文').value, '刚才在公园，想到一件事。');
    await fill(main().getByLabelText('搜索手记或标签'), '咖啡馆');
    await press(main(), /河边/);
    assert.equal(main().getByLabelText('手记正文').value, old.body);
    assert.equal(main().getByLabelText('搜索手记或标签').value, '咖啡馆');
    await press(ui, '找回节奏');
    await press(dlg(), '刷手机停不下来');
    await press(dlg(), '一次看完');
    assert.equal(dlg().getAllByRole('listitem').length, 3);
    await press(dlg(), '完成这次调整');
    await press(dlg(), '有帮助');
    await fill(dlg().getByLabelText('想留给下次的经验（选填）'), '把手机留在客厅');
    await press(dlg(), '收入手册，下次遇到时提醒我');
    assert.equal(dlg().getByLabelText('在哪种情境下提醒我').value, 'scroll');
    await press(dlg(), '保存');
    assert.equal(main().getByLabelText('手记正文').value, old.body);
    await press(ui, '找回节奏');
    await press(dlg(), '刷手机停不下来');
    assert.ok(dlg().getByText('“把手机留在客厅”'));
    await press(dlg(), '关闭对话框');
    await press(ui, '找回节奏');
    await press(dlg(), /继续「刷手机停不下来」/);
    await press(dlg(), '今天先到这里');
    await press(dlg(), '完成');
    assert.equal(readDay(today).resets.length, 2);
    assert.equal(readDay(yesterday).resets.length, 0);
    await nav('今日');
    await click(main().getByText('工作到傍晚'));
    await fill(dlg().getByLabelText('此刻的想法（选填）'), '公园的长椅');
    await press(dlg(), '保存修改');
    assert.equal(readDay(yesterday).moments.length, 1);
    assert.equal(readDay(yesterday).moments[0].note, '公园的长椅');
    await press(main(), dateLabel(yesterday));
    assert.match(
      dlg()
        .getByRole('button', { name: dateLabel(today) })
        .getAttribute('aria-description'),
      /有手记/,
    );
    await press(dlg(), dateLabel(today));
    await nav('回望');
    await press(main(), '工作与练习');
    assert.ok(main().getByRole('button', { name: /15:30–16:00 练声/ }));
    assert.equal(main().queryByRole('button', { name: /晚饭/ }), null);
    await press(main(), '四周记录');
    assert.ok(dlg().getByText(/公园的长椅/));
    assert.ok(dlg().getByText(/刷手机停不下来 · 2 次/));
    await press(dlg(), '关闭对话框');
    await nav('今日');
    await press(main(), '调整「晚饭」时间');
    await fill(dlg().getByLabelText('开始时间（选填）'), '23:30');
    assert.equal(dlg().getByLabelText('结束时间（次日）').value, '01:00');
    await fill(dlg().getByLabelText('结束时间（次日）'), '00:30');
    await press(dlg(), '保存时段');
    assert.ok(main().getByText('23:30–次日 00:30'));
    await press(main(), '编辑「晚饭」');
    await press(dlg(), '暂不定时间');
    assert.equal(dlg().getByLabelText('开始时间（选填）').value, '');
    await press(dlg(), '关闭对话框');
    assert.equal(readDay(today).blocks.at(-1).overnight, true);
    const data = store.checkBackup(JSON.stringify(store.snapshot()));
    await act(async () => store.restore(data));
    assert.equal(readDay(today).resets[0].note, '把手机留在客厅');
    assert.equal(store.snapshot().entries.length, 2);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
