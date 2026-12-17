import { test } from 'node:test';
import assert from 'node:assert/strict';
import { block, newDay, withBlockFeeling, initialPrefs, offset, type Check } from './model.ts';
import { planDraft, timeRange, catalog } from './catalog.ts';
import { frequentActivities, previewReplan, repeatPlan, starterIdeas } from './planning.ts';
import { byMood, recentDays } from './observations.ts';

test('沿用前一天只带时间和活动，不带完成反馈和旧任务；跨夜冲突可见', () => {
  const d = newDay('2026-12-15');
  d.blocks = [
    {
      ...withBlockFeeling(block('练琴', 'Music', '', '08:00', '08:45'), 'satisfied'),
      tasks: ['旧任务'],
    },
    block('等车', 'Rest', '', '08:45'),
    block('还书', 'Open space', '', '', '12:00'),
    { ...block('睡觉', 'Rest', '', '22:00', '07:00'), overnight: true },
    block('留白', 'Rest'),
  ];
  const drafts = starterIdeas('2026-12-16', { [d.date]: d }, initialPrefs())
    .find((i) => i.id === 'repeat:1')!
    .create();
  const plan = planDraft(drafts, '07:00', [], true, []);
  assert.equal(plan.error, '');
  assert.deepEqual(plan.blocks.map(timeRange), [
    '08:00–08:45',
    '08:45 起',
    '22:00–次日 07:00',
    '至 12:00',
    '随时',
  ]);
  assert.equal(plan.blocks[0].kind, 'Music');
  assert.ok(
    plan.blocks.every(
      (b) => !b.tasks.length && !b.feeling && !d.blocks.some((old) => old.id === b.id),
    ),
  );
  assert.match(
    planDraft(repeatPlan(d.blocks), '07:00', [], true, [
      block('早班', 'Focus', '', '06:30', '08:00'),
    ]).error,
    /重叠/,
  );
  const popular = newDay('2026-12-15');
  popular.blocks = [{ ...block('攀岩', 'Movement'), preset: 'climb' }];
  assert.equal(
    frequentActivities(catalog, { [popular.date]: popular }, '2026-12-16')[0].id,
    'climb',
  );
});
test('15 点重排可找回早些时候的活动，避开约会，保留原关联和评价，不改原日程', () => {
  const d = newDay('2026-12-16');
  const voice = block('练声', 'Music', '', '08:00', '08:45');
  const call = block('视频', 'Connection', '', '15:30', '16:00');
  const yoga = block('瑜伽', 'Movement', '', '07:00', '07:30');
  const old = withBlockFeeling(block('上班', 'Focus', '', '09:00', '14:00'), 'neutral');
  d.blocks = [yoga, voice, old, call];
  const result = previewReplan(d, { [d.date]: d }, '15:00', [], [voice.id], '走走', 20);
  assert.equal(result.error, '');
  assert.deepEqual(result.day.blocks.map(timeRange), [
    '09:00–14:00',
    '15:00–15:20',
    '15:30–16:00',
    '16:00–16:45',
  ]);
  assert.equal(result.day.blocks.at(-1)?.id, voice.id);
  assert.equal(result.day.blocks[0].feeling, 'neutral');
  assert.deepEqual(result.day.archived, [yoga]);
  assert.equal(voice.start, '08:00');
  const tomorrow = newDay('2026-12-17');
  tomorrow.blocks = [block('跨年', 'Rest', '', '00:05', '01:00')];
  assert.ok(previewReplan(d, { [tomorrow.date]: tomorrow }, '23:52', [], [voice.id], '', 15).error);
});
test('四周按自然日统计，只计有做过记录的活动，排除未来、没做和未评价', () => {
  const today = '2026-12-16';
  const calm: Check = {
    at: '2026-12-16T15:00:00Z',
    mind: 'Calm',
    energy: '',
    sleep: '',
    quality: '',
    note: '',
  };
  const written = [-28, -27, -2, 0, 1].map((n) => {
    const d = newDay(offset(today, n));
    d.moments = [calm, calm];
    d.blocks = [
      withBlockFeeling(block('运动', 'Movement'), 'satisfied'),
      withBlockFeeling(block('运动', 'Movement'), 'neutral'),
      withBlockFeeling(block('早读', 'Focus'), 'skipped'),
      block('练琴', 'Music'),
    ];
    return d;
  });
  const range = recentDays(Object.fromEntries(written.map((d) => [d.date, d])), today, today);
  assert.equal(range.start, '2026-11-19');
  const seen = byMood(range.records, 'Calm');
  assert.equal(seen.matches.length, 3);
  assert.deepEqual(seen.repeated, [['运动', 3]]);
  assert.deepEqual(seen.matches[0].activities, ['运动']);
});

test('周末组合在活动之间留白，指定起点后可以紧接着排', () => {
  const picks = starterIdeas('2026-12-19', {}, initialPrefs())
    .find((i) => i.id === 'weekend')!
    .create();
  const morning = planDraft(picks, '07:00', [], true, []);
  assert.deepEqual(
    morning.blocks.map((b) => b.start),
    ['08:30', '10:00', '15:00', '18:30'],
  );
  const afternoon = planDraft(picks, '15:00', [], false, []);
  assert.deepEqual(
    afternoon.blocks.map((b) => b.start),
    ['15:00', '15:30', '16:15', '16:45'],
  );
});

test('重排可以再次带回之前放下的活动，已补记感受的保留原记录', () => {
  const d = newDay('2026-12-16');
  const walk = block('散步', 'Movement', '', '08:00', '08:20');
  const read = withBlockFeeling(block('看书', 'Focus', '', '08:40', '09:20'), 'satisfied');
  d.archived = [walk, read];
  d.moments = [
    { at: '2026-12-16T10:00:00Z', mind: 'Calm', energy: '', sleep: '', quality: '', note: '' },
  ];
  const next = previewReplan(d, {}, '16:00', [], [walk.id, read.id], '', 30).day;
  assert.deepEqual(next.archived, [read]);
  assert.deepEqual(next.blocks.map(timeRange), ['16:00–16:20']);
  assert.deepEqual(byMood([next], 'Calm').matches[0].activities, ['看书']);
});
