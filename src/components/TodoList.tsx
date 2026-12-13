import { useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  Check,
  ChevronDown,
  CornerDownLeft,
  Link2,
  Pencil,
  Plus,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, uid, type Todo } from '../data/model';
import { timeRange } from '../data/catalog';
import { inBlock, inLife, onDay } from '../data/todos';
import { deleteTodo, putTodo } from '../data/store';
import { ActionMenu } from './ActionMenu';
import { Eyebrow } from './ui';

export function TodoCapture({
  scope,
  date,
  blockId = null,
  label,
}: {
  scope: Todo['scope'];
  date: string | null;
  blockId?: string | null;
  label: string;
}) {
  const [title, setTitle] = useState('');
  return (
    <form
      className="todo-capture"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        putTodo({
          id: uid(),
          title: title.trim(),
          scope,
          date,
          blockId,
          createdAt: new Date().toISOString(),
          completedAt: null,
        });
        setTitle('');
      }}
    >
      <Plus size={16} />
      <input
        aria-label={label}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={label}
      />
      <button
        type="submit"
        disabled={!title.trim()}
        aria-label={'添加' + (blockId ? '时段' : scope === 'life' ? '生活' : '当天') + '待办'}
      >
        添加 <CornerDownLeft size={12} />
      </button>
    </form>
  );
}
export function TodoCheck({ item }: { item: Todo }) {
  return (
    <label className={'todo-check ' + (item.completedAt ? 'done' : '')}>
      <input
        type="checkbox"
        checked={!!item.completedAt}
        aria-label={'完成「' + item.title + '」'}
        onChange={(e) =>
          putTodo({ ...item, completedAt: e.target.checked ? new Date().toISOString() : null })
        }
      />
      <span className="check-mark" aria-hidden="true">
        {item.completedAt && <Check size={11} />}
      </span>
      <span className="todo-title">{item.title}</span>
    </label>
  );
}

export function BlockTodoPreview({ id }: { id: string }) {
  const { todos, date } = useApp(),
    items = inBlock(todos, date, id),
    [all, setAll] = useState(false);
  if (!items.length) return null;
  return (
    <div className="block-checks" aria-label="时段待办">
      {(all ? items : items.slice(0, 2)).map((t) => (
        <TodoCheck key={t.id} item={t} />
      ))}
      {items.length > 2 && (
        <button className="text-link" onClick={() => setAll(!all)}>
          {all ? '收起' : '另有 ' + (items.length - 2) + ' 项'}
          <ChevronDown size={12} />
        </button>
      )}
    </div>
  );
}

export function TodoPanel() {
  const { date, today, todos, days, open, notify } = useApp();
  const [scope, setScope] = useState<Todo['scope']>('day'),
    [removed, setRemoved] = useState<Todo | null>(null);
  const items = scope === 'life' ? inLife(todos) : onDay(todos, date),
    active = items.filter((t) => !t.completedAt),
    done = items
      .filter((t) => t.completedAt)
      .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!));
  const caption =
    scope === 'life'
      ? '以后想做的事，先收在这里。哪天想做，再放进那天。'
      : '只记这一天想做的事。需要留时间，就把它放进行程。';
  const when = (key: string) => (key === today ? '今天' : dateLabel(key));
  const row = (t: Todo) => {
    const linked =
      t.date && t.blockId ? days[t.date]?.blocks.find((b) => b.id === t.blockId) : undefined;
    return (
      <div className="todo-line" key={t.id}>
        <div className="todo-line-main">
          <TodoCheck item={t} />
          {(linked || (scope === 'life' && t.date) || (scope === 'day' && t.scope === 'life')) && (
            <small className="todo-meta">
              {scope === 'day' && t.scope === 'life' && (
                <span>
                  <BookMarked size={11} />
                  生活待办
                </span>
              )}
              {scope === 'life' && t.date && (
                <span>
                  <CalendarDays size={11} />
                  {when(t.date)}
                </span>
              )}
              {linked && (
                <span>
                  <Link2 size={11} />
                  {linked.title} · {timeRange(linked)}
                </span>
              )}
            </small>
          )}
        </div>
        {!t.completedAt && !linked && scope === 'day' && (
          <button
            className="todo-quick"
            onClick={() => open({ type: 'todo', id: t.id, dayKey: date })}
          >
            放进行程 <ArrowRight size={12} />
          </button>
        )}
        {!t.completedAt && scope === 'life' && !t.date && (
          <button
            className="todo-quick"
            onClick={() => {
              putTodo({ ...t, date, blockId: null });
              notify('已加入' + when(date) + '的待办');
            }}
          >
            排到{date === today ? '今天' : '当天'} <ArrowRight size={12} />
          </button>
        )}
        <ActionMenu
          label={'待办「' + t.title + '」的更多操作'}
          items={[
            { label: '编辑与安排', icon: Pencil, run: () => open({ type: 'todo', id: t.id }) },
            ...(t.scope === 'day'
              ? [
                  {
                    label: '移入生活待办',
                    icon: BookMarked,
                    run: () => {
                      putTodo({ ...t, scope: 'life', date: null, blockId: null });
                      notify('已移入生活待办');
                    },
                  },
                ]
              : t.date
                ? [
                    {
                      label: '暂不安排日期',
                      icon: CalendarDays,
                      run: () => {
                        putTodo({ ...t, date: null, blockId: null });
                        notify('已留在生活待办');
                      },
                    },
                  ]
                : []),
            {
              label: '移除待办',
              icon: Trash2,
              remove: true,
              run: () => {
                deleteTodo(t.id);
                setRemoved(t);
              },
            },
          ]}
        />
      </div>
    );
  };
  return (
    <section className="todo-panel" aria-label="待办清单">
      <div className="todo-head">
        <div>
          <Eyebrow>
            <i className="number">02</i> 手边的事
          </Eyebrow>
          <h2>待办清单</h2>
        </div>
        <div className="todo-switch" role="group" aria-label="清单范围">
          {(['day', 'life'] as const).map((s) => (
            <button type="button" key={s} aria-pressed={s === scope} onClick={() => setScope(s)}>
              {s === 'day' ? '当天待办' : '生活待办'}
            </button>
          ))}
        </div>
      </div>
      <p className="section-sub">{caption}</p>
      <TodoCapture
        key={'capture:' + scope + (scope === 'day' ? date : '')}
        scope={scope}
        date={scope === 'day' ? date : null}
        label={scope === 'day' ? '添加一件当天的小事' : '添加一件以后想做的事'}
      />
      {removed && (
        <div className="block-removal">
          <span role="status">已移除「{removed.title}」</span>
          <button
            className="text-link"
            onClick={() => {
              putTodo(removed);
              setRemoved(null);
            }}
          >
            <Undo2 size={13} />
            撤销移除
          </button>
          <button
            className="icon-button"
            aria-label="关闭待办撤销提示"
            onClick={() => setRemoved(null)}
          >
            <X size={13} />
          </button>
        </div>
      )}
      {active.map(row)}
      {done.length > 0 && (
        <details className="todo-done" key={'done:' + scope + date}>
          <summary>已完成（{done.length}）</summary>
          {done.map(row)}
        </details>
      )}
    </section>
  );
}
