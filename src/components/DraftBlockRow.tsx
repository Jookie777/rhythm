import { useId } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Pencil, X } from 'lucide-react';
import { groups, type Block, type Group } from '../data/model';
import { groupInfo, lengthLabel, timeRange, toMinutes, type DraftPick } from '../data/catalog';
import { Field } from './ui';

function endOf(start: string, duration: number) {
  if (!start || !Number.isInteger(duration) || duration < 1 || duration >= 1440) return '';
  const minutes = (toMinutes(start) + duration) % 1440;
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
  );
}
type Props = {
  pick: DraftPick;
  preview?: Block;
  usualDuration: number;
  editing: boolean;
  index: number;
  count: number;
  startOverride: boolean;
  onFromNow?: () => void;
  onToggle: () => void;
  onPatch: (changes: Partial<DraftPick>) => void;
  onRemove: () => void;
  onMove?: (direction: -1 | 1) => void;
};
export function DraftBlockRow({
  pick: x,
  preview,
  usualDuration,
  editing,
  index,
  count,
  startOverride,
  onFromNow,
  onToggle,
  onPatch,
  onRemove,
  onMove,
}: Props) {
  const id = useId(),
    loose = x.timing === 'loose',
    fixed = x.timing === 'fixed';
  // Fixed times stay editable even if the proposed interval conflicts and the planner rejects it.
  const start = loose ? '' : fixed ? (x.anchor ?? '') : (preview?.start ?? '');
  const end = x.partial === 'start' ? '' : endOf(start, x.duration);
  const validDuration =
    Number.isInteger(x.duration) && x.duration > 0 && x.duration < 1440
      ? x.duration
      : usualDuration;
  const overnight = !!end && toMinutes(start) + x.duration >= 1440;
  const range = x.partial
    ? timeRange({ start, end: x.partial === 'end' ? (x.original?.end ?? '') : '' })
    : loose
      ? '随时'
      : start && end
        ? timeRange({ start, end, overnight })
        : '待调整';
  function setStart(time: string) {
    onPatch({ timing: 'fixed', anchor: time });
  }
  function setEnd(time: string) {
    onPatch({
      timing: 'fixed',
      anchor: start,
      duration: time && start ? (toMinutes(time) - toMinutes(start) + 1440) % 1440 : 0,
    });
  }
  function unscheduled() {
    onPatch({ timing: 'loose', anchor: undefined, duration: validDuration });
  }
  return (
    <li>
      <div className="draft-row-head">
        <button
          type="button"
          className="draft-summary"
          aria-label={'调整「' + x.preset.name + '」'}
          aria-describedby={id + '-range'}
          aria-expanded={editing}
          aria-controls={editing ? id : undefined}
          onClick={onToggle}
        >
          <span className="draft-name">
            <b>{x.preset.name}</b>
          </span>
          <span id={id + '-range'} className="draft-range">
            <span>{range}</span>
            {!loose && (
              <small>
                {fixed ? '指定' : '自动'}
                {end ? ' · ' + lengthLabel(x.duration) : ''}
              </small>
            )}
          </span>
          {editing ? (
            <ChevronDown size={14} aria-hidden="true" />
          ) : (
            <Pencil size={13} aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className="icon-button draft-remove"
          aria-label={'移除「' + x.preset.name + '」'}
          onClick={onRemove}
        >
          <X size={15} />
        </button>
      </div>
      {editing && (
        <div id={id} className="draft-edit">
          {!loose && (
            <div className="draft-clocks">
              <Field label="开始时间">
                <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
              </Field>
              <Field label={overnight ? '结束时间（次日）' : '结束时间'}>
                <input
                  type="time"
                  value={end}
                  disabled={!start}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </Field>
              <Field label="时长（分钟）">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1439}
                  aria-label={x.preset.name + '时长'}
                  value={x.partial ? '' : x.duration || ''}
                  onChange={(e) => onPatch({ duration: Number(e.target.value) })}
                />
              </Field>
            </div>
          )}
          <div className="draft-time-actions">
            {(fixed || loose || startOverride) && (
              <button
                type="button"
                className="text-link"
                onClick={() =>
                  onPatch({
                    timing: 'auto',
                    anchor: undefined,
                    duration: validDuration,
                  })
                }
              >
                {loose ? '自动排时间' : '恢复自动'}
              </button>
            )}
            {!loose && onFromNow && (
              <button type="button" className="text-link" onClick={onFromNow}>
                从现在排
              </button>
            )}
            {!loose && (
              <button type="button" className="text-link" onClick={unscheduled}>
                暂不定时间
              </button>
            )}
            {onMove && count > 1 && (
              <span className="draft-order">
                <button
                  type="button"
                  className="icon-button"
                  disabled={index === 0}
                  aria-label={'上移' + x.preset.name}
                  onClick={() => onMove(-1)}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  disabled={index === count - 1}
                  aria-label={'下移' + x.preset.name}
                  onClick={() => onMove(1)}
                >
                  <ArrowDown size={14} />
                </button>
              </span>
            )}
          </div>
          {x.custom && (
            <Field label="活动分类">
              <select
                value={x.preset.group}
                onChange={(e) =>
                  onPatch({ preset: { ...x.preset, group: e.target.value as Group } })
                }
              >
                {groups.map((g) => (
                  <option key={g} value={g}>
                    {groupInfo[g].name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {(x.custom || x.duration !== usualDuration || x.remember) && (
            <label className="tick-line">
              <input
                type="checkbox"
                checked={!!x.remember}
                onChange={(e) => onPatch({ remember: e.target.checked })}
              />
              {x.custom ? '把这个活动存入常用' : '下次也用这个时长'}
            </label>
          )}
        </div>
      )}
    </li>
  );
}
