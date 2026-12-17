import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, asDate, formatDate, keyDate, offset, weekStart } from '../data/model';
import { hasText } from '../data/journal';
import { Modal } from './ui';

export function HistoryDialog() {
  const { days, entries, todos, date, today, selectDate, close, page } = useApp();
  const [month, setMonth] = useState(date.slice(0, 7) + '-01');
  const [target, setTarget] = useState(date);
  const notes = new Set(
    Object.values(entries)
      .filter(hasText)
      .map((e) => e.date),
  );
  const recorded = new Set([
    ...Object.values(days)
      .filter(
        (d) =>
          d.blocks.length ||
          d.archived.length ||
          d.resets.length ||
          d.check ||
          d.moments?.length ||
          d.intention,
      )
      .map((d) => d.date),
    ...Object.values(todos).flatMap((t) => (t.date ? [t.date] : [])),
  ]);
  function shift(n: number) {
    const d = asDate(month);
    d.setMonth(d.getMonth() + n);
    return keyDate(d);
  }
  function go(k: string) {
    selectDate(k);
    close();
  }
  const monday = weekStart(month);
  const first = monday === month ? offset(month, -7) : monday;
  const last = offset(shift(1), -1);
  const cells = Array.from({ length: 42 }, (_, i) => offset(first, i));
  return (
    <Modal title="选择日期" kicker={page === 'Insights' ? '查看所在周' : '日历'} onClose={close}>
      <div className="month-head">
        <button className="icon-button" aria-label="上个月" onClick={() => setMonth(shift(-1))}>
          <ChevronLeft size={17} />
        </button>
        <b aria-live="polite">{formatDate(month, { year: 'numeric', month: 'long' })}</b>
        <button className="icon-button" aria-label="下个月" onClick={() => setMonth(shift(1))}>
          <ChevronRight size={17} />
        </button>
      </div>
      <div className="month-days">
        {Array.from('一二三四五六日').map((s) => (
          <small key={s}>{s}</small>
        ))}
        {cells.map((k) => (
          <button
            key={k}
            aria-label={dateLabel(k)}
            aria-pressed={date === k}
            aria-current={k === today ? 'date' : undefined}
            className={k < month || k > last ? 'adjacent' : ''}
            aria-description={
              [notes.has(k) && '有手记', recorded.has(k) && '有其他记录']
                .filter(Boolean)
                .join('，') || undefined
            }
            onClick={() => go(k)}
          >
            {Number(k.slice(-2))}
            <span className="day-dots">
              {notes.has(k) && <i />}
              {recorded.has(k) && <i className="day-dot" />}
            </span>
          </button>
        ))}
      </div>
      <div className="month-foot">
        <span>
          <i />
          手记
        </span>
        <span>
          <i className="day-dot" />
          其他记录
        </span>
        <button className="text-link" onClick={() => go(today)}>
          回到今天
        </button>
      </div>
      <form
        className="jump-date"
        onSubmit={(e) => {
          e.preventDefault();
          if (target) go(target);
        }}
      >
        <input
          type="date"
          required
          aria-label="指定日期"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        />
        <button className="text-link" type="submit">
          跳到这一天
        </button>
      </form>
    </Modal>
  );
}
