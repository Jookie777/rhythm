import { useState } from 'react';
import { CalendarDays, Check, Link2 } from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, newDay, nowTime, offset, uid } from '../data/model';
import { occupiedFor, planDraft, scheduleStart, timeRange } from '../data/catalog';
import { inBlock, onDay } from '../data/todos';
import { putTodo, setDay } from '../data/store';
import { TodoCapture, TodoCheck } from './TodoList';
import { Modal, Button, Field } from './ui';

export function TodoDialog() {
  const { todos, days, today, now, modal, close, notify } = useApp(),
    t = todos[modal?.id ?? ''];
  const [title, setTitle] = useState(t?.title ?? ''),
    [key, setKey] = useState(modal?.dayKey ?? t?.date ?? ''),
    [target, setTarget] = useState(
      t?.blockId ?? (modal?.dayKey && !days[modal.dayKey]?.blocks.length ? 'new' : ''),
    ),
    [duration, setDuration] = useState(30),
    [start, setStart] = useState(''),
    [blockId] = useState(uid);
  if (!t)
    return (
      <Modal title="这件事已不在清单中" kicker="待办" onClose={close}>
        <p>关闭后可以继续查看其他待办。</p>
      </Modal>
    );
  const quick = !!modal?.dayKey;
  const d = key ? (days[key] ?? newDay(key)) : null,
    existing = d?.blocks ?? [],
    make = !!key && (target === 'new' || (quick && !existing.length)),
    linked = existing.find((b) => b.id === target);
  const auto = scheduleStart('auto', existing, nowTime(now), '', key === today);
  const plan =
    d && make
      ? planDraft(
          [
            {
              key: blockId,
              custom: true,
              preset: { id: 'todo', name: title.trim() || t.title, group: 'errands', duration },
              duration,
              timing: start ? 'fixed' : 'auto',
              anchor: start,
            },
          ],
          auto.time,
          occupiedFor(key, days, offset(key, -1)),
          false,
          days[offset(key, 1)]?.blocks ?? [],
        )
      : null;
  const proposed = plan?.blocks[0],
    valid =
      !!title.trim() &&
      (t.scope === 'life' || !!key) &&
      (!make || (!plan?.error && !!proposed)) &&
      (!quick || make || !!linked);
  return (
    <Modal
      title={quick ? t.title : '编辑与安排'}
      kicker={quick ? '放进行程 · ' + dateLabel(key) : '待办清单'}
      onClose={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const next = {
            ...t,
            title: title.trim(),
            date: key || null,
            blockId: make ? blockId : (linked?.id ?? null),
          };
          if (make && d && proposed) setDay({ ...d, blocks: [...d.blocks, proposed] }, [next]);
          else putTodo(next);
          close();
          notify(
            make
              ? '已留出时段，待办也在其中'
              : linked
                ? '待办已关联到「' + linked.title + '」'
                : '待办已保存',
          );
        }}
      >
        {!quick && (
          <>
            <Field label="要做的事">
              <input required value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label={t.scope === 'life' ? '安排在哪一天（可以留空）' : '安排在哪一天'}>
              <input
                type="date"
                required={t.scope === 'day'}
                value={key}
                onChange={(e) => {
                  setKey(e.target.value);
                  setTarget('');
                  setStart('');
                }}
              />
            </Field>
          </>
        )}
        {quick && existing.length > 0 ? (
          <fieldset className="todo-placement">
            <legend>放在哪个时段？</legend>
            <div>
              {existing.map((b) => (
                <label key={b.id}>
                  <input
                    type="radio"
                    name="placement"
                    checked={target === b.id}
                    onChange={() => setTarget(b.id)}
                  />
                  <span>{b.title}</span>
                  <small>{timeRange(b)}</small>
                </label>
              ))}
              <label>
                <input
                  type="radio"
                  name="placement"
                  checked={make}
                  onChange={() => setTarget('new')}
                />
                <span>单独留一段时间</span>
              </label>
            </div>
          </fieldset>
        ) : (
          !quick &&
          d && (
            <Field label="放在哪里">
              <select value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">只放在当天待办，不占时间</option>
                {existing.length > 0 && (
                  <optgroup label="当天已有时段">
                    {existing.map((b) => (
                      <option value={b.id} key={b.id}>
                        {b.title} · {timeRange(b)}
                      </option>
                    ))}
                  </optgroup>
                )}
                <option value="new">为这件事单独留一段时间</option>
              </select>
            </Field>
          )
        )}
        {make && (
          <div className="todo-slot">
            <div className="form-two">
              <Field label="预计用时（分钟）">
                <input
                  type="number"
                  required
                  min={1}
                  max={1439}
                  value={duration || ''}
                  onChange={(e) => setDuration(Number(e.target.value))}
                />
              </Field>
              <Field label="开始时间（可自动安排）">
                <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
              </Field>
            </div>
            {plan?.error ? (
              <p className="error-text" role="alert">
                {plan.error}
              </p>
            ) : (
              proposed && (
                <p className="info-strip">
                  <CalendarDays size={15} />
                  将新建时段 · {timeRange(proposed)}
                </p>
              )
            )}
          </div>
        )}
        {!quick && t.date && t.blockId && (t.date !== key || t.blockId !== target) && (
          <p className="dialog-intro">原来的时段仍会保留在行程中。</p>
        )}
        <div className="form-actions">
          <Button type="submit" variant="primary" disabled={!valid}>
            <Check size={14} />
            {make ? '加入行程' : quick ? '放进这个时段' : '保存待办'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function BlockTodosDialog() {
  const { modal, day, todos, close, notify } = useApp(),
    b = day.blocks.find((x) => x.id === modal?.id);
  const [choice, setChoice] = useState('');
  if (!b)
    return (
      <Modal title="这个时段已不在行程里" kicker="时段待办" onClose={close}>
        <p>原来的待办仍可在清单里找到。</p>
      </Modal>
    );
  const linked = inBlock(todos, day.date, b.id),
    available = onDay(todos, day.date).filter((t) => !t.blockId && !t.completedAt);
  return (
    <Modal title={b.title} kicker="时段待办" onClose={close}>
      <p className="dialog-intro">
        {dateLabel(day.date)} · {timeRange(b)}。列在这里的事，也会出现在当天待办。
      </p>
      <TodoCapture scope="day" date={day.date} blockId={b.id} label="给这个时段加一件事" />
      {linked.map((t) => (
        <div className="block-todo-item" key={t.id}>
          <TodoCheck item={t} />
          <button
            className="text-link"
            onClick={() => {
              putTodo({ ...t, blockId: null });
              notify('已解除关联，仍保留在当天待办');
            }}
          >
            解除关联
          </button>
        </div>
      ))}
      {!!available.length && (
        <form
          className="separate-form"
          onSubmit={(e) => {
            e.preventDefault();
            const t = available.find((x) => x.id === choice);
            if (t) {
              putTodo({ ...t, blockId: b.id });
              setChoice('');
            }
          }}
        >
          <Field label="从当天待办中挑选">
            <select value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="">选择一件待办…</option>
              {available.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" disabled={!choice} variant="outline">
            <Link2 size={14} />
            关联到这个时段
          </Button>
        </form>
      )}
    </Modal>
  );
}
