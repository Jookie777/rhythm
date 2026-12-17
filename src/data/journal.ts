import { uid, type Entry } from './model.ts';

export function blankEntry(date: string, source = 'Free writing', resetId?: string): Entry {
  const at = new Date().toISOString();
  return { id: uid(), date, at, updated: at, source, resetId, title: '', body: '', tags: '' };
}

export const hasText = (e: Entry) => !!(e.title.trim() || e.body.trim() || e.tags.trim());
export function entryName(e: Entry) {
  return (
    e.title.trim() ||
    e.body
      .trim()
      .split('\n', 1)[0]
      .replace(/^#+\s*/, '')
      .slice(0, 72) ||
    e.tags.trim() ||
    '无标题手记'
  );
}
export function newestFirst(a: Entry, b: Entry) {
  return b.date.localeCompare(a.date) || b.at.localeCompare(a.at);
}
export function excerpt(e: Entry, query: string) {
  let body = e.body.trim();
  const match = query ? body.toLowerCase().indexOf(query) : -1;
  if (match >= 0) {
    const start = Math.max(0, match - 12);
    return (start ? '…' : '') + body.slice(start, start + 80);
  }
  if (!e.title.trim()) body = body.slice(entryName(e).length).trimStart();
  return body.replace(/[#*_]/g, '').slice(0, 80) || e.tags;
}
