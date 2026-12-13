import type { Day, Todo } from './model';
/** Convert only live block notes into actionable items. Archived blocks and reusable templates remain snapshots. */
export function extractLegacyTasks(day: Day): { day: Day; added: Todo[] } {
  const added: Todo[] = [];
  const blocks = day.blocks.map((b) => {
    if (!b.tasks.length) return b;
    b.tasks.forEach((raw, index) => {
      const title = raw.trim();
      if (title)
        added.push({
          id: 'block-task:' + day.date + ':' + b.id + ':' + index,
          title,
          scope: 'day',
          date: day.date,
          blockId: b.id,
          createdAt: new Date(Date.parse(day.date + 'T00:00:00Z') + index).toISOString(),
          completedAt: null,
        });
    });
    return { ...b, tasks: [] };
  });
  return { day: blocks.some((b, i) => b !== day.blocks[i]) ? { ...day, blocks } : day, added };
}
export function onDay(records: Record<string, Todo>, date: string) {
  return Object.values(records)
    .filter((t) => t.date === date)
    .sort(byCreated);
}
export function inBlock(records: Record<string, Todo>, date: string, blockId: string) {
  return onDay(records, date).filter((t) => t.blockId === blockId);
}
export function inLife(records: Record<string, Todo>) {
  return Object.values(records)
    .filter((t) => t.scope === 'life')
    .sort(byCreated);
}
function byCreated(a: Todo, b: Todo) {
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}
export function reconcileTodos(
  day: Day,
  records: Record<string, Todo>,
  changes: Todo[] = [],
): Todo[] {
  // Removing/replacing a time reservation never deletes the underlying item.
  const live = new Set(day.blocks.map((b) => b.id)),
    patch = new Map(changes.map((t) => [t.id, t]));
  for (const t of Object.values(records)) {
    if (t.date === day.date && t.blockId && !live.has(t.blockId) && !patch.has(t.id))
      patch.set(t.id, { ...t, blockId: null });
  }
  return [...patch.values()].map((t) =>
    t.date === day.date && t.blockId && !live.has(t.blockId) ? { ...t, blockId: null } : t,
  );
}
