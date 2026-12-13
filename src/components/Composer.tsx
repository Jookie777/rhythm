import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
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
  lengthLabel,
  occupiedFor,
  planDraft,
  presetById,
  scheduleStart,
  timeRange,
  toMinutes,
  type DraftPick,
  type Preset,
  type StartPolicy,
} from '../data/catalog';
import { setDay, setPrefs } from '../data/store';
import { Button, Field, Modal } from './ui';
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

const combos = [
  { name: '工作日组合', ids: ['yoga', 'work', 'gym', 'voice'] },
  { name: '周末组合', ids: ['yoga', 'book', 'family-call', 'dinner'] },
];
const often = ['yoga', 'work', 'gym', 'voice', 'piano', 'cook'];
const clockAt = (start: string, duration: number) => {
  if (!start || duration < 1) return '';
  const end = (toMinutes(start) + duration) % 1440;
  return String(Math.floor(end / 60)).padStart(2, '0') + ':' + String(end % 60).padStart(2, '0');
};
type Category = Group | 'often' | 'all' | 'combo';
export function Composer() {
  const { day, date, days, prefs, now, today, close, notify } = useApp();
  const [picks, setPicks] = useState<DraftPick[]>([]),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState<Category>('often');
  const [policy, setPolicy] = useState<StartPolicy>('auto'),
    [specified, setSpecified] = useState('07:00'),
    [settings, setSettings] = useState(false),
    [edit, setEdit] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null),
    library = [...catalog, ...(prefs.activities ?? [])],
    name = query.trim(),
    term = name.toLocaleLowerCase();
  const first = picks.find((x) => x.timing !== 'loose');
  const from = scheduleStart(
    policy,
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
        ? [...(prefs.activities ?? []), ...often.map(presetById)]
        : library.filter(
            (p) =>
              (category === 'all' || category === 'often' || p.group === category) &&
              (!name || (p.name + groupInfo[p.group].name).toLocaleLowerCase().includes(term)),
          );
  const bundles =
    category === 'often' || category === 'combo' || category === 'all'
      ? combos.filter((c) => !name || c.name.includes(name))
      : [];
  const create =
    !!name &&
    !library.some((p) => p.name.toLocaleLowerCase() === term) &&
    !combos.some((c) => c.name === name);
  function pick(p: Preset, custom = false): DraftPick {
    return { key: uid(), preset: p, duration: durationFor(p, prefs), custom };
  }
  function add(items: DraftPick[]) {
    setPicks((xs) => [...xs, ...items]);
    setQuery('');
    setEdit(null);
  }
  function addCustom() {
    const group = groups.find((g) => g === category) ?? 'errands';
    add([pick({ id: uid(), name, group, duration: 30 }, true)]);
  }
  function patch(id: string, vals: Partial<DraftPick>) {
    setPicks((xs) => xs.map((x) => (x.key === id ? { ...x, ...vals } : x)));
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
          ...remembered.filter((x) => x.custom).map((x) => ({ ...x.preset, duration: x.duration })),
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
      <p className="dialog-intro">选几件想做的事，时间会自动排好。</p>
      <div className="picker-search">
        <Search size={17} />
        <input
          ref={search}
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
            if (exact) add([pick(exact)]);
            else if (combo) add(combo.ids.map((id) => pick(presetById(id))));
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
          <option value="combo">组合</option>
        </select>
      </div>
      <div className="activity-catalog unified-catalog">
        {found.map((p) => {
          const I = groupIcons[p.group];
          return (
            <button
              type="button"
              key={p.id}
              className={'activity-choice tone-' + p.group}
              onClick={() => add([pick(p)])}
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
            key={c.name}
            className="activity-choice bundle-choice"
            onClick={() => add(c.ids.map((id) => pick(presetById(id))))}
          >
            <Layers size={16} />
            <span>
              <b>{c.name}</b>
              <small>{c.ids.length} 个活动</small>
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
              时间预览 · {picks.length} 项
            </div>
            <button
              className="timing-toggle"
              onClick={() => setSettings(!settings)}
              aria-label="调整起排方式"
              aria-expanded={settings}
            >
              {policy === 'auto'
                ? '自动安排'
                : policy === 'now'
                  ? '从现在开始'
                  : (specified || '指定时间') + ' 起'}
              <ChevronDown size={13} />
            </button>
          </div>
          {settings && (
            <div className="timing-settings">
              <Field label="从哪里开始排">
                <select
                  value={policy}
                  onChange={(e) => {
                    const next = e.target.value as StartPolicy;
                    if (next === 'at') setSpecified(from.time || '07:00');
                    setPolicy(next);
                  }}
                >
                  <option value="auto">自动安排</option>
                  {date === today && <option value="now">从现在开始</option>}
                  <option value="at">指定时间</option>
                </select>
              </Field>
              {policy === 'at' ? (
                <Field label="起排时间">
                  <input
                    type="time"
                    value={specified}
                    required
                    onChange={(e) => setSpecified(e.target.value)}
                  />
                </Field>
              ) : (
                <p>
                  {policy === 'auto'
                    ? '接续已有行程。空白日优先用活动的常用时间；今天临时加的事，从现在开始。'
                    : '从当前时间起，自动避开已有安排。'}
                </p>
              )}
            </div>
          )}
          <ol className="draft-list">
            {rows.map((x, i) => {
              const b = preview.get(x.key),
                editing = edit === x.key;
              return (
                <li key={x.key}>
                  <button
                    type="button"
                    className="draft-summary"
                    aria-label={'调整「' + x.preset.name + '」'}
                    aria-expanded={editing}
                    onClick={() => setEdit(editing ? null : x.key)}
                  >
                    <span className="draft-index">{String(i + 1).padStart(2, '0')}</span>
                    <span className="draft-name">
                      <b>{x.preset.name}</b>
                      <small>{groupInfo[x.preset.group].name}</small>
                    </span>
                    <span className="draft-range">
                      {b ? timeRange(b) : '待调整'}
                      <small>{x.timing === 'loose' ? '' : lengthLabel(x.duration)}</small>
                    </span>
                    <ChevronDown size={13} />
                  </button>
                  {editing && (
                    <div className="draft-edit">
                      <div className="form-two">
                        <Field label="安排方式">
                          <select
                            value={x.timing ?? 'auto'}
                            onChange={(e) => {
                              const timing = e.target.value as DraftPick['timing'];
                              patch(x.key, {
                                timing,
                                anchor: x.anchor || b?.start || from.time,
                                duration: x.duration || 30,
                              });
                            }}
                          >
                            <option value="auto">自动安排</option>
                            <option value="fixed">指定起止时间</option>
                            <option value="loose">随时，不占时间</option>
                          </select>
                        </Field>
                        {x.timing !== 'fixed' && x.timing !== 'loose' && (
                          <Field label="时长（分钟）">
                            <input
                              type="number"
                              min="1"
                              max="1439"
                              aria-label={x.preset.name + '时长'}
                              value={x.duration || ''}
                              onChange={(e) => patch(x.key, { duration: Number(e.target.value) })}
                            />
                          </Field>
                        )}
                        {x.custom && (
                          <Field label="活动分类">
                            <select
                              value={x.preset.group}
                              onChange={(e) =>
                                patch(x.key, {
                                  preset: { ...x.preset, group: e.target.value as Group },
                                })
                              }
                            >
                              {groups.map((g) => (
                                <option key={g} value={g}>
                                  {groupInfo[g].name}
                                </option>
                              ))}
                            </select>
                          </Field>
                        )}
                      </div>
                      {x.timing === 'fixed' && (
                        <div className="form-two">
                          <Field label="开始时间">
                            <input
                              type="time"
                              value={x.anchor ?? ''}
                              onChange={(e) => patch(x.key, { anchor: e.target.value })}
                            />
                          </Field>
                          <Field
                            label={
                              '结束时间' +
                              (x.anchor && toMinutes(x.anchor) + x.duration >= 1440
                                ? '（次日）'
                                : '')
                            }
                          >
                            <input
                              type="time"
                              value={clockAt(x.anchor ?? '', x.duration)}
                              onChange={(e) =>
                                patch(x.key, {
                                  duration:
                                    e.target.value && x.anchor
                                      ? (toMinutes(e.target.value) - toMinutes(x.anchor) + 1440) %
                                        1440
                                      : 0,
                                })
                              }
                            />
                          </Field>
                        </div>
                      )}
                      {(x.custom || x.duration !== durationFor(x.preset, prefs) || x.remember) && (
                        <label className="tick-line">
                          <input
                            type="checkbox"
                            checked={!!x.remember}
                            onChange={(e) => patch(x.key, { remember: e.target.checked })}
                          />
                          {x.custom ? '把这个活动存入常用' : '下次也用这个时长'}
                        </label>
                      )}
                      <div className="draft-tools">
                        <button
                          className="text-link"
                          onClick={() => {
                            setPicks((xs) => xs.filter((v) => v.key !== x.key));
                            setEdit(null);
                          }}
                        >
                          移出本次安排
                        </button>
                        <span />
                        {mayReorder && (
                          <>
                            <button
                              className="icon-button"
                              disabled={i === 0}
                              aria-label={'上移' + x.preset.name}
                              onClick={() => move(i, -1)}
                            >
                              <ArrowUp size={14} />
                            </button>
                            <button
                              className="icon-button"
                              disabled={i === picks.length - 1}
                              aria-label={'下移' + x.preset.name}
                              onClick={() => move(i, 1)}
                            >
                              <ArrowDown size={14} />
                            </button>
                          </>
                        )}
                        <button className="text-link" onClick={() => setEdit(null)}>
                          收起
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {plan.error && picks.length > 0 && (
        <p className="error-text" role="alert">
          {plan.error}
        </p>
      )}
      <div className="composer-foot">
        <small>{picks.length ? '点一个时段可微调' : '可连续选择多个活动'}</small>
        <Button variant="primary" onClick={save} disabled={!picks.length || !!plan.error}>
          <Check size={15} />
          加入当天行程
        </Button>
      </div>
    </Modal>
  );
}
