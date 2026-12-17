import test from 'node:test';
import assert from 'node:assert/strict';
import {
  asDate,
  backupSchema,
  block,
  initialPrefs,
  keyDate,
  newDay,
  offset,
  pinnedThought,
  replan,
  splitRemaining,
  withBlockFeeling,
  blockFeeling,
  thoughtsOf,
  weekStart,
} from './model.ts';
test('dates are local calendar days across year boundaries and daylight-saving transitions', () => {
  assert.equal(keyDate(asDate('2026-03-08')), '2026-03-08');
  assert.equal(offset('2026-11-01', 1), '2026-11-02');
  assert.equal(weekStart('2027-01-01'), '2026-12-28');
});
test('new days have the right pace and no fabricated plan or check-in', () => {
  const monday = newDay('2026-12-14'),
    sunday = newDay('2026-12-13');
  assert.equal(monday.mode, 'Normal');
  assert.equal(sunday.mode, 'Slow');
  assert.deepEqual(monday.blocks, []);
  assert.deepEqual(sunday.blocks, []);
  assert.equal(sunday.check, undefined);
  assert.equal(sunday.resets.length, 0);
});
test('3pm replan releases the morning, keeps chosen later activities and preserves prior plans', () => {
  const day = newDay('2026-12-13'),
    old = block('Old', 'Rest', '', '06:00', '07:00'),
    morning = block('Yoga', 'Movement', '', '08:00', '08:30'),
    current = block('Coffee', 'Rest', '', '14:00', '16:00'),
    dinner = block('Dinner', 'Connection', '', '18:00', '19:30'),
    free = block('Guitar', 'Music');
  day.blocks = [morning, current, dinner, free];
  day.archived = [old];
  const groups = splitRemaining(day.blocks, '15:00');
  assert.deepEqual(groups.past, [morning]);
  assert.equal(groups.remaining.length, 3);
  const next = replan(day, '15:00', [current.id, free.id], 'Drink some water', 'Recovery');
  assert.deepEqual(
    next.blocks.map((b) => b.title),
    ['Drink some water', 'Coffee', 'Guitar'],
  );
  assert.equal(next.blocks[1].start, '15:00');
  assert.equal(next.blocks[2].start, '');
  assert.deepEqual(next.archived, [old, morning, dinner]);
  assert.equal(day.blocks[1].start, '14:00');
  assert.equal(next.mode, 'Recovery');
});
test('a late reset can leave the remainder entirely open', () => {
  const d = newDay('2026-12-13');
  const next = replan(d, '23:59', [], '', 'Slow');
  assert.equal(next.blocks.length, 0);
  assert.equal(next.archived.length, d.blocks.length);
});
test('已完成时段重排后仍留在原时间，也不再列作剩余事项', () => {
  const day = newDay('2026-12-13');
  const finished = {
    ...block('加班', 'Focus', '', '13:00', '14:00'),
    completedAt: '2026-12-13T14:00:00Z',
  };
  const loose = { ...block('取快递', 'Open space'), completedAt: finished.completedAt };
  const later = block('练琴', 'Music', '', '18:00', '18:30');
  const poor = {
    ...block('工作', 'Focus', '', '14:00', '17:00'),
    feeling: 'dissatisfied' as const,
  };
  const skipped = withBlockFeeling(block('慢跑', 'Movement'), 'skipped');
  day.blocks = [finished, later, loose, poor, skipped];
  const restored = backupSchema.parse({
    version: 3,
    days: [day],
    entries: [],
    todos: [],
    prefs: initialPrefs(),
  }).days[0];
  assert.deepEqual(restored.blocks.map(blockFeeling), ['done', null, 'done', 'skipped', 'skipped']);
  assert.equal(restored.blocks[3].feeling, 'dissatisfied');
  assert.deepEqual(splitRemaining(day.blocks, '15:00').remaining, [later]);
  const next = replan(day, '15:00', [], '', 'Slow');
  assert.deepEqual(next.blocks, [finished, loose, poor, skipped]);
  assert.deepEqual(next.archived, [later]);
  assert.equal(blockFeeling(withBlockFeeling(finished, null)), null);
});
test('backup validation rejects malformed archives before replacing data', () => {
  const valid = { version: 1, days: [newDay('2026-12-13')], entries: [], prefs: initialPrefs() };
  assert.equal(backupSchema.safeParse(valid).success, true);
  assert.equal(
    backupSchema.safeParse({ ...valid, days: [...valid.days, ...valid.days] }).success,
    false,
  );
  assert.equal(backupSchema.safeParse({ ...valid, version: 3 }).success, false);
  assert.equal(backupSchema.safeParse({ ...valid, entries: [{ body: 'partial' }] }).success, false);
});

import { localizedDay, localizedPrefs } from './legacyCopy.ts';
import { dayMode, activity, recordedLabel } from './labels.ts';
import { clock, formatDate } from './model.ts';
test('旧手册不再自动展示系统寄语，用户收藏和主动置顶的原文保留', () => {
  const oldQuote = '生活有安排，也有余地；心里有方向，脚步可以慢。';
  const mine = { id: 'mine', type: '原则' as const, text: '练声前先把手机放回包里。' };
  const old = {
    ...initialPrefs(),
    north: oldQuote,
    pin: 'north',
    thoughts: [{ id: 'north', type: '原则' as const, text: oldQuote }, mine],
  };
  const migrated = localizedPrefs(old);
  assert.deepEqual(thoughtsOf(migrated), [mine]);
  assert.equal(pinnedThought(migrated), undefined);
  assert.equal(pinnedThought({ ...migrated, pin: undefined }), undefined);
  assert.deepEqual(pinnedThought({ ...migrated, pin: mine.id }), mine);
  const edited = localizedPrefs({ ...old, north: mine.text, thoughts: undefined });
  assert.equal(pinnedThought(edited)?.text, mine.text);
});
test('旧版系统文案转为中文，个人手记、心愿、备注和自定义步骤保持原样', () => {
  const day = newDay('2026-12-13');
  const custom = 'My walk along the river';
  day.intention = custom;
  day.blocks = [{ ...block('Morning movement', 'Movement', custom), tasks: [custom] }];
  day.archived = [block('Deep work', 'Focus', 'One project, notifications off.')];
  day.resets = [
    {
      id: 'a',
      trigger: 'I’m stuck in bed',
      steps: ['Sit up and drink some water.', custom],
      started: '2026-12-13',
      step: 0,
    },
  ];
  const fresh = localizedDay(day);
  assert.equal(fresh.blocks[0].title, '晨间舒展');
  assert.equal(fresh.blocks[0].detail, custom);
  assert.equal(fresh.archived[0].title, '专心工作');
  assert.equal(fresh.intention, custom);
  assert.deepEqual(fresh.blocks[0].tasks, [custom]);
  assert.deepEqual(fresh.resets[0].steps, ['先坐起来，喝两口水。', custom]);
  assert.deepEqual(localizedDay(fresh), fresh);
  const p = initialPrefs();
  p.north = custom;
  p.reviews = { '2026-12-07': custom };
  p.routines = [
    {
      id: 'morning',
      title: 'Morning movement',
      detail: custom,
      steps: ['Roll out the mat.', custom],
    },
    { id: 'mine', title: 'Morning movement', detail: custom, steps: [custom] },
  ];
  p.templates = [{ id: 'tpl', title: custom, mode: 'Slow', blocks: day.blocks }];
  const translated = localizedPrefs(p);
  assert.equal(translated.routines[0].title, '晨间舒展');
  assert.deepEqual(translated.routines[0].steps, ['铺好瑜伽垫。', custom]);
  assert.deepEqual(translated.routines[1], p.routines[1]);
  assert.deepEqual(translated.reviews, p.reviews);
  assert.equal(translated.north, custom);
  assert.equal(translated.templates[0].title, custom);
  assert.deepEqual(localizedPrefs(translated), translated);
});
test('中文日期与二十四小时制不改变日期键或旧版枚举值', () => {
  assert.equal(clock('00:05'), '00:05');
  assert.equal(clock('15:30'), '15:30');
  assert.equal(clock(''), '随时');
  assert.match(
    formatDate('2026-12-13', { weekday: 'long', month: 'long', day: 'numeric' }),
    /12月13日/,
  );
  assert.equal(dayMode.Slow, '慢节奏日');
  assert.equal(activity.Music, '音乐');
  assert.equal(recordedLabel('Daily check-in'), '今日状态');
});
