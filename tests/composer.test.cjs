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
    assert.equal(dialog().queryByLabelText('自动时段起点'), null);
    await click(dialog().getByRole('button', { name: /^健身/ }));
    // One pick can be saved as suggested, or changed directly, without a mode selector.
    assert.ok(!button(dialog(), '加入当天行程').disabled);
    assert.equal(dialog().queryByLabelText('自动时段起点'), null);
    assert.equal(dialog().getByLabelText('健身时长').value, '90');
    await fill(dialog().getByLabelText('开始时间'), '23:30');
    assert.equal(dialog().getByLabelText('结束时间（次日）').value, '01:00');
    await click(button(dialog(), '恢复自动'));
    await click(button(dialog(), '暂不定时间'));
    assert.equal(dialog().queryByLabelText('开始时间'), null);
    assert.ok(dialog().getByText('随时'));
    await click(button(dialog(), '自动排时间'));
    await fill(dialog().getByLabelText('搜索或新建活动'), '遛狗');
    await click(dialog().getByRole('button', { name: /新建「遛狗」/ }));
    await fill(dialog().getByLabelText('自动时段起点'), '18:00');
    assert.ok(dialog().getByText('18:00–19:30'));
    assert.ok(dialog().getByText('19:30–20:00'));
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
    await click(dialog().getByRole('button', { name: /^遛狗/ }));
    await fill(dialog().getByLabelText('开始时间'), '18:10');
    assert.match(dialog().getByRole('alert').textContent, /重叠/);
    assert.equal(dialog().getByLabelText('开始时间').value, '18:10');
    assert.ok(button(dialog(), '加入当天行程').disabled);
    await click(button(dialog(), '恢复自动'));
    assert.equal(dialog().getByLabelText('遛狗时长').value, '40');
    assert.ok(!button(dialog(), '加入当天行程').disabled);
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
