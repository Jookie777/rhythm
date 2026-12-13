import { useState } from 'react';
import { TodoPanel } from '../components/TodoList';
import { DayBlocks } from '../components/DayBlocks';
import {
  ArrowDownUp,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Clock3,
  Compass,
  Feather,
  LayoutTemplate,
  ListChecks,
  CalendarDays,
  BookMarked,
  Plus,
  Sun,
} from 'lucide-react';
import { useApp } from '../appContext';
import {
  clock,
  nowTime,
  dateLabel,
  offset,
  pinnedThought,
  momentsOf,
  timeLabel,
} from '../data/model';
import { timeRange } from '../data/catalog';
import { todoListName } from '../data/labels';
import { Button, Eyebrow } from '../components/ui';
import { ActionMenu } from '../components/ActionMenu';
// Hashes select top-level pages; in-page shortcuts move focus without changing the route.
function WorkspaceShortcuts() {
  return (
    <nav className="workspace-shortcuts" aria-label="跳到今日的某一栏">
      {(
        [
          { id: 'schedule', label: '行程', Icon: CalendarDays },
          { id: 'day', label: todoListName.day, Icon: ListChecks },
          { id: 'life', label: todoListName.life, Icon: BookMarked },
        ] as const
      ).map(({ id, label, Icon }) => (
        <button
          type="button"
          lang={id === 'schedule' ? undefined : 'en'}
          key={id}
          aria-controls={'today-' + id}
          onClick={() => {
            const heading = document.getElementById('today-' + id);
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView({ block: 'start' });
          }}
        >
          <Icon size={14} />
          {label}
        </button>
      ))}
    </nav>
  );
}
export function Today() {
  const { day, date, today, now, prefs, days, open, nav, write } = useApp();
  const [archive, setArchive] = useState(false);
  const pin = pinnedThought(prefs),
    at = nowTime(now),
    isToday = date === today,
    moments = momentsOf(day);
  const previous = (days[offset(date, -1)]?.blocks ?? []).filter(
    (b) => b.overnight && b.end > '00:00',
  );
  return (
    <>
      <section className="hero today-banner">
        <div aria-hidden="true" className="hero-art" />
        <div className="hero-content">
          <div className="banner-meta">
            <div className="hero-date">
              <Sun size={14} />
              {isToday ? '今日手记' : '日间手记'}
              <span className="mini-dot" />
              {isToday ? clock(at) : dateLabel(date)}
            </div>
            <button type="button" className="banner-write" onClick={() => write('Daily note')}>
              <Feather size={13} />
              随手写几句
            </button>
          </div>
          <h1>
            {isToday ? '今天，' : '这一天，'}
            <em>按自己的节奏。</em>
          </h1>
          {pin ? (
            <button
              type="button"
              className="banner-principle"
              title={pin.text}
              onClick={() => nav('My Rhythm')}
            >
              <Bookmark size={13} />
              <span>{pin.text}</span>
              <ChevronRight size={13} />
            </button>
          ) : (
            <p className="banner-tagline">用心过日子，不必时刻用力。</p>
          )}
        </div>
        <span className="plate" aria-hidden="true">
          图 01　／　河谷
        </span>
      </section>
      <WorkspaceShortcuts />
      <div className="today-workspace">
        <div className="today-agenda">
          <section className="schedule-today" aria-labelledby="today-schedule">
            <div className="section-heading">
              <div>
                <Eyebrow>
                  <i className="number">01</i> 时间的去向
                </Eyebrow>
                <h2 tabIndex={-1} id="today-schedule">
                  当天行程
                </h2>
              </div>
              <div className="inline-actions">
                <Button variant="primary" onClick={() => open({ type: 'compose' })}>
                  <Plus size={15} />
                  安排行程
                </Button>
                <ActionMenu
                  label="当天行程选项"
                  items={[
                    ...(day.blocks.length
                      ? [
                          {
                            label: '重排余下时间',
                            icon: ArrowDownUp,
                            run: () => open({ type: 'replan' }),
                          },
                        ]
                      : []),
                    {
                      label: '日程模板',
                      icon: LayoutTemplate,
                      run: () => open({ type: 'templates' }),
                    },
                  ]}
                />
              </div>
            </div>
            {day.intention && (
              <p className="old-intention">
                <Feather size={14} />
                {day.intention}
                <button className="text-link" onClick={() => open({ type: 'intention' })}>
                  编辑
                </button>
              </p>
            )}
            {previous.map((b) => (
              <div className="carry-night" key={b.id}>
                <Clock3 size={14} />
                {b.title} · 昨日 {b.start}–今日 {b.end}
              </div>
            ))}
            <DayBlocks key={date}>
              <div className="fresh-plan">
                <div className="eyebrow">
                  <Compass size={15} /> 从熟悉的活动开始
                </div>
                <h3>今天想把时间留给什么？</h3>
                <p>从「安排行程」选几件想做的事，也可以一次加入整个工作日组合。</p>
              </div>
            </DayBlocks>
            {!!day.archived.length && (
              <div className="archived">
                <button className="text-link" onClick={() => setArchive(!archive)}>
                  {archive ? '收起' : '查看'}原来的安排（{day.archived.length}）
                  <ChevronDown size={13} />
                </button>
                {archive &&
                  day.archived.map((b, i) => (
                    <p key={i}>
                      {timeRange(b)} · {b.title}
                    </p>
                  ))}
              </div>
            )}
          </section>
          <div className="moment-line">
            <Sun size={17} />
            <span>
              {moments.length
                ? '最近一次状态 · ' + timeLabel(moments[moments.length - 1].at)
                : '此刻的状态，想记再记。'}
            </span>
            <button className="text-link" onClick={() => open({ type: 'check' })}>
              记下状态 <Plus size={13} />
            </button>
          </div>
        </div>
        <aside className="today-lists" aria-label="待办清单">
          <TodoPanel key={date} scope="day" />
          <TodoPanel scope="life" />
        </aside>
      </div>
    </>
  );
}
