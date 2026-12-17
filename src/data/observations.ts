import { blockFeeling, momentsOf, offset, weekStart, type Day } from './model.ts';

// Count calendar days, not the number of check-ins. A plan by itself is not evidence
// that the activity happened, and a same-day observation says nothing about causality.
export function recentDays(days: Record<string, Day>, date: string, today: string) {
  const end = [offset(weekStart(date), 6), today].sort()[0];
  const start = offset(end, -27);
  const records = Object.values(days)
    .filter((d) => d.date >= start && d.date <= end)
    .sort((a, b) => b.date.localeCompare(a.date));
  return { start, end, records };
}

export function byMood(records: Day[], mood: string) {
  const matches = records.flatMap((d) => {
    const moments = momentsOf(d).filter((m) => m.mind === mood);
    if (!moments.length) return [];
    const activities = new Set(
      [...d.blocks, ...d.archived]
        .filter((b) => {
          const mark = blockFeeling(b);
          return mark && mark !== 'skipped';
        })
        .map((b) => b.title),
    );
    return [{ date: d.date, moments, activities: [...activities] }];
  });
  const counts = new Map<string, number>();
  for (const day of matches)
    for (const name of day.activities) counts.set(name, (counts.get(name) ?? 0) + 1);
  const repeated = [...counts]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  return { matches, repeated };
}

export function byMethod(records: Day[]) {
  const groups = new Map<
    string,
    { title: string; events: { date: string; event: Day['resets'][number] }[] }
  >();
  for (const d of records)
    for (const r of [...d.resets].reverse()) {
      const id = r.protocolId ?? r.trigger;
      const group = groups.get(id) ?? { title: r.trigger, events: [] };
      group.events.push({ date: d.date, event: r });
      groups.set(id, group);
    }
  return [...groups].sort(([, a], [, b]) => b.events.length - a.events.length);
}
