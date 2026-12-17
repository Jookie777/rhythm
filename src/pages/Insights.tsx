import { useState } from 'react';
import { ArrowUpRight, BookOpen, Check, ChevronRight, Feather, RotateCcw } from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, formatDate, offset, weekStart, timeLabel } from '../data/model';
import { timeRange, groupInfo, groupOf } from '../data/catalog';
import { recordedLabel } from '../data/labels';
import { setPrefs } from '../data/store';
import { Button, Eyebrow } from '../components/ui';
export function Insights() {
  const { days, date, today, entries, prefs, selectDate, selectEntry, nav, open, pending, error } =
    useApp();
  const start = weekStart(date),
    keys = Array.from({ length: 7 }, (_, i) => offset(start, i));
  const [editing, setEditing] = useState(''),
    [prompt, setPrompt] = useState('');
  const events = keys
    .flatMap((k) => (days[k]?.resets ?? []).map((r) => ({ k, r })))
    .sort((a, b) => b.r.started.localeCompare(a.r.started));
  const notes = Object.values(entries)
    .filter((e) => keys.includes(e.date) && (e.title || e.body))
    .sort((a, b) => b.at.localeCompare(a.at));
  function visit(k: string) {
    selectDate(k);
    nav('Today');
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <Eyebrow>
            <span className="tiny-rule" /> 每周手记
          </Eyebrow>
          <h1>回望</h1>
          <p>翻一翻这周的安排，看看在哪些时刻找回了节奏。</p>
        </div>
      </div>
      <section className="week-planner">
        <div className="section-heading">
          <div>
            <Eyebrow>
              <i className="number">01</i> 一周行程
            </Eyebrow>
            <h2>这一周，都安排了什么</h2>
          </div>
        </div>
        <p className="section-sub">勾号表示你已标记完成的时段。</p>
        <div className="week-board">
          {keys.map((k) => {
            const blocks = days[k]?.blocks ?? [];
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
                      const g = groupOf(b);
                      return (
                        <button
                          key={b.id}
                          className={'week-block tone-' + g}
                          title={groupInfo[g].name}
                          aria-label={
                            timeRange(b) + ' ' + b.title + (b.completedAt ? '，已完成' : '')
                          }
                          onClick={() => {
                            selectDate(k);
                            nav('Today');
                            open({ type: 'block', id: b.id });
                          }}
                        >
                          <small>{timeRange(b)}</small>
                          <b>
                            {b.completedAt && (
                              <Check className="week-done" size={13} aria-hidden="true" />
                            )}
                            {b.title}
                          </b>
                        </button>
                      );
                    })
                  ) : (
                    <span className="week-unplanned">留白</span>
                  )}
                  {!!days[k]?.archived.length && (
                    <button className="week-previous" onClick={() => visit(k)}>
                      另有 {days[k].archived.length} 项早先安排
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <div className="review-grid">
        <section>
          <Eyebrow>
            <i className="number">02</i> 找回节奏
          </Eyebrow>
          <h2>调整记录</h2>
          {events.length ? (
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
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          ) : (
            <p className="reading-empty">
              这一周还没有调整记录。用过的方法和当时的感受会留在这里。
            </p>
          )}
        </section>
        <section>
          <Eyebrow>
            <i className="number">03</i> 写给自己
          </Eyebrow>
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
              {prefs.reviews[start] ? (
                <p>{prefs.reviews[start]}</p>
              ) : (
                <p>留一页给这一周，想写的时候再写。</p>
              )}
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
      {notes.length > 0 && (
        <details className="week-journals">
          <summary>这周的手记 · {notes.length} 篇</summary>
          <div className="record-list">
            {notes.map((e) => (
              <button
                key={e.id}
                onClick={() => {
                  selectDate(e.date);
                  selectEntry(e.id);
                  nav('Journal');
                }}
              >
                <BookOpen size={15} />
                <span>
                  <small>{dateLabel(e.date)}</small>
                  <b>{e.title || e.body.slice(0, 55)}</b>
                </span>
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
