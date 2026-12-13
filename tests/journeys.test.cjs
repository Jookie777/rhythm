// No live browser or user data is used.
const test = require('node:test'),
  assert = require('node:assert/strict'),
  initDom = require('./dom.cjs');
test('同一日期贯穿排程、备忘录、领悟、调整记录与周视图，记录可以重新载入', async () => {
  const dom = initDom();
  const React = require('react'),
    { act } = React,
    { createRoot } = require('react-dom/client'),
    { within, fireEvent } = require('@testing-library/dom');
  const store = require('../src/data/store.ts'),
    { initialPrefs, newDay, keyDate } = require('../src/data/model.ts'),
    App = require('../src/App.tsx').default;
  await store.boot();
  const root = createRoot(document.getElementById('root'));
  const ui = within(document.body);
  const click = async (el) => {
    await act(async () => {
      fireEvent.click(el);
    });
  };
  const fill = async (el, v) => {
    await act(async () => {
      fireEvent.change(el, { target: { value: v } });
    });
  };
  const button = (q, n) => q.getByRole('button', { name: n, exact: true });
  const dlg = (name) => within(ui.getByRole('dialog', name ? { name, exact: true } : {}));
  const main = () => within(ui.getByRole('main'));
  const nav = async (label) =>
    click(
      within(ui.getByRole('navigation', { name: '主导航', exact: true })).getByRole('link', {
        name: label,
        exact: true,
      }),
    );
  const today = keyDate();
  try {
    await act(async () => root.render(React.createElement(App)));
    await click(button(main(), '安排行程'));
    await click(dlg().getByRole('button', { name: /工作日组合/ }));
    await click(button(dlg(), '调整「健身」'));
    assert.equal(dlg().getByLabelText('健身时长').value, '90');
    await fill(dlg().getByLabelText('健身时长'), '75');
    await click(dlg().getByLabelText('下次也用这个时长'));
    await click(button(dlg(), '加入当天行程'));
    assert.ok(main().getByText('健身', { exact: true }));
    await click(button(main(), '状态记录'));
    for (const mood of ['清醒', '平静']) {
      await click(button(dlg('状态记录'), '记下状态'));
      const form = dlg('现在感觉怎么样？');
      await click(button(form, mood));
      await click(button(form, '记下此刻'));
      assert.ok(dlg('状态记录').getByText(mood));
    }
    await click(button(dlg('状态记录'), '收起状态记录'));
    await nav('手记');
    await click(button(main(), '从备忘录带入'));
    await fill(dlg().getByLabelText('标题（选填）'), '窗边的下午');
    await fill(dlg().getByLabelText('粘贴正文'), '换个地方，再决定。');
    await click(button(dlg(), '收进手记'));
    const editor = main().getByRole('textbox', { name: '手记正文' });
    assert.equal(editor.value, '换个地方，再决定。');
    editor.setSelectionRange(0, editor.value.length);
    await click(button(main(), '把一句话收入手册'));
    assert.equal(dlg().getByLabelText('写给自己的话').value, editor.value);
    await fill(dlg().getByLabelText('在哪种情境下提醒我'), 'bed');
    await click(dlg().getByLabelText('放在「今日」的提醒位置'));
    await click(button(dlg(), '保存'));
    await nav('今日');
    assert.ok(main().getByRole('button', { name: '换个地方，再决定。' }));
    await click(button(ui, '找回节奏'));
    await click(button(dlg(), '一直起不了床'));
    assert.ok(dlg().getByText('“换个地方，再决定。”'));
    await click(button(dlg(), '下一步'));
    await click(button(dlg(), '今天先到这里'));
    await click(button(dlg(), '有帮助'));
    await click(button(dlg(), '完成'));
    await nav('回望');
    assert.ok(main().getByText('健身', { exact: true }));
    await click(main().getByRole('button', { name: /一直起不了床/ }));
    assert.ok(dlg().getByText('洗把脸，换身舒服的衣服。'));
    await fill(dlg().getByLabelText('想补记的细节'), '坐到窗边有用');
    await click(button(dlg(), '保存记录'));
    await click(button(main(), '写本周回顾'));
    await fill(main().getByLabelText('每周回顾正文'), '想再留一次这样的下午');
    await click(button(main(), '收起回顾'));
    await click(button(main(), '上一周'));
    await nav('手记');
    assert.equal(main().queryByText('窗边的下午'), null);
    await click(button(main(), '回到今天'));
    await click(main().getByRole('button', { name: /窗边的下午/ }));
    assert.equal(main().getByLabelText('手记正文').value, '换个地方，再决定。');
    // Restore an old-format dataset through the public API using only synthetic records.
    const registry = new (require('dexie').default)('rhythm-fieldnotes');
    await registry.open();
    let saved;
    for (let i = 0; i < 100; i++) {
      saved = await registry.table('days').get(today);
      if (saved?.resets?.[0]?.note) break;
      await new Promise((r) => setTimeout(r, 5));
    }
    assert.equal(saved.resets[0].outcome, 'paused');
    assert.equal(saved.resets[0].step, 1);
    assert.equal(saved.moments.length, 2);
    assert.equal(saved.blocks.find((b) => b.preset === 'gym').end, '18:15');
    assert.equal((await registry.table('settings').get('profile')).value.durations.gym, 75);
    assert.equal(await registry.table('entries').count(), 1);
    const legacy = newDay('2026-12-13');
    legacy.intention = '旧版心愿保留';
    await act(async () => {
      await store.restore(
        store.checkBackup(
          JSON.stringify({ version: 1, days: [legacy], prefs: initialPrefs(), entries: [] }),
        ),
      );
    });
    assert.equal((await registry.table('days').get(legacy.date)).intention, legacy.intention);
    registry.close();
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
