import type { ReactNode } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, offset, weekStart } from '../data/model';
export function DateStrip({ leading }: { leading?: ReactNode }) {
  const { date, today, page, selectDate, open } = useApp();
  const weekly = page === 'Insights',
    start = weekStart(date),
    end = offset(start, 6),
    unit = weekly ? 7 : 1;
  return (
    <div className="date-strip">
      <div className="date-navigate">
        {leading}
        <button
          className="icon-button"
          aria-label={weekly ? '上一周' : '前一天'}
          onClick={() => selectDate(offset(date, -unit))}
        >
          <ChevronLeft size={16} />
        </button>
        <button className="date-open" onClick={() => open({ type: 'date' })}>
          <CalendarDays size={15} />
          <span>{weekly ? dateLabel(start) + ' — ' + dateLabel(end) : dateLabel(date)}</span>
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
      <button className="date-today" onClick={() => selectDate(today)}>
        {date === today ? '今天' : '回到今天'}
      </button>
    </div>
  );
}
