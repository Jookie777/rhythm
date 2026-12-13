const test = require('node:test'),
  assert = require('node:assert/strict'),
  initDom = require('./dom.cjs');
test('同一入口加入常用和自定义活动，指定时间只在需要时出现；预览、当日和周视图一致', async () => {
  const dom = initDom(),
    { act, createElement } = require('react'),
    { createRoot } = require('react-dom/client'),
    { within, fireEvent } = require('@testing-library/dom');
  const store = require('../src/data/store.ts'),
    App = require('../src/App.tsx').default;
  await store.boot();
  const root = createRoot(document.getElementById('root')),
    ui = within(document.body),
    main = () => within(ui.getByRole('main')),
    dialog = () => within(ui.getByRole('dialog'));
  const click = (el) => act(async () => fireEvent.click(el)),
    fill = (el, v) => act(async () => fireEvent.change(el, { target: { value: v } })),
    button = (q, n) => q.getByRole('button', { name: n, exact: true });
  try {
    await act(async () => root.render(createElement(App)));
    assert.equal(main().queryByRole('button', { name: '自定义时段' }), null);
    await click(button(main(), '安排行程'));
    assert.equal(dialog().queryByLabelText('起排时间'), null);
    await click(dialog().getByRole('button', { name: /^健身/ }));
    await fill(dialog().getByLabelText('搜索或新建活动'), '遛狗');
    await click(dialog().getByRole('button', { name: /新建「遛狗」/ }));
    await click(button(dialog(), '调整起排方式'));
    await fill(dialog().getByLabelText('从哪里开始排'), 'at');
    await fill(dialog().getByLabelText('起排时间'), '18:00');
    assert.ok(dialog().getByText('18:00–19:30'));
    assert.ok(dialog().getByText('19:30–20:00'));
    await click(button(dialog(), '调整「遛狗」'));
    await fill(dialog().getByLabelText('安排方式'), 'fixed');
    await fill(dialog().getByLabelText('开始时间'), '16:00');
    await fill(dialog().getByLabelText('结束时间'), '16:40');
    await click(dialog().getByLabelText('把这个活动存入常用'));
    const previewTitles = dialog()
      .getAllByRole('listitem')
      .map((el) => el.querySelector('.draft-name b').textContent);
    assert.deepEqual(previewTitles, ['遛狗', '健身']);
    assert.ok(dialog().getByText('16:00–16:40'));
    await click(button(dialog(), '加入当天行程'));
    assert.ok(main().getByText('16:00–16:40'));
    assert.ok(main().getByText('18:00–19:30'));
    await click(button(main(), '「健身」的更多操作'));
    await click(ui.getByRole('menuitem', { name: '复制一份' }));
    await click(button(dialog(), '保存副本'));
    assert.ok(main().getByText('19:30–21:00'));
    assert.equal(main().getAllByRole('button', { name: '编辑「健身」' }).length, 2);
    await click(button(main(), '安排行程'));
    assert.ok(dialog().getByRole('button', { name: /^遛狗/ }));
    await click(button(dialog(), '关闭对话框'));
    await click(
      within(ui.getByRole('navigation', { name: '主导航', exact: true })).getByRole('link', {
        name: '回望',
      }),
    );
    assert.ok(main().getByText('16:00–16:40'));
    assert.ok(main().getByText('19:30–21:00'));
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
