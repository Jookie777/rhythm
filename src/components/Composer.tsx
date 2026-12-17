import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock3,
  Plus,
  Search,
  X,
  Layers,
  BriefcaseBusiness,
  ReceiptText,
  Dumbbell,
  House,
  Phone,
  BookOpen,
  Utensils,
  Moon,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../appContext';
import { groups, offset, nowTime, uid, type Group } from '../data/model';
import {
  catalog,
  durationFor,
  groupInfo,
  occupiedFor,
  planDraft,
  scheduleStart,
  type DraftPick,
  type StartPolicy,
} from '../data/catalog';
import { starterIdeas, frequentActivities, pickActivity } from '../data/planning';
import { setDay, setPrefs } from '../data/store';
import { Button, Modal } from './ui';
import { DraftBlockRow } from './DraftBlockRow';
export const groupIcons: Record<Group, LucideIcon> = {
  main: BriefcaseBusiness,
  errands: ReceiptText,
  sport: Dumbbell,
  home: House,
  family: Phone,
  learn: BookOpen,
  social: Utensils,
  rest: Moon,
};

type Category = Group | 'often' | 'all' | 'combo';
export function Composer() {
  const { day, date, days, prefs, now, today, close, notify, modal } = useApp();
  const combos = starterIdeas(date, days, prefs);
  const [picks, setPicks] = useState<DraftPick[]>(
      () => combos.find((c) => c.id === modal?.id)?.create() ?? [],
    ),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState<Category>('often');
  const [policy, setPolicy] = useState<StartPolicy>('auto'),
    [specified, setSpecified] = useState('07:00'),
    [edit, setEdit] = useState<string | null>(picks.length === 1 ? picks[0].key : null);
  const search = useRef<HTMLInputElement>(null),
    library = useMemo(() => [...catalog, ...(prefs.activities ?? [])], [prefs.activities]),
    frequent = useMemo(() => frequentActivities(library, days, date), [library, days, date]),
    name = query.trim(),
    term = name.toLocaleLowerCase();
  const first = picks.find((x) => x.timing !== 'loose');
  const hasAuto = picks.some((p) => !p.timing || p.timing === 'auto');
  const batchStart = picks.length > 1 && hasAuto;
  const activePolicy = hasAuto && (batchStart || policy !== 'at' || specified) ? policy : 'auto';
  const from = scheduleStart(
    activePolicy,
    day.blocks,
    nowTime(now),
    specified,
    date === today,
    first?.timing === 'fixed' ? first.anchor : first?.preset.hint,
  );
  const plan = planDraft(
    picks,
    from.time,
    occupiedFor(date, days, offset(date, -1)),
    from.hints,
    days[offset(date, 1)]?.blocks ?? [],
  );
  const preview = new Map(plan.blocks.map((b) => [b.id, b]));
  const byKey = new Map(picks.map((p) => [p.key, p]));
  const rows = plan.error ? picks : plan.blocks.map((b) => byKey.get(b.id)!);
  const mayReorder = picks.every((p) => !p.timing || p.timing === 'auto');
  const found =
    category === 'combo'
      ? []
      : category === 'often' && !name
        ? frequent
        : library.filter(
            (p) =>
              (category === 'all' || category === 'often' || p.group === category) &&
              (!name || (p.name + groupInfo[p.group].name).toLocaleLowerCase().includes(term)),
          );
  const bundles =
    category === 'often' || category === 'combo' || category === 'all'
      ? combos.filter((c) =>
          name ? c.name.toLowerCase().includes(term) : category !== 'often' || !c.id.includes(':'),
        )
      : [];
  const create =
    !!name &&
    !library.some((p) => p.name.toLocaleLowerCase() === term) &&
    !combos.some((c) => c.name === name);
  function add(items: DraftPick[]) {
    setPicks((xs) => [...xs, ...items]);
    setQuery('');
    setEdit(items.length === 1 ? items[0].key : null);
  }
  function addCustom() {
    const group = groups.find((g) => g === category) ?? 'errands';
    add([pickActivity({ id: uid(), name, group, duration: 30 }, prefs, true)]);
  }
  function patch(id: string, vals: Partial<DraftPick>) {
    if ('timing' in vals || 'duration' in vals) vals.partial = undefined;
    setPicks((xs) => xs.map((x) => (x.key === id ? { ...x, ...vals } : x)));
    if (picks.length === 1 && vals.timing) setPolicy('auto');
  }
  function move(i: number, n: number) {
    setPicks((xs) => {
      const next = [...xs];
      [next[i], next[i + n]] = [next[i + n], next[i]];
      return next;
    });
  }
  function save() {
    if (!picks.length || plan.error) return;
    setDay({ ...day, blocks: [...day.blocks, ...plan.blocks] });
    const remembered = picks.filter((x) => x.remember);
    if (remembered.length)
      setPrefs({
        ...prefs,
        activities: [
          ...(prefs.activities ?? []),
          ...remembered
            .filter((x) => x.custom || (x.original && !x.original.preset))
            .map((x) => ({ ...x.preset, duration: x.duration })),
        ],
        durations: {
          ...prefs.durations,
          ...Object.fromEntries(remembered.map((x) => [x.preset.id, x.duration])),
        },
      });
    close();
    notify('已加入当天行程');
  }
  return (
    <Modal wide title="安排行程" kicker="当天行程" onClose={close}>
      <div className="picker-search">
        <Search size={17} />
        <input
          ref={search}
          data-focus={
            !picks.length && window.matchMedia('(pointer: fine)').matches ? true : undefined
          }
          aria-label="搜索或新建活动"
          placeholder="搜索活动，也可以直接输入新名称"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key !== 'Enter' ||
              e.nativeEvent.isComposing ||
              e.nativeEvent.keyCode === 229 ||
              !name
            )
              return;
            e.preventDefault();
            const exact = library.find((p) => p.name.toLocaleLowerCase() === term);
            const combo = combos.find((c) => c.name === name);
            if (exact) add([pickActivity(exact, prefs)]);
            else if (combo) add(combo.create());
            else addCustom();
          }}
        />
        {name && (
          <button
            className="icon-button"
            aria-label="清空搜索"
            onClick={() => {
              setQuery('');
              search.current?.focus();
            }}
          >
            <X size={14} />
          </button>
        )}
        <select
          aria-label="筛选活动分类"
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
        >
          <option value="often">常用</option>
          <option value="all">全部活动</option>
          {groups.map((g) => (
            <option key={g} value={g}>
              {groupInfo[g].name}
            </option>
          ))}
          <option value="combo">组合与模板</option>
        </select>
      </div>
      <div className={'activity-catalog unified-catalog' + (picks.length ? ' has-picks' : '')}>
        {found.map((p) => {
          const I = groupIcons[p.group];
          return (
            <button
              type="button"
              key={p.id}
              className={'activity-choice tone-' + p.group}
              onClick={() => add([pickActivity(p, prefs)])}
            >
              <I size={16} />
              <span>
                <b>{p.name}</b>
                <small>{durationFor(p, prefs)} 分钟</small>
              </span>
              <Plus size={13} />
            </button>
          );
        })}
        {bundles.map((c) => (
          <button
            type="button"
            key={c.id}
            className="activity-choice bundle-choice"
            onClick={() => add(c.create())}
          >
            <Layers size={16} />
            <span>
              <b>{c.name}</b>
              <small>{c.count} 个活动</small>
            </span>
            <Plus size={13} />
          </button>
        ))}
        {create && (
          <button type="button" className="create-query" onClick={addCustom}>
            <Plus size={15} />
            新建「{name}」<small>加入本次安排</small>
          </button>
        )}
        {!create && !found.length && !bundles.length && (
          <p className="picker-empty">当前分类里没有这个活动。可切换到「全部活动」。</p>
        )}
      </div>
      {picks.length > 0 && (
        <section className="draft-preview" aria-label="待加入的行程">
          <div className="queue-head">
            <div className="eyebrow">
              <Clock3 size={14} />
              待加入 · {picks.length} 项
            </div>
          </div>
          {batchStart && (
            <div className="batch-start">
              <label>
                自动时段起点
                <input
                  type="time"
                  value={from.time}
                  onChange={(e) => {
                    setSpecified(e.target.value);
                    setPolicy('at');
                  }}
                />
              </label>
              {date === today && (
                <button
                  type="button"
                  className="text-link"
                  aria-pressed={policy === 'now'}
                  onClick={() => setPolicy('now')}
                >
                  从现在排
                </button>
              )}
              {policy !== 'auto' && (
                <button type="button" className="text-link" onClick={() => setPolicy('auto')}>
                  恢复默认
                </button>
              )}
            </div>
          )}
          <ol className="draft-list">
            {rows.map((x, i) => (
              <DraftBlockRow
                key={x.key}
                pick={x}
                preview={preview.get(x.key)}
                usualDuration={durationFor(x.preset, prefs)}
                editing={edit === x.key}
                index={i}
                count={picks.length}
                startOverride={picks.length === 1 && activePolicy !== 'auto'}
                onFromNow={
                  date === today && picks.length === 1 && activePolicy !== 'now'
                    ? () => {
                        patch(x.key, {
                          timing: 'auto',
                          anchor: undefined,
                          duration:
                            Number.isInteger(x.duration) && x.duration > 0 && x.duration < 1440
                              ? x.duration
                              : durationFor(x.preset, prefs),
                        });
                        setPolicy('now');
                      }
                    : undefined
                }
                onToggle={() => setEdit(edit === x.key ? null : x.key)}
                onPatch={(vals) => patch(x.key, vals)}
                onMove={mayReorder ? (n) => move(i, n) : undefined}
                onRemove={() => {
                  setPicks((xs) => xs.filter((p) => p.key !== x.key));
                  if (edit === x.key) setEdit(null);
                  if (picks.length === 1) setPolicy('auto');
                }}
              />
            ))}
          </ol>
        </section>
      )}
      {plan.error && picks.length > 0 && (
        <p className="error-text" role="alert">
          {plan.error}
        </p>
      )}
      <div className="composer-foot">
        <small>
          {picks.length > 1 ? '点时间单独调整' : picks.length ? '' : '选择活动，自动排时间'}
        </small>
        <Button variant="primary" onClick={save} disabled={!picks.length || !!plan.error}>
          <Check size={15} />
          加入当天行程
        </Button>
      </div>
    </Modal>
  );
}
