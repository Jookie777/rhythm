import { useState } from 'react';
import { TodoPanel } from '../components/TodoList';
import { DayBlocks } from '../components/DayBlocks';
import {
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Clock3,
  Compass,
  Feather,
  LayoutTemplate,
  Plus,
  RotateCcw,
  Sun,
  Waves,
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
import { Button, Eyebrow } from '../components/ui';
import { ActionMenu } from '../components/ActionMenu';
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
      <section className="hero">
        <div aria-hidden="true" className="hero-art" />
        <div className="hero-content">
          <div className="hero-date">
            <Sun size={14} />
            {date === today ? '今日手记' : '日间手记'}
            <span className="mini-dot" />
            {isToday ? clock(at) : dateLabel(date)}
          </div>
          <h1>
            今天，<em>按自己的节奏。</em>
          </h1>
          <p className="hero-tagline">用心过日子，不必时刻用力。</p>
          <button className="pocket-principle" onClick={() => nav('My Rhythm')}>
            <Bookmark size={13} />
            <span>{pin?.text ?? '翻开我的生活手册'}</span>
            <ChevronRight size={13} />
          </button>
          <div className="hero-actions">
            <button className="mode-pill" onClick={() => write('Daily note')}>
              <Feather size={14} />
              随手写几句
            </button>
          </div>
        </div>
        <span className="plate" aria-hidden="true">
          图 01　／　河谷
        </span>
      </section>
      <div className="daily-grid">
        <div className="day-left">
          <section className="schedule-today">
            <div className="section-heading">
              <div>
                <Eyebrow>
                  <i className="number">01</i> 时间的去向
                </Eyebrow>
                <h2>当天行程</h2>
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
          <TodoPanel />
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
        <aside className="day-aside">
          <section className="intention-card">
            <div className="aside-top">
              <Eyebrow>
                <Bookmark size={15} /> 最近想记住
              </Eyebrow>
              <span className="paper-index">{pin?.type ?? '生活手册'}</span>
            </div>
            <p className="intention-text">{pin?.text ?? '留一句下次想再遇见的话。'}</p>
            <button className="subtle-link" onClick={() => nav('My Rhythm')}>
              翻开生活手册 <ArrowUpRight size={13} />
            </button>
            <img className="sprig" src="/art/sprig.svg" alt="" />
          </section>
          <section className="reset-card">
            <Eyebrow>
              <Waves size={17} /> 稍作停顿
            </Eyebrow>
            <h3>找回自己的节奏</h3>
            <p>
              心里有点乱，或是手机放不下？
              <br />
              从一个做得到的小动作开始。
            </p>
            <Button variant="outline" onClick={() => open({ type: 'reset' })}>
              <RotateCcw size={14} />
              选一个调整方法 <ArrowRight size={14} />
            </Button>
          </section>
        </aside>
      </div>
    </>
  );
}
