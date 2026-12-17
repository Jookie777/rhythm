import { CalendarDays, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, formatDate, offset, weekStart } from '../data/model';
export function DateStrip() {
  const { date, today, page, selectDate, open } = useApp();
  const weekly = page === 'Insights',
    start = weekStart(date),
    end = offset(start, 6),
    unit = weekly ? 7 : 1;
  const concise = (k: string) =>
    formatDate(k, {
      month: 'short',
      day: 'numeric',
      ...(k.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' as const }),
    });
  return (
    <div className="date-strip">
      <div className="date-navigate">
        <button
          className="icon-button"
          aria-label={weekly ? '上一周' : '前一天'}
          onClick={() => selectDate(offset(date, -unit))}
        >
          <ChevronLeft size={16} />
        </button>
        <button className="date-open" onClick={() => open({ type: 'date' })}>
          <CalendarDays size={15} />
          <span>{weekly ? concise(start) + ' — ' + concise(end) : dateLabel(date)}</span>
          <ChevronDown size={12} />
        </button>
        <button
          className="icon-button"
          aria-label={weekly ? '下一周' : '后一天'}
          onClick={() => selectDate(offset(date, unit))}
        >
          <ChevronRight size={16} />
        </button>
      </div>
      {date !== today && (
        <button className="date-today" onClick={() => selectDate(today)}>
          回到今天
        </button>
      )}
    </div>
  );
}
