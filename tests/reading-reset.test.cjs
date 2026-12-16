const test = require('node:test'),
  assert = require('node:assert/strict'),
  initDom = require('./dom.cjs');

test('旧手册可直接使用阅读走神调整；移除并恢复备份后保留选择与当时的调整记录', async () => {
  const dom = initDom();
  const { act, createElement } = require('react'),
    { createRoot } = require('react-dom/client'),
    { within, fireEvent } = require('@testing-library/dom');
  const store = require('../src/data/store.ts'),
    { initialPrefs, keyDate } = require('../src/data/model.ts'),
    App = require('../src/App.tsx').default;
  const mine = { id: 'mine', title: '自己的方法', steps: ['留一个书签'] };
  const prefs = { ...initialPrefs(), protocols: [mine] };
  delete prefs.protocolEdition;
  await store.restore({ version: 2, days: [], entries: [], prefs });

  const root = createRoot(document.getElementById('root')),
    ui = within(document.body);
  const dialog = () => within(ui.getByRole('dialog'));
  const click = (q, name) =>
    act(async () => fireEvent.click(q.getByRole('button', { name, exact: true })));
  try {
    await act(async () => root.render(createElement(App)));
    await click(ui, '找回节奏');
    assert.ok(dialog().getByText(mine.title));
    assert.equal(dialog().queryByText('心里有点乱'), null);
    await click(dialog(), '读着读着就走神');
    assert.match(dialog().getByRole('heading', { level: 3 }).textContent, /最后读懂的那一行/);
    await click(dialog(), '下一步');
    assert.match(dialog().getByRole('heading', { level: 3 }).textContent, /这个值从哪来/);
    await click(dialog(), '今天先到这里');
    await click(dialog(), '完成');

    const manual = store.snapshot().prefs;
    assert.deepEqual(manual.protocols[0], mine);
    await act(async () => store.setPrefs({ ...manual, protocols: [mine] }));
    const backup = store.checkBackup(JSON.stringify(store.snapshot()));
    await act(async () => store.restore(backup));
    await click(ui, '找回节奏');
    assert.equal(dialog().queryByText('读着读着就走神'), null);
    assert.deepEqual(store.snapshot().prefs.protocols, [mine]);
    const event = store.snapshot().days.find((d) => d.date === keyDate()).resets[0];
    assert.equal(event.trigger, '读着读着就走神');
    assert.equal(event.outcome, 'paused');
    assert.match(event.steps[1], /这个值从哪来/);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
