import {
  groupOf,
  lengthOf,
  occupiedFor,
  placePicks,
  presetById,
  durationFor,
  ordered,
  touchesNext,
  type DraftPick,
  type Preset,
} from './catalog.ts';
import {
  blockFeeling,
  offset,
  replan,
  splitRemaining,
  uid,
  type Block,
  type Day,
  type Prefs,
} from './model.ts';

// Hints belong to the combination. Picking a single activity still uses its normal time.
const combos: { id: string; name: string; items: [string, string?][] }[] = [
  { id: 'weekday', name: '工作日组合', items: [['yoga'], ['work'], ['gym'], ['voice', '20:00']] },
  {
    id: 'weekend',
    name: '周末组合',
    items: [
      ['yoga', '08:30'],
      ['book', '10:00'],
      ['family-call', '15:00'],
      ['dinner', '18:30'],
    ],
  },
];
export function pickActivity(preset: Preset, prefs: Prefs, custom = false): DraftPick {
  return { key: uid(), preset, duration: durationFor(preset, prefs), custom };
}

// Only the schedule crosses days. A fresh draft never carries a rating, task or journal link.
export function repeatPlan(blocks: Block[]): DraftPick[] {
  return blocks.map((b) => {
    const duration = lengthOf(b) || 30;
    return {
      key: uid(),
      preset: { id: b.preset ?? uid(), name: b.title, group: groupOf(b), duration },
      duration,
      timing: b.start ? 'fixed' : 'loose',
      anchor: b.start,
      original: b,
      partial: b.start && !b.end ? 'start' : !b.start && b.end ? 'end' : undefined,
    };
  });
}

export function starterIdeas(date: string, days: Record<string, Day>, prefs: Prefs) {
  return [
    ...[1, 7].flatMap((n) => {
      const source = days[offset(date, -n)];
      return source?.blocks.length
        ? [
            {
              id: 'repeat:' + n,
              name: n === 1 ? '沿用前一天' : '沿用上周同一天',
              count: source.blocks.length,
              create: () => repeatPlan(source.blocks),
            },
          ]
        : [];
    }),
    ...prefs.templates
      .filter((t) => t.blocks.length)
      .map((t) => ({
        id: 'template:' + t.id,
        name: t.title,
        count: t.blocks.length,
        create: () => repeatPlan(t.blocks),
      })),
    ...combos.map((c) => ({
      id: c.id,
      name: c.name,
      count: c.items.length,
      create: () =>
        c.items.map(([id, hint]) => {
          const preset = presetById(id);
          return pickActivity(hint ? { ...preset, hint } : preset, prefs);
        }),
    })),
    {
      id: 'recovery',
      name: '休整组合',
      count: 3,
      create: () =>
        ['meal', 'walk', 'lie'].map((id) => ({
          ...pickActivity(presetById(id), prefs),
          timing: 'loose' as const,
        })),
    },
  ];
}

// Rank recent choices locally, so the short list stays useful without a favorites manager.
export function frequentActivities(library: Preset[], days: Record<string, Day>, date: string) {
  const hits = new Map<string, number>();
  for (let i = 0; i < 28; i++) {
    for (const b of days[offset(date, -i)]?.blocks ?? []) {
      if (b.preset) hits.set(b.preset, (hits.get(b.preset) ?? 0) + 28 - i);
    }
  }
  const defaults = ['yoga', 'work', 'gym', 'voice', 'piano', 'cook'].map(presetById);
  return [
    ...new Map(
      [
        ...library.filter((p) => hits.has(p.id)).sort((a, b) => hits.get(b.id)! - hits.get(a.id)!),
        ...library.filter((p) => !presetById(p.id)),
        ...defaults,
      ].map((p) => [p.id, p]),
    ).values(),
  ].slice(0, 6);
}

export function replanOptions(day: Day, at: string) {
  const { past, remaining } = splitRemaining(day.blocks, at);
  const earlier = day.archived.filter((b) => !blockFeeling(b));
  return { past: [...past, ...earlier], remaining };
}

export function previewReplan(
  day: Day,
  days: Record<string, Day>,
  at: string,
  removed: string[],
  bring: string[],
  first: string,
  minutes: number,
) {
  const { past, remaining } = replanOptions(day, at);
  const keep = remaining.filter((b) => !removed.includes(b.id)).map((b) => b.id);
  const base = replan(day, at, keep, '', day.mode);
  const picked = past.filter((b) => bring.includes(b.id));
  const extra = first.trim()
    ? [
        {
          id: '',
          title: first.trim(),
          kind: 'Open space' as const,
          detail: '',
          tasks: [],
          start: '',
          end: '',
        },
      ]
    : [];
  const incoming: Block[] = [...extra, ...picked];
  if (!at || (extra.length && (!Number.isInteger(minutes) || minutes < 1 || minutes > 1439)))
    return { error: '请检查开始时间和时长。', day: base, shifted: [] };
  const occupied = occupiedFor(day.date, { ...days, [day.date]: base }, offset(day.date, -1));
  const placed = placePicks(
    incoming.map((b) => ({
      key: b.id,
      duration: b.id ? lengthOf(b) || 30 : minutes,
      preset: { id: b.preset ?? '', name: b.title, group: groupOf(b), duration: 30 },
    })),
    at,
    occupied,
    false,
  );
  const shifted = placed.blocks.map((slot, i) => ({
    ...incoming[i],
    start: slot.start,
    end: slot.end,
    overnight: slot.overnight,
  }));
  if (placed.overflow || touchesNext(shifted, days[offset(day.date, 1)]?.blocks ?? [])) {
    return { error: '没有合适的空档，试试少选一项或缩短时长。', day: base, shifted: [] };
  }
  return {
    error: '',
    day: {
      ...base,
      archived: base.archived.filter((b) => !picked.some((p) => p.id === b.id)),
      blocks: ordered([...base.blocks, ...shifted]),
    },
    shifted,
  };
}
