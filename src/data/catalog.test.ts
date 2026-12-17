import test from 'node:test';
import assert from 'node:assert/strict';
import {
  block,
  backupSchema,
  initialPrefs,
  newDay,
  momentsOf,
  thoughtsOf,
  pinnedThought,
  splitRemaining,
} from './model.ts';
import {
  durationFor,
  lengthOf,
  occupiedFor,
  placePicks,
  presetById,
  touchesNext,
} from './catalog.ts';
const pick = (id: string, i: number, minutes?: number) => ({
  key: 'item-' + i,
  preset: presetById(id),
  duration: minutes ?? presetById(id).duration,
});
test('工作日组合使用固定时长、保留早晨空档，并绕开已有约会', () => {
  const picks = ['yoga', 'work', 'gym', 'voice'].map((id, i) => pick(id, i));
  const appt = block('和家人通话', 'Connection', '', '17:15', '17:45');
  const result = placePicks(picks, '07:00', [appt], true);
  assert.equal(result.overflow, false);
  assert.deepEqual(
    result.blocks.map((b) => [b.start, b.end]),
    [
      ['07:00', '07:30'],
      ['09:00', '17:00'],
      ['17:45', '19:15'],
      ['19:15', '19:45'],
    ],
  );
  assert.deepEqual(
    result.blocks.map((b) => b.group),
    ['sport', 'main', 'sport', 'main'],
  );
  assert.equal(durationFor(presetById('gym'), { ...initialPrefs(), durations: { gym: 75 } }), 75);
});
test('跨夜睡眠只算一次；次日预约、溢出和重排都尊重日期边界', () => {
  const sleep = placePicks([pick('sleep', 0)], '23:00', [], false).blocks[0];
  assert.equal(sleep.overnight, true);
  assert.equal(sleep.end, '07:00');
  assert.equal(lengthOf(sleep), 480);
  assert.equal(placePicks([pick('sleep', 0), pick('yoga', 1)], '23:00', [], false).overflow, true);
  assert.equal(touchesNext([sleep], [block('早班', 'Focus', '', '06:30', '09:00')]), true);
  assert.equal(splitRemaining([sleep], '23:30').remaining.length, 1);
  const occupied = occupiedFor('2026-12-14', { '2026-12-13': { blocks: [sleep] } }, '2026-12-13');
  assert.equal(placePicks([pick('work', 0)], '06:30', occupied, false).blocks[0].start, '07:00');
});
test('旧备份可直接读取；同日多次状态、固定时长、手册与调整快照均能随新版备份往返', () => {
  const p = initialPrefs(),
    d = newDay('2026-12-13');
  p.north = '午饭后出门走一圈。';
  d.check = {
    energy: 'Low',
    mind: 'Groggy',
    sleep: '6',
    quality: '',
    note: '旧备注',
    at: '2026-12-13T07:00:00Z',
  };
  d.intention = '我自己写的';
  const v1 = backupSchema.parse({ version: 1, prefs: p, days: [d], entries: [] });
  assert.equal(momentsOf(v1.days[0])[0].note, '旧备注');
  assert.equal(thoughtsOf(v1.prefs)[0].text, p.north);
  d.moments = [{ ...d.check, mind: 'Calm', at: '2026-12-13T15:00:00Z' }];
  d.resets = [
    {
      id: 'event',
      protocolId: 'bed',
      trigger: '起不来',
      steps: ['拉开窗帘。'],
      started: d.check.at,
      step: 0,
      note: '这一步有用',
      outcome: 'paused',
      reminder: '再试一步。',
    },
  ];
  p.thoughts = [
    { id: 'idea', type: '新领悟', text: '再试一步。', protocolId: 'bed', entryId: 'entry' },
  ];
  p.pin = 'idea';
  p.durations = { gym: 75 };
  d.blocks = placePicks([pick('sleep', 1)], '23:00', [], false).blocks;
  const v2 = backupSchema.parse(
    JSON.parse(JSON.stringify({ version: 2, prefs: p, days: [d], entries: [] })),
  );
  assert.deepEqual(v2.days[0], d);
  assert.deepEqual(v2.prefs, p);
  assert.equal(pinnedThought(v2.prefs)?.text, '再试一步。');
  assert.equal(momentsOf(v2.days[0]).length, 2);
});

import { moveBlock, ordered, shiftStart } from './catalog.ts';
test('同时间的活动顺序稳定，随时时段可以独立调整，不会被分配一个时间', () => {
  const a = block('一', 'Rest', '', '08:00', ''),
    b = block('二', 'Movement', '', '08:00', '08:30'),
    x = block('随时一', 'Open space'),
    y = block('随时二', 'Rest');
  assert.deepEqual(ordered([x, b, y, a]), [b, a, x, y]);
  const result = moveBlock([x, a, b, y], y.id, x.id);
  assert.ok(result.ok);
  assert.deepEqual(result.blocks, [a, b, y, x]);
  assert.equal(moveBlock([a, x], a.id, x.id).ok, false);
});
test('拖动保留相邻空档和原活动时长；跨日溢出、相邻日冲突、已移除的活动不会产生半份计划', () => {
  const walk = block('散步', 'Movement', '', '21:00', '21:30'),
    sleep = { ...block('睡眠', 'Rest', '', '23:00', '07:00'), overnight: true };
  assert.equal(moveBlock([walk, sleep], sleep.id, walk.id).ok, false);
  const brief = block('写一会儿', 'Focus', '', '22:00', '23:00'),
    nap = { ...block('休息', 'Rest', '', '23:30', '00:15'), overnight: true };
  const ok = moveBlock([brief, nap], nap.id, brief.id);
  assert.ok(ok.ok);
  assert.deepEqual(
    ok.blocks.map((b) => [b.start, b.end, !!b.overnight]),
    [
      ['22:00', '22:45', false],
      ['23:15', '00:15', true],
    ],
  );
  assert.equal(
    moveBlock([brief, nap], nap.id, brief.id, [], [block('约定', 'Rest', '', '00:10', '01:00')]).ok,
    false,
  );
  assert.equal(moveBlock([brief], nap.id, brief.id).ok, false);
  assert.equal(brief.start, '22:00');
  assert.equal(nap.start, '23:30');
  assert.equal(shiftStart(brief, '23:45').end, '00:45');
  assert.equal(shiftStart(brief, '23:45').overnight, true);
});

import { planDraft, scheduleStart, timeRange, duplicateBlock, type DraftPick } from './catalog.ts';
test('各处统一显示完整起止时间，跨夜、单边时间和随时都有清晰含义', () => {
  const when = (start: string, end: string, overnight = false) =>
    timeRange({ start, end, overnight });
  assert.deepEqual(
    [
      when('18:00', '19:30'),
      when('23:00', '07:00', true),
      when('09:00', ''),
      when('', '12:00'),
      when('', ''),
    ],
    ['18:00–19:30', '23:00–次日 07:00', '09:00 起', '至 12:00', '随时'],
  );
});
test('起点只有一套规则；自定义、固定、自动和随时的活动可以一起预览和提交', () => {
  const busy = block('已有工作', 'Focus', '', '09:00', '17:00');
  assert.deepEqual(scheduleStart('auto', [busy], '15:00', '06:00'), { time: '17:00', hints: true });
  assert.deepEqual(scheduleStart('now', [busy], '15:00', '06:00'), { time: '15:00', hints: false });
  assert.deepEqual(scheduleStart('at', [busy], '15:00', '06:00'), { time: '06:00', hints: false });
  assert.equal(scheduleStart('auto', [], '16:20', '', true).time, '16:20');
  assert.equal(scheduleStart('auto', [], '16:20', '', true, '07:00').time, '07:00');
  assert.equal(scheduleStart('auto', [busy], '20:15', '', true).time, '20:15');
  const book = pick('book', 0),
    fixed: DraftPick = { ...pick('voice', 1), timing: 'fixed', anchor: '17:20', custom: true },
    loose: DraftPick = { ...pick('grocery', 2), timing: 'loose' };
  const plan = planDraft([book, fixed, loose], '17:00', [busy], true, []);
  assert.equal(plan.error, '');
  assert.deepEqual(plan.blocks.map(timeRange), ['17:20–17:50', '17:50–18:35', '随时']);
  assert.equal(plan.blocks[0].preset, undefined);
  assert.match(planDraft([{ ...fixed, anchor: '16:50' }], '17:00', [busy], true, []).error, /重叠/);
  const night: DraftPick = { ...pick('sleep', 3), timing: 'fixed', anchor: '23:00' };
  assert.equal(timeRange(planDraft([night], '07:00', [], true, []).blocks[0]), '23:00–次日 07:00');
  assert.match(
    planDraft([night], '07:00', [], true, [block('约定', 'Focus', '', '06:30', '08:00')]).error,
    /重叠/,
  );
  const copy = duplicateBlock(
    { ...busy, completedAt: '2026-12-13T17:00:00Z', feeling: 'satisfied', tasks: ['准备材料'] },
    'copy',
    [busy],
    [],
  );
  assert.equal(copy.id, 'copy');
  assert.equal(copy.completedAt, null);
  assert.equal(copy.feeling, null);
  assert.deepEqual(copy.tasks, ['准备材料']);
  assert.equal(timeRange(copy), '17:00–次日 01:00');
});
