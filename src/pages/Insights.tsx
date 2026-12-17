import { useState } from 'react';
import { BookOpen, ChevronRight, Feather, RotateCcw, History, Activity } from 'lucide-react';
import { useApp } from '../appContext';
import {
  blockFeeling,
  dateLabel,
  formatDate,
  offset,
  weekStart,
  timeLabel,
  groups,
  momentsOf,
  type Group,
} from '../data/model';
import { feelingLabel, WeekFeeling } from '../components/BlockFeelingPicker';
import { timeRange, groupInfo, groupOf } from '../data/catalog';
import { recordedLabel } from '../data/labels';
import { setPrefs } from '../data/store';
import { entryName, hasText, newestFirst } from '../data/journal';
import { recentDays } from '../data/observations';
import { Button } from '../components/ui';
export function Insights() {
  const { days, date, today, entries, prefs, selectDate, selectEntry, nav, open, pending, error } =
    useApp();
  const start = weekStart(date),
    keys = Array.from({ length: 7 }, (_, i) => offset(start, i));
  const [group, setGroup] = useState<Group | ''>('');
  const available = groups.filter((g) =>
    keys.some((k) => days[k]?.blocks.some((b) => groupOf(b) === g)),
  );
  const filter = group && available.includes(group) ? group : '';
  const history =
    start <= today &&
    recentDays(days, date, today).records.some(
      (d) => d.resets.length || momentsOf(d).some((m) => m.mind),
    );
  const [editing, setEditing] = useState(''),
    [prompt, setPrompt] = useState('');
  const events = keys
    .flatMap((k) => (days[k]?.resets ?? []).map((r) => ({ k, r })))
    .sort((a, b) => b.r.started.localeCompare(a.r.started));
  const notes = Object.values(entries)
    .filter((e) => keys.includes(e.date) && hasText(e))
    .sort(newestFirst);
  function visit(k: string) {
    selectDate(k);
    nav('Today');
  }
  return (
    <>
      <header className="section-title">
        <h1>一周回望</h1>
        {history && (
          <Button variant="outline" onClick={() => open({ type: 'observations' })}>
            <History size={15} />
            四周记录
          </Button>
        )}
      </header>
      <section className="week-planner" aria-label="一周行程">
        {available.length > 1 && (
          <div className="week-filters" role="group" aria-label="按活动分类查看">
            <button aria-pressed={!filter} onClick={() => setGroup('')}>
              全部
            </button>
            {available.map((g) => (
              <button
                key={g}
                className={'tone-' + g}
                aria-pressed={g === filter}
                onClick={() => setGroup(g === filter ? '' : g)}
              >
                <i />
                {groupInfo[g].name}
              </button>
            ))}
          </div>
        )}
        <div className="week-board">
          {keys.map((k) => {
            const blocks = (days[k]?.blocks ?? []).filter((b) => !filter || groupOf(b) === filter);
            const writings = notes.filter((e) => e.date === k);
            const moments = days[k] ? momentsOf(days[k]) : [];
            const mood = [...moments].reverse().find((m) => m.mind)?.mind;
            return (
              <div key={k} className={'week-column ' + (k === today ? 'is-today' : '')}>
                <button
                  className="week-date"
                  onClick={() => visit(k)}
                  aria-label={'查看' + dateLabel(k) + '行程'}
                >
                  <span>{formatDate(k, { weekday: 'short' })}</span>
                  <b>{Number(k.slice(-2))}</b>
                </button>
                <div className="week-blocks">
                  {blocks.length ? (
                    blocks.map((b) => {
                      const g = groupOf(b),
                        mark = blockFeeling(b);
                      return (
                        <button
                          key={b.id}
                          className={'week-block tone-' + g}
                          title={groupInfo[g].name}
                          aria-label={
                            timeRange(b) + ' ' + b.title + (mark ? '，' + feelingLabel(mark) : '')
                          }
                          onClick={() => {
                            selectDate(k);
                            nav('Today');
                            open({ type: 'block', id: b.id });
                          }}
                        >
                          <small>{timeRange(b)}</small>
                          <b>{b.title}</b>
                          {mark && <WeekFeeling mark={mark} />}
                        </button>
                      );
                    })
                  ) : (
                    <span className="week-unplanned">—</span>
                  )}
                  {!filter && !!days[k]?.archived.length && (
                    <button className="week-previous" onClick={() => visit(k)}>
                      另有 {days[k].archived.length} 项早先安排
                    </button>
                  )}
                </div>
                {!filter && (mood || writings.length > 0) && (
                  <div className="week-links">
                    {mood && (
                      <button
                        onClick={() => visit(k)}
                        aria-label={'查看' + dateLabel(k) + '的状态'}
                      >
                        <Activity size={13} />
                        {recordedLabel(mood)}
                      </button>
                    )}
                    {writings.length > 0 && (
                      <button
                        title={entryName(writings[0])}
                        aria-label={'阅读' + dateLabel(k) + '的手记'}
                        onClick={() => {
                          selectDate(k);
                          selectEntry(writings[0].id);
                          nav('Journal');
                        }}
                      >
                        <BookOpen size={13} />
                        手记 {writings.length}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <div className="review-grid" key={start}>
        {events.length > 0 && (
          <section>
            <h2>调整记录</h2>
            <div className="record-list events">
              {events.map(({ k, r }) => (
                <button key={r.id} onClick={() => open({ type: 'event', id: r.id, dayKey: k })}>
                  <span className="kind-icon tone-sport">
                    <RotateCcw size={16} />
                  </span>
                  <span>
                    <small>
                      {dateLabel(k)} · {timeLabel(r.started)}
                    </small>
                    <b>{r.trigger}</b>
                    <small>
                      {r.helped ? recordedLabel(r.helped) : r.ended ? '已收尾' : '尚未收尾'}
                      {r.note ? ' · ' + r.note : ''}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          </section>
        )}
        <section>
          <h2>每周回顾</h2>
          {editing === start ? (
            <>
              <label className="field">
                <span>写下这周想留下的事</span>
                <textarea
                  className="review-input"
                  aria-label="每周回顾正文"
                  value={prefs.reviews[start] ?? ''}
                  onChange={(e) =>
                    setPrefs({ ...prefs, reviews: { ...prefs.reviews, [start]: e.target.value } })
                  }
                  rows={5}
                  placeholder="从一件还记得的小事写起……"
                />
              </label>
              <details className="disclosure">
                <summary>需要一点写作提示？</summary>
                <div className="micro-select">
                  {[
                    '哪个安排下周还想再来一次？',
                    '哪一次调整对我有用？',
                    '这周有什么值得留在手册里？',
                  ].map((s) => (
                    <button key={s} onClick={() => setPrompt(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </details>
              {prompt && <p className="prompt-note">{prompt}</p>}
              <div className="editor-meta">
                <span>{error ? '暂时无法保存' : pending ? '正在保存…' : '自动保存到本机'}</span>
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditing('');
                    setPrompt('');
                  }}
                >
                  收起回顾
                </Button>
              </div>
            </>
          ) : (
            <div className="week-reflection">
              {prefs.reviews[start] ? <p>{prefs.reviews[start]}</p> : null}
              <Button
                variant="outline"
                onClick={() => {
                  setEditing(start);
                  setPrompt('');
                }}
              >
                <Feather size={14} />
                {prefs.reviews[start] ? '继续写回顾' : '写本周回顾'}
              </Button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
