const test = require('node:test'),
  assert = require('node:assert/strict'),
  initDom = require('./dom.cjs');

test('状态日志按所选日期和实际时间展示；手册及编辑框逐层收起，保留日期和草稿', async () => {
  const dom = initDom(),
    { act, createElement } = require('react'),
    { createRoot } = require('react-dom/client');
  const { within, fireEvent } = require('@testing-library/dom');
  const store = require('../src/data/store.ts'),
    m = require('../src/data/model.ts'),
    App = require('../src/App.tsx').default;
  const key = m.offset(m.keyDate(), -1),
    d = m.newDay(key);
  d.check = {
    at: new Date(key + 'T08:00').toISOString(),
    energy: 'Steady',
    mind: 'Calm',
    sleep: '7',
    quality: 'Restful',
    note: '早晨的记录',
  };
  await store.restore({ version: 3, days: [d], entries: [], prefs: m.initialPrefs(), todos: [] });
  const root = createRoot(document.getElementById('root')),
    ui = within(document.body),
    main = () => within(ui.getByRole('main'));
  const button = (q, n) => q.getByRole('button', { name: n, exact: true }),
    click = (el) => act(async () => fireEvent.click(el)),
    fill = (el, value) => act(async () => fireEvent.change(el, { target: { value } }));
  const log = () => within(dlg('状态记录').getByRole('list', { name: '当天的状态记录' }));
  const dlg = (name) => within(ui.getByRole('dialog', { name, exact: true }));
  const cancel = (el) => act(async () => fireEvent(el, new Event('cancel', { cancelable: true })));
  try {
    await act(async () => root.render(createElement(App)));
    await click(button(main(), '前一天'));
    const momentsTab = button(main(), '状态记录');
    assert.equal(momentsTab.getAttribute('aria-expanded'), 'false');
    assert.equal(main().queryByText('早晨的记录'), null);
    assert.ok(main().getByRole('heading', { name: '当天行程' }));
    momentsTab.focus();
    await click(momentsTab);
    assert.equal(momentsTab.getAttribute('aria-expanded'), 'true');
    assert.ok(log().getByText('平静 · 精力平稳 · 睡眠 7 小时 · 睡得安稳'));
    const text = '第一次弹顺了这一段。\n明天再试一次。';
    // A backfilled entry belongs between the morning and evening records.
    for (const [time, mood, note] of [
      ['20:05', '激动', text],
      ['12:10', '开心', '午休散步'],
    ]) {
      await click(button(dlg('状态记录'), '记下状态'));
      const form = dlg('现在感觉怎么样？');
      assert.ok(button(form, '亢奋'));
      await fill(form.getByLabelText('记录时间'), time);
      await click(button(form, mood));
      await fill(form.getByLabelText('此刻的想法（选填）'), note);
      await click(button(form, '记下此刻'));
    }
    assert.equal(ui.getAllByRole('dialog').length, 1);
    let rows = log().getAllByRole('listitem');
    assert.deepEqual(
      rows.map((r) => r.querySelector('time').textContent),
      ['20:05', '12:10', '08:00'],
    );
    assert.equal(rows[0].querySelector('.moment-note').textContent, text);
    assert.ok(within(rows[1]).getByText('开心'));
    await click(button(dlg('状态记录'), '回到今天'));
    assert.ok(dlg('状态记录').getByText('这一天还没有状态记录。'));
    await click(button(dlg('状态记录'), '前一天'));
    assert.ok(log().getByText('早晨的记录'));
    await cancel(ui.getByRole('dialog', { name: '状态记录' }));
    assert.equal(document.activeElement, momentsTab);
    assert.equal(momentsTab.getAttribute('aria-expanded'), 'false');
    assert.equal(main().queryByRole('list', { name: '当天的状态记录' }), null);
    const draft = main().getByLabelText('添加一件当天的小事');
    await fill(draft, '还没按添加');
    const tab = button(ui, '生活手册');
    tab.focus();
    await click(tab);
    assert.equal(tab.getAttribute('aria-expanded'), 'true');
    assert.equal(location.hash, '#today');
    const book = () => dlg('生活手册');
    await click(button(book(), '调整方法'));
    let add = button(book(), '添加方法');
    add.focus();
    await click(add);
    await cancel(ui.getByRole('dialog', { name: '编辑调整方法' }));
    assert.equal(document.activeElement, add);
    assert.equal(ui.getAllByRole('dialog').length, 1);
    await click(add);
    const form = dlg('编辑调整方法');
    await fill(form.getByLabelText('遇到什么情况'), '练习结束');
    await fill(form.getByLabelText('具体步骤（每行一步）'), '收好乐谱');
    await click(button(form, '保存调整方法'));
    assert.ok(book().getByText('练习结束'));
    await click(button(book(), '设备与备份'));
    await click(button(book(), '导出或恢复'));
    await click(button(dlg('留一份备份'), '关闭对话框'));
    assert.ok(book().getByLabelText('外观'));
    await click(button(book(), '收起生活手册'));
    assert.equal(tab.getAttribute('aria-expanded'), 'false');
    assert.equal(document.activeElement, tab);
    assert.equal(main().getByLabelText('添加一件当天的小事'), draft);
    assert.equal(draft.value, '还没按添加');
    await click(momentsTab);
    assert.ok(log().getByText('午休散步'));
    await click(button(dlg('状态记录'), '收起状态记录'));
    assert.equal(draft.value, '还没按添加');
    // An old bookmark also opens the drawer; closing it returns to a valid route.
    await act(async () => {
      history.pushState(null, '', '#my-rhythm');
      window.dispatchEvent(new Event('hashchange'));
    });
    await cancel(ui.getByRole('dialog', { name: '生活手册' }));
    assert.equal(location.hash, '#today');
    assert.equal(ui.queryByRole('dialog'), null);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
