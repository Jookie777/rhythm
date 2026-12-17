import { withBlockFeeling, type Block, type Group, type Kind, type Prefs } from './model.ts';
export const groupInfo: Record<Group, { name: string; kind: Kind; short: string }> = {
  main: { name: '工作与练习', short: '投入', kind: 'Focus' },
  errands: { name: '杂务与出行', short: '杂务', kind: 'Open space' },
  sport: { name: '运动', short: '运动', kind: 'Movement' },
  home: { name: '家务', short: '家务', kind: 'Nourishment' },
  family: { name: '联络亲友', short: '联络', kind: 'Connection' },
  learn: { name: '阅读与收听', short: '输入', kind: 'Focus' },
  social: { name: '聚会与娱乐', short: '相聚', kind: 'Connection' },
  rest: { name: '独处与休息', short: '休息', kind: 'Rest' },
};
export type Preset = { id: string; name: string; group: Group; duration: number; hint?: string };
const rows: Array<[string, string, Group, number, string?]> = [
  ['work', '上班', 'main', 480, '09:00'],
  ['overtime', '加班', 'main', 90],
  ['piano', '练琴', 'main', 45],
  ['voice', '练声', 'main', 30],
  ['project', '做自己的应用', 'main', 90],
  ['visa', '预约签证', 'errands', 30],
  ['shop', '买东西', 'errands', 45],
  ['travel', '安排旅行', 'errands', 60],
  ['yoga', '晨间瑜伽', 'sport', 30, '07:00'],
  ['gym', '健身', 'sport', 90],
  ['walk', '出门散步', 'sport', 20],
  ['meal', '吃点东西', 'rest', 30],
  ['basketball', '打篮球', 'sport', 90],
  ['climb', '攀岩', 'sport', 120],
  ['ball', '其他球类', 'sport', 60],
  ['laundry', '洗衣烘衣', 'home', 60],
  ['cook', '做饭', 'home', 45],
  ['grocery', '买菜补货', 'home', 45],
  ['room', '打扫房间', 'home', 30],
  ['kitchen', '收拾厨房', 'home', 20],
  ['family-call', '和家人视频', 'family', 30],
  ['friend-call', '给朋友打电话', 'family', 30],
  ['book', '看书', 'learn', 45],
  ['show', '看节目', 'learn', 50],
  ['podcast', '听播客', 'learn', 35],
  ['dinner', '和朋友吃饭', 'social', 90],
  ['drinks', '小酌聊天', 'social', 90],
  ['potluck', '各带一道菜聚餐', 'social', 120],
  ['ktv', '唱歌', 'social', 120],
  ['phone', '刷手机', 'rest', 20],
  ['lie', '躺一会儿', 'rest', 20],
  ['nap', '午睡', 'rest', 30],
  ['sleep', '夜间睡眠', 'rest', 480, '23:00'],
];
export const catalog: Preset[] = rows.map(([id, name, group, duration, hint]) => ({
  id,
  name,
  group,
  duration,
  hint,
}));
export const presetById = (id: string) => catalog.find((p) => p.id === id)!;
export const durationFor = (p: Preset, prefs: Prefs) => prefs.durations?.[p.id] ?? p.duration;
export function groupOf(b: Block): Group {
  if (b.group) return b.group;
  return (
    {
      Movement: 'sport',
      Focus: 'main',
      Music: 'main',
      Connection: 'social',
      Nourishment: 'home',
      Rest: 'rest',
      'Open space': 'errands',
    } as const
  )[b.kind];
}
export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toTime = (m: number) =>
  String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export function lengthOf(b: Block) {
  return b.start && b.end ? toMinutes(b.end) + (b.overnight ? 1440 : 0) - toMinutes(b.start) : 0;
}
export function lengthLabel(n: number) {
  return n < 60
    ? n + ' 分钟'
    : Math.floor(n / 60) + ' 小时' + (n % 60 ? ' ' + (n % 60) + ' 分' : '');
}
export type Picked = { key: string; preset: Preset; duration: number };
type Span = { a: number; b: number };
/** Keep order, allow gaps, and skip existing timed blocks. A block may end tomorrow but must start on the selected date. */
export function placePicks(
  picks: Picked[],
  start: string,
  occupied: Block[],
  useHints: boolean,
): { blocks: Block[]; overflow: boolean } {
  const busy: Span[] = occupied
    .filter((x) => x.start)
    .map((x) => ({
      a: toMinutes(x.start),
      b: x.end ? toMinutes(x.end) + (x.overnight ? 1440 : 0) : toMinutes(x.start) + 1,
    }))
    .sort((a, b) => a.a - b.a);
  const blocks: Block[] = [];
  let cursor = toMinutes(start);
  for (const { key, preset: p, duration } of picks) {
    if (!Number.isFinite(cursor) || !Number.isInteger(duration) || duration < 1 || duration > 1439)
      return { blocks, overflow: true };
    if (useHints && p.hint) cursor = Math.max(cursor, toMinutes(p.hint));
    for (const span of busy) if (cursor < span.b && cursor + duration > span.a) cursor = span.b;
    if (cursor >= 1440) return { blocks, overflow: true };
    blocks.push({
      id: key,
      title: p.name,
      kind: groupInfo[p.group].kind,
      group: p.group,
      preset: p.id,
      detail: '',
      tasks: [],
      start: toTime(cursor),
      end: toTime(cursor + duration),
      overnight: cursor + duration >= 1440,
    });
    cursor += duration;
  }
  return { blocks, overflow: false };
}
export function occupiedFor(date: string, days: Record<string, { blocks: Block[] }>, prev: string) {
  const spans = [...(days[date]?.blocks ?? [])];
  for (const b of days[prev]?.blocks ?? [])
    if (b.overnight && b.end > '00:00') spans.push({ ...b, start: '00:00', overnight: false });
  return spans;
}
export function touchesNext(blocks: Block[], following: Block[]) {
  return blocks.some((b) => b.overnight && following.some((n) => n.start && n.start < b.end));
}
export function ordered(blocks: Block[]) {
  return [...blocks].sort((a, b) => (a.start || '99').localeCompare(b.start || '99'));
}

/** Shifting a start keeps the block's length; an untimed/end-only block keeps its explicit fields. */
export function shiftStart(block: Block, start: string): Block {
  const duration = lengthOf(block);
  if (!start || duration <= 0) return { ...block, start };
  const finish = toMinutes(start) + duration;
  return { ...block, start, end: toTime(finish), overnight: finish >= 1440 };
}

type Move = { ok: true; blocks: Block[] } | { ok: false; reason: string };

/** Re-time just the crossed slots, keeping each activity's duration and the gaps between slots.
 * All inputs are immutable; the same projection is used for hover previews and the final drop. */
export function moveBlock(
  input: Block[],
  activeId: string,
  targetId: string,
  previous: Block[] = [],
  following: Block[] = [],
): Move {
  const blocks = ordered(input),
    from = blocks.findIndex((b) => b.id === activeId),
    to = blocks.findIndex((b) => b.id === targetId);
  if (from < 0 || to < 0) return { ok: false, reason: '这个时段已经不在当天的行程里。' };
  if (from === to) return { ok: true, blocks };
  if (Boolean(blocks[from].start) !== Boolean(blocks[to].start))
    return { ok: false, reason: '有开始时间和「随时」的活动分别排序。' };
  const lo = Math.min(from, to),
    hi = Math.max(from, to),
    slots = blocks.slice(lo, hi + 1),
    moved = [...slots];
  moved.splice(to - lo, 0, ...moved.splice(from - lo, 1));
  if (!blocks[from].start)
    return { ok: true, blocks: [...blocks.slice(0, lo), ...moved, ...blocks.slice(hi + 1)] };

  const endMinute = (b: Block) => toMinutes(b.start) + Math.max(lengthOf(b), 0);
  let cursor = Math.max(
    toMinutes(slots[0].start),
    ...previous.filter((b) => b.overnight && b.end).map((b) => toMinutes(b.end)),
    ...blocks
      .slice(0, lo)
      .filter((b) => b.start)
      .map(endMinute),
  );
  const adjusted: Block[] = [];
  for (let j = 0; j < moved.length; j++) {
    if (cursor >= 1440)
      return { ok: false, reason: '这样会把一个活动的开始时间推到明天，请换个位置。' };
    const b = moved[j],
      next = shiftStart(b, toTime(cursor));
    adjusted.push(next);
    cursor += Math.max(lengthOf(b), 0);
    if (j + 1 < slots.length)
      cursor += Math.max(0, toMinutes(slots[j + 1].start) - endMinute(slots[j]));
  }
  if (
    (blocks[hi + 1]?.start && cursor > toMinutes(blocks[hi + 1].start)) ||
    touchesNext(adjusted, following)
  )
    return { ok: false, reason: '这个位置会和后面的安排重叠，请换个位置或先调整时间。' };
  return { ok: true, blocks: [...blocks.slice(0, lo), ...adjusted, ...blocks.slice(hi + 1)] };
}

export function timeRange(b: Pick<Block, 'start' | 'end' | 'overnight'>): string {
  if (b.start && b.end) return b.start + '–' + (b.overnight ? '次日 ' : '') + b.end;
  return b.start ? b.start + ' 起' : b.end ? '至 ' + b.end : '随时';
}
export type DraftPick = Picked & {
  timing?: 'auto' | 'fixed' | 'loose';
  anchor?: string;
  custom?: boolean;
  remember?: boolean;
  original?: Block;
  partial?: 'start' | 'end';
};
export type StartPolicy = 'auto' | 'now' | 'at';
export function scheduleStart(
  policy: StartPolicy,
  blocks: Block[],
  now: string,
  chosen: string,
  isToday = false,
  firstAnchor?: string,
) {
  if (policy === 'now') return { time: now, hints: false };
  if (policy === 'at') return { time: chosen, hints: false };
  const end = blocks
    .filter((b) => !b.overnight && b.start)
    .map((b) => b.end || b.start)
    .sort()
    .at(-1);
  const time = end ? (isToday && end < now ? now : end) : firstAnchor || (isToday ? now : '07:00');
  return { time, hints: true };
}
export function planDraft(
  picks: DraftPick[],
  start: string,
  occupied: Block[],
  hints: boolean,
  following: Block[],
) {
  const blocks: Block[] = [],
    reserved: Block[] = [...occupied],
    fixed = new Map<string, Block>();
  const invalid = (error: string) => ({ blocks, error });
  const validTime = (s: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);
  if (!validTime(start)) return invalid('请先选一个有效的起排时间。');
  const shell = (x: DraftPick): Block => ({
    id: x.key,
    title: x.preset.name,
    group: x.preset.group,
    kind: x.original?.kind ?? groupInfo[x.preset.group].kind,
    preset: x.remember || (!x.custom && !x.original) ? x.preset.id : x.original?.preset,
    start: '',
    end: x.partial === 'end' ? (x.original?.end ?? '') : '',
    detail: x.original?.detail ?? '',
    tasks: [],
  });
  for (const x of picks) {
    if (!Number.isInteger(x.duration) || x.duration < 1 || x.duration > 1439)
      return invalid('「' + x.preset.name + '」的时长需要在 1 至 1439 分钟之间。');
    if (x.timing !== 'fixed') continue;
    if (!x.anchor || !validTime(x.anchor))
      return invalid('请为「' + x.preset.name + '」选择开始时间。');
    const lo = toMinutes(x.anchor),
      hi = lo + (x.partial === 'start' ? 1 : x.duration),
      b = {
        ...shell(x),
        start: x.anchor,
        end: x.partial === 'start' ? '' : toTime(hi),
        overnight: x.partial !== 'start' && hi >= 1440,
      };
    if (
      reserved.some(
        (r) =>
          r.start && lo < toMinutes(r.start) + Math.max(1, lengthOf(r)) && hi > toMinutes(r.start),
      ) ||
      touchesNext([b], following)
    )
      return invalid('「' + b.title + '」与已有时段重叠，请换个时间或改为自动安排。');
    fixed.set(x.key, b);
    reserved.push(b);
  }
  let cursor = toMinutes(start);
  for (const x of picks) {
    if (x.timing === 'loose') {
      blocks.push(shell(x));
      continue;
    }
    if (x.timing === 'fixed') {
      const b = fixed.get(x.key)!;
      blocks.push(b);
      cursor = Math.max(cursor, toMinutes(b.start) + Math.max(1, lengthOf(b)));
      continue;
    }
    if (cursor >= 1440)
      return invalid('当天的时间不够了。可以调整起点、缩短时长，或把活动设为「随时」。');
    const r = placePicks([x], toTime(cursor), reserved, hints);
    if (r.overflow) return invalid('这些活动排不进当天了，请调整时间或留到明天。');
    const b = {
      ...shell(x),
      start: r.blocks[0].start,
      end: r.blocks[0].end,
      overnight: r.blocks[0].overnight,
    };
    if (touchesNext([b], following))
      return invalid('「' + b.title + '」会与次日的安排重叠，请调整时间。');
    blocks.push(b);
    reserved.push(b);
    cursor = toMinutes(b.start) + x.duration;
  }
  return { blocks: ordered(blocks), error: '' };
}
export function duplicateBlock(b: Block, id: string, occupied: Block[], following: Block[]): Block {
  const copy = {
    ...withBlockFeeling(b, null),
    id,
    tasks: [...b.tasks],
    start: '',
    end: '',
    overnight: false,
  };
  if (b.overnight || !b.start || !b.end || lengthOf(b) <= 0) return copy;
  const p: Picked = {
    key: id,
    duration: lengthOf(b),
    preset: { id: b.preset ?? id, name: b.title, group: groupOf(b), duration: lengthOf(b) },
  };
  const r = placePicks([p], b.end, occupied, false);
  return r.overflow || touchesNext(r.blocks, following)
    ? copy
    : {
        ...copy,
        start: r.blocks[0].start,
        end: r.blocks[0].end,
        overnight: !!r.blocks[0].overnight,
      };
}
