import { useId, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  CalendarArrowDown,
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
import { dateLabel, offset, uid, type Todo } from '../data/model';
import { timeRange } from '../data/catalog';
import { todoListName } from '../data/labels';
import { inBlock, inLife, onDay } from '../data/todos';
import { deleteTodo, putTodo } from '../data/store';
import { ActionMenu } from './ActionMenu';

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
        placeholder={blockId ? label : scope === 'day' ? '添加待办' : '以后想做的事'}
      />
      <button
        type="submit"
        disabled={!title.trim()}
        aria-label={'添加' + (blockId ? '时段' : scope === 'life' ? '生活' : '当天') + '待办'}
      >
        <span>添加</span> <CornerDownLeft size={12} />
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

export function BlockChecklist({ id }: { id: string }) {
  const { todos, date } = useApp(),
    items = inBlock(todos, date, id);
  if (!items.length) return null;
  return (
    <div className="block-checks">
      {items.map((t) => (
        <TodoCheck key={t.id} item={t} />
      ))}
    </div>
  );
}

const previewSize = 3;

export function TodoPanel({ scope }: { scope: Todo['scope'] }) {
  const { date, today, todos, days, open, notify } = useApp();
  const [removed, setRemoved] = useState<Todo | null>(null),
    [expanded, setExpanded] = useState(false),
    [showHistory, setShowHistory] = useState(false);
  const moreId = useId();
  const items = scope === 'life' ? inLife(todos) : onDay(todos, date),
    active = items.filter((t) => !t.completedAt).reverse(),
    done = items
      .filter((t) => t.completedAt)
      .sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!));
  const shown = scope === 'day' || showHistory ? done : done.slice(0, previewSize);
  const yesterday =
    date === today && scope === 'day'
      ? onDay(todos, offset(date, -1)).filter((t) => !t.completedAt)
      : [];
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
            ...(!t.completedAt && t.date && scope === 'day'
              ? [
                  {
                    label: date === today ? '移到明天' : '移到后一天',
                    icon: CalendarArrowDown,
                    run: () => {
                      putTodo({ ...t, date: offset(date, 1), blockId: null });
                      notify(date === today ? '已移到明天' : '已移到后一天');
                    },
                  },
                ]
              : []),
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
    <section className={'todo-panel todos-' + scope} aria-labelledby={'today-' + scope}>
      <h2 className="todo-head" id={'today-' + scope} tabIndex={-1} lang="en">
        {todoListName[scope]}
      </h2>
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
      {active.slice(0, previewSize).map(row)}
      {active.length > previewSize && (
        <>
          <button
            type="button"
            className="text-link todo-more"
            aria-controls={moreId}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? '收起其余待办' : '再看 ' + (active.length - previewSize) + ' 项'}
            <ChevronDown size={13} />
          </button>
          <div className="todo-overflow" id={moreId} data-expanded={expanded}>
            {active.slice(previewSize).map(row)}
          </div>
        </>
      )}
      {yesterday.length > 0 && (
        <details className="bring-todos">
          <summary>从昨天挑选</summary>
          {yesterday.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                putTodo({ ...t, date, blockId: null });
                notify('已移到今天');
              }}
            >
              <span>{t.title}</span>
              <Plus size={14} />
            </button>
          ))}
        </details>
      )}
      {done.length > 0 && (
        <div className="todo-done" role="group" aria-label="已完成">
          <h3>已完成</h3>
          {shown.map(row)}
          {scope === 'life' && done.length > previewSize && (
            <button
              className="text-link life-history"
              aria-expanded={showHistory}
              onClick={() => setShowHistory(!showHistory)}
            >
              {showHistory ? '收起早些的记录' : '更早的 ' + (done.length - previewSize) + ' 项'}
              <ChevronDown size={13} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
