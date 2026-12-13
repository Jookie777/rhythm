import { useEffect, useRef, type ReactNode } from 'react';
import { Activity, Plus } from 'lucide-react';
import { useApp } from '../appContext';
import { momentsOf, timeLabel } from '../data/model';
import { recordedLabel } from '../data/labels';
import { Button, SideDrawer } from './ui';
import { DateStrip } from './DateStrip';

export function MomentsDrawer({ onClose, status }: { onClose: () => void; status: ReactNode }) {
  const { day, open } = useApp();
  const moments = momentsOf(day).reverse();
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [day.date, moments.length]);
  return (
    <SideDrawer
      id="moment-log"
      side="left"
      title="状态记录"
      icon={<Activity size={21} />}
      onClose={onClose}
      status={status}
    >
      <div className="moments-content">
        <DateStrip />
        <Button variant="primary" onClick={() => open({ type: 'check' })}>
          <Plus size={17} />
          记下状态
        </Button>
        {moments.length > 0 ? (
          <ol
            ref={list}
            tabIndex={0}
            className="moment-entries"
            aria-label="当天的状态记录"
            key={day.date}
          >
            {moments.map((c, i) => {
              const labels = [
                recordedLabel(c.mind),
                c.energy && '精力' + recordedLabel(c.energy),
                c.sleep && '睡眠 ' + c.sleep + ' 小时',
                recordedLabel(c.quality),
              ].filter(Boolean);
              return (
                <li key={c.at + ':' + (moments.length - 1 - i)}>
                  <time dateTime={c.at}>{timeLabel(c.at)}</time>
                  <div>
                    {labels.length > 0 && <p className="moment-labels">{labels.join(' · ')}</p>}
                    {c.note && <p className="moment-note">{c.note}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="moments-empty">这一天还没有状态记录。</p>
        )}
      </div>
    </SideDrawer>
  );
}
