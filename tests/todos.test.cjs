const test = require('node:test');
const assert = require('node:assert/strict');
const initDom = require('./dom.cjs');

test('生活待办只记一次：排到所选日期、挂入时段、跨清单勾选、移除时段和撤销', async () => {
  const dom = initDom(),
    { act, createElement } = require('react'),
    { createRoot } = require('react-dom/client');
  const { within, fireEvent } = require('@testing-library/dom');
  const store = require('../src/data/store.ts'),
    { newDay, initialPrefs, keyDate, offset, block, dateLabel } = require('../src/data/model.ts');
  const App = require('../src/App.tsx').default,
    today = keyDate(),
    tomorrow = offset(today, 1);
  const d = newDay(today),
    shared = block('处理杂务', 'Focus', '', '17:00', '18:00');
  d.blocks.push(shared);
  await store.restore({ version: 3, days: [d], entries: [], prefs: initialPrefs(), todos: [] });
  const root = createRoot(document.getElementById('root')),
    ui = within(document.body);
  const daily = () => within(ui.getByRole('region', { name: "Today's TODOs", exact: true })),
    life = () => within(ui.getByRole('region', { name: 'Life TODOs', exact: true })),
    dialog = () => within(ui.getByRole('dialog'));
  const timeline = () => within(ui.getByRole('region', { name: '有开始时间的行程' }));
  const click = (el) => act(async () => fireEvent.click(el));
  const fill = (el, value) => act(async () => fireEvent.change(el, { target: { value } }));
  const button = (area, name) => area.getByRole('button', { name, exact: true });
  const press = (area, name) => click(button(area, name));
  const capture = async (area, label, submit, title) => {
    await fill(area.getByLabelText(label), title);
    await press(area, submit);
  };
  const menu = async (area, label, action) => {
    await press(area, label);
    await click(ui.getByRole('menuitem', { name: action, exact: true }));
  };
  const data = () => store.snapshot().todos,
    find = (title) => data().find((t) => t.title === title);
  const cb = (area, title) => area.getByRole('checkbox', { name: '完成「' + title + '」' });
  const more = (title) => '待办「' + title + '」的更多操作';
  try {
    await act(async () => root.render(createElement(App)));
    // The two lists can be used together without switching context or losing a draft.
    await fill(life().getByLabelText('添加一件以后想做的事'), '先想想');
    await capture(daily(), '添加一件当天的小事', '添加当天待办', '回一条消息');
    assert.equal(life().getByLabelText('添加一件以后想做的事').value, '先想想');
    assert.equal(find('回一条消息').blockId, null);
    await capture(life(), '添加一件以后想做的事', '添加生活待办', '预约签证');
    assert.equal(find('预约签证').date, null);
    await press(life(), '排到今天');
    // Choose the right row when several unassigned tasks can be scheduled.
    await press(within(cb(daily(), '预约签证').closest('.todo-line')), '放进行程');
    await click(dialog().getByRole('radio', { name: /处理杂务/ }));
    await press(dialog(), '放进这个时段');
    assert.equal(find('预约签证').blockId, shared.id);
    await click(cb(timeline(), '预约签证'));
    assert.ok(find('预约签证').completedAt);
    assert.equal(data().length, 2);
    const completed = (area) => within(area.getByRole('group', { name: '已完成' }));
    const checkedNames = (area) =>
      completed(area)
        .getAllByRole('checkbox', { checked: true })
        .map((el) => el.getAttribute('aria-label'));
    assert.deepEqual(checkedNames(life()), ['完成「预约签证」']);
    assert.equal(cb(completed(daily()), '预约签证').closest('details'), null);
    // Finish the earlier-created task later. Rechecking the other one must reorder them again.
    await act(async () =>
      store.putTodo({ ...find('预约签证'), completedAt: '2020-01-01T12:00:00Z' }),
    );
    await click(cb(daily(), '回一条消息'));
    assert.deepEqual(checkedNames(daily()), ['完成「回一条消息」', '完成「预约签证」']);
    await click(cb(life(), '预约签证'));
    await act(async () =>
      store.putTodo({ ...find('回一条消息'), completedAt: '2020-01-02T12:00:00Z' }),
    );
    await click(cb(timeline(), '预约签证'));
    assert.deepEqual(checkedNames(daily()), ['完成「预约签证」', '完成「回一条消息」']);
    await click(cb(daily(), '回一条消息'));
    assert.equal(cb(daily(), '预约签证').checked, true);
    assert.equal(cb(life(), '预约签证').checked, true);
    await click(cb(life(), '预约签证'));
    assert.equal(cb(timeline(), '预约签证').checked, false);
    assert.equal(cb(daily(), '预约签证').checked, false);
    await menu(timeline(), '「处理杂务」的更多操作', '移除时段');
    assert.equal(find('预约签证').blockId, null);
    assert.equal(find('预约签证').date, today);
    await press(ui, '撤销');
    assert.equal(find('预约签证').blockId, shared.id);
    // The block entry point can create a task or attach one already on the day.
    await menu(timeline(), '「处理杂务」的更多操作', '时段待办');
    await capture(dialog(), '给这个时段加一件事', '添加时段待办', '整理证件');
    await fill(dialog().getByLabelText('从当天待办中挑选'), find('回一条消息').id);
    await press(dialog(), '关联到这个时段');
    await press(dialog(), '关闭对话框');
    assert.equal(find('回一条消息').blockId, shared.id);
    assert.ok(find('整理证件').blockId);
    const sharedBlock = within(timeline().getByRole('group', { name: '处理杂务' }));
    assert.equal(sharedBlock.getAllByRole('checkbox', { name: /^完成「/ }).length, 3);
    const whole = sharedBlock.getByRole('checkbox', { name: '完成时段「处理杂务」' });
    await click(whole);
    assert.equal(whole.checked, true);
    assert.equal(cb(sharedBlock, '整理证件').checked, false);
    await click(sharedBlock.getByText('整理证件'));
    assert.equal(ui.queryByRole('dialog'), null);
    assert.equal(cb(completed(daily()), '整理证件').checked, true);
    await click(whole);
    assert.equal(whole.checked, false);
    assert.equal(cb(sharedBlock, '整理证件').checked, true);
    // Moving to a date with no Day record is valid. It still appears in the calendar.
    await menu(life(), more('预约签证'), '编辑与安排');
    await fill(dialog().getByLabelText('安排在哪一天（可以留空）'), tomorrow);
    await press(dialog(), '保存待办');
    assert.equal(find('预约签证').blockId, null);
    assert.equal(find('预约签证').date, tomorrow);
    await fill(life().getByLabelText('添加一件以后想做的事'), '周末学一首歌');
    await press(ui, dateLabel(today));
    await press(dialog(), dateLabel(tomorrow));
    assert.equal(life().getByLabelText('添加一件以后想做的事').value, '周末学一首歌');
    assert.equal(daily().queryByLabelText('完成「回一条消息」'), null);
    await press(daily(), '放进行程');
    await fill(dialog().getByLabelText('预计用时（分钟）'), '45');
    await fill(dialog().getByLabelText('开始时间（可自动安排）'), '11:00');
    await press(dialog(), '加入行程');
    assert.ok(timeline().getByText('11:00–11:45'));
    assert.ok(cb(timeline(), '预约签证'));
    // A conflicting custom start cannot be committed.
    await capture(daily(), '添加一件当天的小事', '添加当天待办', '打印行程单');
    await press(daily(), '放进行程');
    await click(dialog().getByRole('radio', { name: '单独留一段时间' }));
    await fill(dialog().getByLabelText('开始时间（可自动安排）'), '11:15');
    assert.ok(button(dialog(), '加入行程').disabled);
    assert.match(dialog().getByRole('alert').textContent, /重叠/);
    await press(dialog(), '关闭对话框');
    await menu(daily(), more('打印行程单'), '移入生活待办');
    assert.equal(find('打印行程单').date, null);
    await menu(life(), more('打印行程单'), '移除待办');
    assert.equal(find('打印行程单'), undefined);
    await press(life(), '撤销移除');
    assert.equal(find('打印行程单').scope, 'life');
    await menu(life(), more('预约签证'), '暂不安排日期');
    assert.deepEqual(
      [find('预约签证').scope, find('预约签证').date, find('预约签证').blockId],
      ['life', null, null],
    );
    assert.equal(timeline().queryAllByRole('checkbox', { name: /^完成「/ }).length, 0);
    assert.equal(timeline().getByRole('checkbox', { name: /^完成时段「/ }).checked, false);
    assert.ok(timeline().getByText('11:00–11:45'), 'a time block is independently editable');
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
