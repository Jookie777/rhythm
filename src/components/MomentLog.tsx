import { useEffect, useRef } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useApp } from '../appContext';
import { timeLabel } from '../data/model';
import { recordedLabel } from '../data/labels';
import { Button } from './ui';

export function MomentLog() {
  const { day, open } = useApp();
  const moments = [
    ...(day.check ? [{ id: 'check', moment: day.check }] : []),
    ...(day.moments ?? []).map((moment, i) => ({ id: String(i), moment })),
  ]
    .reverse()
    .sort((a, b) => Date.parse(b.moment.at) - Date.parse(a.moment.at));
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [day.date, moments.length]);
  return (
    <section className="moment-log" aria-labelledby="today-moments">
      <div className="moment-log-head">
        <h2 id="today-moments" tabIndex={-1}>
          状态记录
        </h2>
        <Button variant="outline" onClick={() => open({ type: 'check' })}>
          <Plus size={15} />
          记下状态
        </Button>
      </div>
      {moments.length > 0 ? (
        <ol
          ref={list}
          tabIndex={0}
          className="moment-entries"
          aria-label="当天的状态记录"
          key={day.date}
        >
          {moments.map(({ moment: c, id }) => {
            const labels = [
              recordedLabel(c.mind),
              c.energy && '精力' + recordedLabel(c.energy),
              c.sleep && '睡眠 ' + c.sleep + ' 小时',
              recordedLabel(c.quality),
            ].filter(Boolean);
            return (
              <li key={id}>
                <button
                  type="button"
                  className="moment-edit"
                  aria-label={'编辑 ' + timeLabel(c.at) + ' 的状态'}
                  onClick={() => open({ type: 'check', id })}
                >
                  <time dateTime={c.at}>
                    {timeLabel(c.at)}
                    <Pencil size={11} />
                  </time>
                  <div>
                    {labels.length > 0 && <p className="moment-labels">{labels.join(' · ')}</p>}
                    {c.note && <p className="moment-note">{c.note}</p>}
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="moments-empty">这一天还没有状态记录。</p>
      )}
    </section>
  );
}
