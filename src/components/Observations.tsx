import { useState } from 'react';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, momentsOf, timeLabel } from '../data/model';
import { recordedLabel } from '../data/labels';
import { byMood, byMethod, recentDays } from '../data/observations';
import { Modal } from './ui';

export function Observations() {
  const { date, today, days, nav, selectDate, open, close } = useApp();
  const { start, end, records } = recentDays(days, date, today);
  const moods = [
    ...new Set(records.flatMap((d) => momentsOf(d).map((m) => m.mind)).filter(Boolean)),
  ];
  const [mood, setMood] = useState(moods.includes('Calm') ? 'Calm' : moods[0]);
  const methods = byMethod(records);
  const { matches, repeated } = byMood(records, mood);
  return (
    <Modal title="四周记录" kicker={dateLabel(start) + ' — ' + dateLabel(end)} onClose={close}>
      {!!moods.length && (
        <>
          <div className="chips mood-filter" role="group" aria-label="按心绪查看">
            {moods.map((m) => (
              <button
                key={m}
                aria-pressed={mood === m}
                className={'chip ' + (mood === m ? 'selected' : '')}
                onClick={() => setMood(m)}
              >
                {recordedLabel(m)}
              </button>
            ))}
          </div>
          <p className="observation-text">
            有 {matches.length} 天记过「{recordedLabel(mood)}」。
            {repeated.length > 0 &&
              '这些日子里，也做过' +
                repeated.map(([name, count]) => '「' + name + '」' + count + ' 天').join('、') +
                '。'}
          </p>
          <div className="record-list trace-days">
            {matches.map((d) => (
              <button
                key={d.date}
                onClick={() => {
                  selectDate(d.date);
                  nav('Today');
                }}
              >
                <span>
                  <b>{dateLabel(d.date)}</b>
                  {d.moments.map((m, i) => (
                    <small key={i}>
                      {timeLabel(m.at)} · {m.note || recordedLabel(m.mind)}
                    </small>
                  ))}
                  {d.activities.length > 0 && <small>当天做过 · {d.activities.join('、')}</small>}
                </span>
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
        </>
      )}
      {methods.length > 0 && (
        <div className="method-history">
          <h3>用过的调整方法</h3>
          {methods.map(([id, g]) => {
            const rated = g.events.filter(({ event }) => !!event.helped);
            return (
              <details key={id}>
                <summary>
                  {g.title} · {g.events.length} 次
                </summary>
                {rated.length > 0 && (
                  <p className="field-hint">
                    {['Yes', 'A little', 'Not this time']
                      .flatMap((v) => {
                        const count = rated.filter(({ event }) => event.helped === v).length;
                        return count ? [recordedLabel(v) + ' ' + count + ' 次'] : [];
                      })
                      .join(' · ')}
                  </p>
                )}
                <div className="record-list">
                  {g.events.map(({ date: k, event: r }) => (
                    <button key={r.id} onClick={() => open({ type: 'event', id: r.id, dayKey: k })}>
                      <span>
                        <b>
                          {dateLabel(k)} · {timeLabel(r.started)}
                        </b>
                        <small>
                          {[r.helped && recordedLabel(r.helped), r.note]
                            .filter(Boolean)
                            .join(' · ') || '查看步骤'}
                        </small>
                      </span>
                      <ChevronRight size={14} />
                    </button>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}
      {!methods.length && !moods.length && (
        <p className="dialog-intro">这段时间还没有心绪或调整记录。</p>
      )}
    </Modal>
  );
}
