import { useState } from 'react';
import { Check, ArrowRight } from 'lucide-react';
import { useApp } from '../appContext';
import { timeRange } from '../data/catalog';
import { nowTime, uid, type Block } from '../data/model';
import { previewReplan, replanOptions } from '../data/planning';
import { setDay } from '../data/store';
import { Button, Field, Modal } from './ui';

export function ReplanDialog() {
  const { day, days, date, now, today, close, notify } = useApp();
  const [at, setAt] = useState(date === today ? nowTime(now) : '07:00');
  const [first, setFirst] = useState('');
  const [minutes, setMinutes] = useState(30);
  const [removed, setRemoved] = useState<string[]>([]);
  const [bring, setBring] = useState<string[]>([]);
  const { past, remaining } = replanOptions(day, at);
  const preview = previewReplan(day, days, at, removed, bring, first, minutes);
  const shelved = preview.day.archived.filter((b) =>
    day.blocks.some((current) => current.id === b.id),
  ).length;
  function choose(block: Block, earlier: boolean) {
    const active = earlier ? bring.includes(block.id) : !removed.includes(block.id);
    const set = earlier ? setBring : setRemoved;
    const projected = preview.day.blocks.find((b) => b.id === block.id);
    return (
      <label className="check-row" key={block.id}>
        <input
          type="checkbox"
          checked={active}
          onChange={() =>
            set((list) =>
              list.includes(block.id) ? list.filter((id) => id !== block.id) : [...list, block.id],
            )
          }
        />
        <b>{block.title}</b>
        <small>
          {timeRange(block)}
          {projected && projected.start !== block.start ? ' → ' + timeRange(projected) : ''}
        </small>
      </label>
    );
  }
  const next = preview.shifted.find((b) => !b.id);
  return (
    <Modal title="从这里重新排" kicker="当天行程" onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (preview.error) return;
          setDay({
            ...preview.day,
            blocks: preview.day.blocks.map((b) => (b.id ? b : { ...b, id: uid() })),
          });
          close();
          notify('已更新行程');
        }}
      >
        <div className="replan-time">
          <Field label="从几点开始">
            <input type="time" required value={at} onChange={(e) => setAt(e.target.value)} />
          </Field>
          {date === today && (
            <button type="button" className="text-link" onClick={() => setAt(nowTime(now))}>
              现在
            </button>
          )}
        </div>
        {!!remaining.length && (
          <div className="field">
            <span>接下来想保留的安排</span>
            {remaining.map((b) => choose(b, false))}
          </div>
        )}
        {!!past.length && (
          <details className="disclosure">
            <summary>
              从之前的 {past.length} 项里再挑几件
              {bring.some((id) => past.some((b) => b.id === id))
                ? ' · 已选 ' + past.filter((b) => bring.includes(b.id)).length
                : ''}
            </summary>
            {past.map((b) => choose(b, true))}
          </details>
        )}
        <div className="replan-new">
          <Field label="再加一件事（选填）">
            <input
              placeholder="比如出门散步"
              value={first}
              onChange={(e) => setFirst(e.target.value)}
            />
          </Field>
          {!!first.trim() && (
            <Field label="分钟">
              <input
                type="number"
                min="1"
                max="1439"
                value={minutes || ''}
                required
                onChange={(e) => setMinutes(Number(e.target.value))}
              />
            </Field>
          )}
        </div>
        {preview.error ? (
          <p role="alert" className="error-text">
            {preview.error}
          </p>
        ) : (
          next && (
            <p className="preview-time">
              <ArrowRight size={14} /> {timeRange(next)} · {next.title}
            </p>
          )
        )}
        {shelved > 0 && (
          <p className="field-hint">未选的 {shelved} 项会收进「原来的安排」，待办仍在清单里。</p>
        )}
        <div className="form-actions">
          <Button variant="plain" onClick={close}>
            取消
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={
              !!preview.error ||
              !(shelved || remaining.length || first.trim() || preview.shifted.length)
            }
          >
            <Check size={15} />
            采用这个安排
          </Button>
        </div>
      </form>
    </Modal>
  );
}
