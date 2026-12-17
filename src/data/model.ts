import { z } from 'zod';

export const modes = ['Normal', 'Slow', 'Recovery'] as const;
export const kinds = [
  'Movement',
  'Focus',
  'Nourishment',
  'Music',
  'Connection',
  'Rest',
  'Open space',
] as const;
export type Mode = (typeof modes)[number];
export type Kind = (typeof kinds)[number];
const id = z.string().min(1),
  time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  date = z.iso.date();
export const groups = [
  'main',
  'errands',
  'sport',
  'home',
  'family',
  'learn',
  'social',
  'rest',
] as const;
export type Group = (typeof groups)[number];
const minutes = z.number().int().min(1).max(1439);
const thoughtSchema = z.object({
  id,
  type: z.enum(['原则', '优先事项', '新领悟']),
  text: z.string().min(1),
  protocolId: z.string().optional(),
  entryId: z.string().optional(),
});
export type Thought = z.infer<typeof thoughtSchema>;
export const satisfactionLevels = ['satisfied', 'neutral', 'skipped'] as const;
export type BlockFeeling = (typeof satisfactionLevels)[number];
// Keep the original value in existing records and backups; group it with skipped for display.
const feelingSchema = z.enum([...satisfactionLevels, 'dissatisfied']);
const blockSchema = z.object({
  id,
  title: z.string().min(1),
  kind: z.enum(kinds),
  detail: z.string(),
  start: time.or(z.literal('')),
  end: time.or(z.literal('')),
  tasks: z.array(z.string()),
  group: z.enum(groups).optional(),
  preset: z.string().optional(),
  overnight: z.boolean().optional(),
  completedAt: z.iso.datetime().nullable().optional(),
  feeling: feelingSchema.nullable().optional(),
});
const checkSchema = z.object({
  energy: z.string(),
  mind: z.string(),
  sleep: z.string(),
  quality: z.string(),
  note: z.string(),
  at: z.string(),
});
const resetSchema = z.object({
  id,
  trigger: z.string(),
  steps: z.array(z.string()),
  started: z.string(),
  ended: z.string().optional(),
  step: z.number().int().nonnegative(),
  helped: z.string().optional(),
  protocolId: z.string().optional(),
  reminder: z.string().optional(),
  outcome: z.enum(['finished', 'paused']).optional(),
  note: z.string().optional(),
});
const daySchema = z.object({
  date,
  mode: z.enum(modes),
  intention: z.string(),
  check: checkSchema.optional(),
  moments: z.array(checkSchema).optional(),
  blocks: z.array(blockSchema),
  anchors: z.array(z.string()),
  resets: z.array(resetSchema),
  archived: z.array(blockSchema),
});
const entrySchema = z.object({
  id,
  date,
  at: z.string(),
  updated: z.string(),
  title: z.string(),
  body: z.string(),
  tags: z.string(),
  source: z.string(),
  resetId: z.string().optional(),
});
const routineSchema = z.object({
  id,
  title: z.string().min(1),
  detail: z.string(),
  steps: z.array(z.string()),
});
const prefsSchema = z.object({
  north: z.string(),
  principles: z.array(z.string()),
  routines: z.array(routineSchema),
  protocols: z.array(z.object({ id, title: z.string(), steps: z.array(z.string()).min(1) })),
  protocolEdition: z.number().int().positive().optional(),
  templates: z.array(
    z.object({ id, title: z.string(), mode: z.enum(modes), blocks: z.array(blockSchema) }),
  ),
  reviews: z.record(date, z.string()),
  theme: z.enum(['Light', 'Dark', 'System']),
  thoughts: z.array(thoughtSchema).optional(),
  pin: z.string().optional(),
  durations: z.record(z.string(), minutes).optional(),
  activities: z
    .array(
      z.object({
        id,
        name: z.string().min(1),
        group: z.enum(groups),
        duration: minutes,
        hint: time.optional(),
      }),
    )
    .optional(),
});
const todoSchema = z
  .object({
    id,
    title: z.string().trim().min(1),
    scope: z.enum(['day', 'life']),
    date: date.nullable(),
    blockId: id.nullable(),
    createdAt: z.iso.datetime(),
    completedAt: z.iso.datetime().nullable(),
  })
  .superRefine((t, ctx) => {
    if (!t.date && (t.scope === 'day' || t.blockId))
      ctx.addIssue({ code: 'custom', message: '当天待办或时段待办需要日期' });
  });
export type Todo = z.infer<typeof todoSchema>;
export const backupSchema = z
  .object({
    version: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    todos: z.array(todoSchema).optional(),
    days: z.array(daySchema),
    entries: z.array(entrySchema),
    prefs: prefsSchema,
  })
  .superRefine((v, ctx) => {
    if (v.version === 3 && !v.todos) ctx.addIssue({ code: 'custom', message: '备份缺少待办清单' });
    if (v.todos && new Set(v.todos.map((t) => t.id)).size !== v.todos.length)
      ctx.addIssue({ code: 'custom', message: '备份中含有重复待办' });
    const byDay = new Map(v.days.map((d) => [d.date, new Set(d.blocks.map((b) => b.id))]));
    if (v.todos?.some((t) => t.blockId && (!t.date || !byDay.get(t.date)?.has(t.blockId))))
      ctx.addIssue({ code: 'custom', message: '备份中的待办关联到了不存在的时段' });
    if (
      new Set(v.days.map((d) => d.date)).size !== v.days.length ||
      new Set(v.entries.map((e) => e.id)).size !== v.entries.length
    )
      ctx.addIssue({ code: 'custom', message: '备份中含有重复记录' });
  });
export type Block = z.infer<typeof blockSchema>;
export type Day = z.infer<typeof daySchema>;
export type Check = z.infer<typeof checkSchema>;
export type Entry = z.infer<typeof entrySchema>;
export type Prefs = z.infer<typeof prefsSchema>;
export type Routine = z.infer<typeof routineSchema>;
export type ResetEvent = z.infer<typeof resetSchema>;
export type Backup = z.infer<typeof backupSchema>;
export const uid = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('');
export const keyDate = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
export const asDate = (key: string) => new Date(key + 'T12:00:00');
export function offset(key: string, days: number) {
  const d = asDate(key);
  d.setDate(d.getDate() + days);
  return keyDate(d);
}
export const formatDate = (key: string, opts: Intl.DateTimeFormatOptions) =>
  asDate(key).toLocaleDateString('zh-CN', opts);
export const weekStart = (key: string) => offset(key, -((asDate(key).getDay() + 6) % 7));
export const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export const clock = (v: string) =>
  v
    ? new Date('2000-01-01T' + v).toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    : '随时';
export const nowTime = (d = new Date()) =>
  String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
export function block(title: string, kind: Kind, detail = '', start = '', end = ''): Block {
  return { id: uid(), title, kind, detail, start, end, tasks: [] };
}
export const modeInfo: Record<Mode, string> = {
  Normal: '按熟悉的节奏安排工作和生活。',
  Slow: '给爱好、休息和相聚多留些时间。',
  Recovery: '照顾基本需要，把休息放在前面。',
};
export function suggested(mode: Mode, weekend = false): Block[] {
  if (mode === 'Recovery')
    return [
      block('喝点水，吃点东西', 'Nourishment', '先照顾好身体。', '10:00', '10:30'),
      block('出去透透气', 'Movement', '如果身体舒服，就出去走一小段。', '13:00', '13:30'),
      block('留一段时间休息', 'Rest', '这段时间，不必安排什么。', '15:00', '16:00'),
      block('早点放松下来', 'Rest', '把灯调暗，让自己慢慢安静下来。', '20:30', '21:00'),
    ];
  return [
    block(
      '晨间舒展',
      'Movement',
      '做做瑜伽，伸个懒腰，晒晒太阳。',
      weekend ? '08:00' : '07:00',
      weekend ? '08:45' : '07:45',
    ),
    mode === 'Slow'
      ? block('咖啡与闲书', 'Rest', '待在咖啡馆，不紧不慢地读一会儿。', '10:00', '11:00')
      : block('专心工作', 'Focus', '关掉通知，一次只做一件事。', '09:00', '11:30'),
    block('吃午饭，散散步', 'Nourishment', '离开屏幕，让眼睛也歇一会儿。', '12:30', '13:30'),
    mode === 'Slow'
      ? block('练一会儿音乐', 'Music', '先热热身，再弹一首自己喜欢的曲子。', '15:00', '16:30')
      : block('自己的小项目', 'Focus', '挑个感兴趣的点子，动手做一做。', '14:00', '16:00'),
    mode === 'Slow'
      ? block('和朋友吃晚饭', 'Connection', '好好吃顿饭，聊聊彼此的近况。', '18:30', '20:00')
      : block('音乐与运动', 'Music', '下班后，把时间留给喜欢的事。', '17:30', '18:30'),
    block('睡前放松', 'Rest', '放下手机，让一天慢慢收尾。', '21:00', '21:45'),
  ];
}
export function newDay(date: string): Day {
  const weekend = [0, 6].includes(asDate(date).getDay()),
    mode = weekend ? 'Slow' : 'Normal';
  return { date, mode, intention: '', blocks: [], anchors: [], resets: [], archived: [] };
}
const protocolEdition = 1;
const readingProtocol = () => ({
  id: 'reading-drift',
  title: '读着读着就走神',
  steps: [
    '回到最后读懂的那一行。用自己的话说说：到这里，发生了什么？',
    '给自己留一个小问题，比如「这个值从哪来？」或「第一次报错前发生了什么？」',
    '只追这一条线索：读下一段、跟一次函数调用，或看报错前的一条日志。',
    '接上了，就顺着读下去。还是读不进，留一句「回来先看……」，起身歇一会儿。',
  ],
});

// A saved edition distinguishes an older manual from one where the user removed this method.
export function withCurrentProtocols(prefs: Prefs): Prefs {
  if ((prefs.protocolEdition ?? 0) >= protocolEdition) return prefs;
  const protocols = [...prefs.protocols];
  const reading = readingProtocol();
  if (!protocols.some((p) => p.id === reading.id || p.title === reading.title)) {
    const neighbor = protocols.findIndex((p) => p.id === 'scattered');
    protocols.splice(neighbor < 0 ? protocols.length : neighbor + 1, 0, reading);
  }
  return { ...prefs, protocolEdition, protocols };
}

export const initialPrefs = (): Prefs => ({
  north: '',
  principles: [],
  routines: [
    {
      id: 'morning',
      title: '晨间舒展',
      detail: '舒舒服服地开始一天',
      steps: ['喝一杯水。', '铺好瑜伽垫。', '跟着身体的感觉活动一会儿。'],
    },
    {
      id: 'outside',
      title: '出门走走',
      detail: '去有阳光的地方',
      steps: ['把手机放到一边。', '到户外走走，或者打开窗，坐一会儿。'],
    },
    {
      id: 'evening',
      title: '睡前放松',
      detail: '给休息留点时间',
      steps: ['把手机放在离床远一点的地方充电。', '写几句手记。', '把灯调暗。'],
    },
  ],
  protocolEdition,
  protocols: [
    {
      id: 'scattered',
      title: '心里有点乱',
      steps: [
        '双脚踩实地面，慢慢呼吸一次。',
        '把手机放到伸手够不到的地方。',
        '选一件此刻想专心做的事。',
      ],
    },
    readingProtocol(),
    {
      id: 'bed',
      title: '一直起不了床',
      steps: [
        '先坐起来，喝两口水。',
        '洗把脸，换身舒服的衣服。',
        '如果觉得舒服，到窗边或户外见见天光。',
        '选一件接下来想做的小事。',
      ],
    },
    {
      id: 'social',
      title: '聚会后还静不下来',
      steps: [
        '把手机放好，今晚就不再看了。',
        '洗个澡，或者简单洗漱，换上睡衣。',
        '调暗灯光，放点安静的音乐。',
        '今晚就到这里吧。如果还想说点什么，可以写几句。',
      ],
    },
    {
      id: 'scroll',
      title: '刷手机停不下来',
      steps: [
        '把手机屏幕朝下，放到够不着的地方。',
        '站起来，看看身边有什么。',
        '接下来的十分钟，你想怎么过？',
      ],
    },
    {
      id: 'sleep',
      title: '昨晚没睡够',
      steps: [
        '喝点水，找点简单的东西吃。',
        '今天少做一点也可以。',
        '选一件力所能及的事，再留点时间休息。',
      ],
    },
    {
      id: 'plans',
      title: '计划被打乱了',
      steps: [
        '已经过去的那部分，就让它过去。',
        '想一件今天仍然在意的事。',
        '在接下来的时间里，给它留一个位置。',
      ],
    },
  ],
  templates: [],
  reviews: {},
  theme: 'Light',
});
// A tick from an older backup records participation, but says nothing about satisfaction.
export const blockFeeling = (b: Block) =>
  b.feeling === 'dissatisfied' ? 'skipped' : (b.feeling ?? (b.completedAt ? 'done' : null));
export function withBlockFeeling(b: Block, feeling: BlockFeeling | null): Block {
  return {
    ...b,
    feeling,
    completedAt: feeling && feeling !== 'skipped' ? (b.completedAt ?? null) : null,
  };
}
export function splitRemaining(blocks: Block[], at: string) {
  const unmarked = blocks.filter((b) => !blockFeeling(b));
  return {
    past: unmarked.filter((b) => b.start && !b.overnight && (b.end || b.start) <= at),
    remaining: unmarked.filter((b) => !b.start || b.overnight || (b.end || b.start) > at),
  };
}
export function replan(day: Day, at: string, keep: string[], first: string, mode: Mode): Day {
  const { past, remaining } = splitRemaining(day.blocks, at);
  const kept = new Set(remaining.filter((b) => keep.includes(b.id)).map((b) => b.id));
  const selected = day.blocks
    .filter((b) => blockFeeling(b) || kept.has(b.id))
    .map((b) => (!blockFeeling(b) && b.start && b.start < at ? { ...b, start: at } : b));
  const blocks = first.trim()
    ? [block(first.trim(), 'Open space', '从这件小事重新开始。', at), ...selected]
    : selected;
  return {
    ...day,
    mode,
    blocks,
    archived: [...day.archived, ...past, ...remaining.filter((b) => !keep.includes(b.id))],
  };
}

export const dateLabel = (key: string) =>
  formatDate(key, {
    ...(key.slice(0, 4) !== String(new Date().getFullYear()) ? { year: 'numeric' as const } : {}),
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  });
export const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
export const momentsOf = (d: Day) =>
  [...(d.check ? [d.check] : []), ...(d.moments ?? [])].sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at),
  );
export const thoughtsOf = (p: Prefs): Thought[] =>
  p.thoughts ?? [
    ...(p.north ? [{ id: 'north', type: '原则' as const, text: p.north }] : []),
    ...p.principles.map((text, i) => ({ id: 'principle-' + i, type: '原则' as const, text })),
  ];
export const pinnedThought = (p: Prefs) =>
  p.pin ? thoughtsOf(p).find((t) => t.id === p.pin) : undefined;
export const microSteps = (p: Prefs) => [
  ...new Set([
    '喝一杯水。',
    '拉开窗帘，看看天光。',
    '穿上鞋，出门走一小段。',
    ...p.routines.flatMap((r) => r.steps),
  ]),
];
