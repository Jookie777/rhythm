import { useState } from 'react';
import { MomentLog } from '../components/MomentLog';
import { TodoPanel } from '../components/TodoList';
import { BlockFeelingPicker } from '../components/BlockFeelingPicker';
import { DayBlocks } from '../components/DayBlocks';
import {
  Activity,
  ArrowDownUp,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Feather,
  LayoutTemplate,
  ListChecks,
  CalendarDays,
  BookMarked,
  Plus,
  Sun,
  Moon,
} from 'lucide-react';
import { useApp } from '../appContext';
import {
  blockFeeling,
  clock,
  nowTime,
  dateLabel,
  offset,
  pinnedThought,
  asDate,
} from '../data/model';
import { timeRange } from '../data/catalog';
import { starterIdeas } from '../data/planning';
import { Button } from '../components/ui';
// Hashes select top-level pages; in-page shortcuts move focus without changing the route.
function WorkspaceShortcuts() {
  return (
    <nav className="workspace-shortcuts" aria-label="跳到今日的某一栏">
      {(
        [
          { id: 'schedule', label: '行程', Icon: CalendarDays },
          { id: 'day', label: '当天待办', Icon: ListChecks },
          { id: 'life', label: '生活待办', Icon: BookMarked },
          { id: 'moments', label: '状态', Icon: Activity },
        ] as const
      ).map(({ id, label, Icon }) => (
        <button
          type="button"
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
  const { day, date, today, now, prefs, days, open, openManual } = useApp();
  const [archive, setArchive] = useState(false);
  const pin = pinnedThought(prefs),
    at = nowTime(now),
    isToday = date === today;
  const previous = (days[offset(date, -1)]?.blocks ?? []).filter(
    (b) => b.overnight && b.end > '00:00',
  );
  const active =
    isToday &&
    day.blocks.find(
      (b) => b.start && b.end && b.start <= at && (b.overnight || b.end > at) && !blockFeeling(b),
    );
  const next = isToday && day.blocks.find((b) => b.start > at && !blockFeeling(b));
  const featured = active || next;
  const ClockIcon = at < '06:00' || at >= '19:00' ? Moon : Sun;
  const ideas = day.blocks.length ? [] : starterIdeas(date, days, prefs);
  const plan = [0, 6].includes(asDate(date).getDay()) ? 'weekend' : 'weekday';
  const shortcuts = [
    ...ideas.filter((i) => i.id.startsWith('repeat:')),
    ...ideas.filter((i) => i.id.startsWith('template:')).reverse(),
    ...ideas.filter((i) => i.id === plan),
    ...ideas.filter((i) => i.id !== plan && !i.id.includes(':')),
  ].slice(0, 3);
  return (
    <>
      <section className="hero today-banner">
        <div aria-hidden="true" className="hero-art" />
        <div className="hero-content">
          <div className="banner-meta">
            <div className="hero-date">
              <ClockIcon size={15} />
              {isToday ? clock(at) : dateLabel(date)}
            </div>
            <button
              type="button"
              className="banner-write"
              onClick={() => open({ type: 'quickNote' })}
            >
              <Feather size={13} />
              随手写几句
            </button>
          </div>
          <h1>
            {featured ? (
              <button
                className="now-block"
                onClick={() => open({ type: 'block', id: featured.id })}
              >
                <span>{(active ? '此刻 · ' : '接下来 · ') + featured.title}</span>
                <small>
                  {active
                    ? '到 ' + (active.overnight ? '次日 ' : '') + active.end
                    : featured.start + ' 开始'}{' '}
                  <ArrowUpRight size={14} />
                </small>
              </button>
            ) : isToday ? (
              '今日安排'
            ) : (
              '当日安排'
            )}
          </h1>
          {pin && (
            <button
              type="button"
              className="banner-principle"
              title={pin.text}
              aria-haspopup="dialog"
              onClick={openManual}
            >
              <Bookmark size={13} />
              <span>{pin.text}</span>
              <ChevronRight size={13} />
            </button>
          )}
        </div>
      </section>
      <WorkspaceShortcuts />
      <div className="today-workspace">
        <MomentLog />
        <section className="schedule-today" aria-labelledby="today-schedule">
          <div className="section-heading">
            <h2 tabIndex={-1} id="today-schedule">
              当天行程
            </h2>
            <div className="inline-actions">
              {(day.blocks.length > 0 || day.archived.some((b) => !blockFeeling(b))) && (
                <button
                  className="text-link replan-now"
                  aria-label="重排余下时间"
                  onClick={() => open({ type: 'replan' })}
                >
                  <ArrowDownUp size={14} />
                  重排
                </button>
              )}
              <Button variant="primary" onClick={() => open({ type: 'compose' })}>
                <Plus size={15} />
                安排行程
              </Button>
              {(day.blocks.length > 0 || prefs.templates.length > 0) && (
                <button
                  className="icon-button"
                  title="日程模板"
                  aria-label="日程模板"
                  onClick={() => open({ type: 'templates' })}
                >
                  <LayoutTemplate size={17} />
                </button>
              )}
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
              <BlockFeelingPicker block={b} date={offset(date, -1)} />
              <span>
                <span className="activity-name">{b.title}</span> · 昨日 {b.start}–今日 {b.end}
              </span>
            </div>
          ))}
          <DayBlocks key={date}>
            <div className="fresh-plan">
              <h3>{isToday ? '今天想把时间留给什么？' : '从哪份安排开始？'}</h3>
              <div className="plan-starts">
                {shortcuts.map((c) => (
                  <button key={c.id} onClick={() => open({ type: 'compose', id: c.id })}>
                    <span>{c.name}</span>
                    <small>{c.count} 个时段</small>
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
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
                  <div className="archived-block" key={i}>
                    <BlockFeelingPicker block={b} date={date} archived />
                    <span>
                      {timeRange(b)} · <span className="activity-name">{b.title}</span>
                    </span>
                  </div>
                ))}
            </div>
          )}
        </section>
        <aside className="today-lists" aria-label="待办清单">
          <TodoPanel key={date} scope="day" />
          <TodoPanel scope="life" />
        </aside>
      </div>
    </>
  );
}
