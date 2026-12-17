import { useId, useLayoutEffect, useRef, useState } from 'react';
import { CircleDot, CircleMinus, Frown, Meh, Smile, SmilePlus } from 'lucide-react';
import {
  blockFeeling,
  satisfactionLevels,
  withBlockFeeling,
  type Block,
  type BlockFeeling,
} from '../data/model';
import { updateDay } from '../data/store';

const faces = {
  satisfied: { label: '满意', Icon: Smile },
  neutral: { label: '一般', Icon: Meh },
  dissatisfied: { label: '不满意', Icon: Frown },
  skipped: { label: '没做', Icon: CircleMinus },
  done: { label: '已做，未评价', Icon: CircleDot },
  unrated: { label: '未记录', Icon: SmilePlus },
};
type Mark = keyof typeof faces;
export const feelingLabel = (mark: ReturnType<typeof blockFeeling>) =>
  faces[mark ?? 'unrated'].label;
function Face({ mark, size = 20 }: { mark: Mark; size?: number }) {
  const { Icon } = faces[mark];
  return (
    <span className={'feeling-face feel-' + mark} aria-hidden="true">
      <Icon size={size} strokeWidth={1.8} />
    </span>
  );
}
export function WeekFeeling({ mark }: { mark: NonNullable<ReturnType<typeof blockFeeling>> }) {
  return (
    <span className="week-feeling">
      <Face mark={mark} size={13} />
      {feelingLabel(mark)}
    </span>
  );
}

export function BlockFeelingPicker({
  block,
  date,
  archived = false,
}: {
  block: Block;
  date: string;
  archived?: boolean;
}) {
  const mark = blockFeeling(block),
    label = feelingLabel(mark);
  const [open, setOpen] = useState(false),
    [placement, setPlacement] = useState({ above: false, left: 0 });
  const host = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null),
    id = useId();
  function dismiss() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function choose(feeling: BlockFeeling | null) {
    const list = archived ? 'archived' : 'blocks';
    updateDay(date, (day) => ({
      ...day,
      [list]: day[list].map((b) => (b.id === block.id ? withBlockFeeling(b, feeling) : b)),
    }));
    dismiss();
  }
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = host.current!.getBoundingClientRect(),
        p = panel.current!.getBoundingClientRect();
      setPlacement({
        above:
          r.bottom + p.height + 8 > window.innerHeight && r.top > window.innerHeight - r.bottom,
        left: Math.max(8, Math.min(r.left, window.innerWidth - p.width - 8)) - r.left,
      });
    };
    place();
    (
      panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ?? panel.current
    )?.focus({ preventScroll: true });
    const outside = (e: Event) => {
      if (!host.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  return (
    <div
      ref={host}
      className={'feeling-picker' + (open ? ' menu-open' : '')}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          dismiss();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="feeling-trigger"
        title={mark ? label + ' · 修改感受' : '记录时段感受'}
        aria-label={'「' + block.title + '」的感受：' + label}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <Face mark={mark ?? 'unrated'} />
      </button>
      {open && (
        <div
          ref={panel}
          id={id}
          role="dialog"
          aria-label={'记录「' + block.title + '」的感受'}
          tabIndex={-1}
          className={'feeling-panel' + (placement.above ? ' above' : '')}
          style={{ left: placement.left }}
        >
          <div className="feeling-question">对这段时间满意吗？</div>
          <div className="feeling-choices">
            {satisfactionLevels.map((level) => (
              <button
                type="button"
                key={level}
                aria-pressed={mark === level}
                onClick={() => choose(level)}
              >
                <Face mark={level} size={24} />
                {faces[level].label}
              </button>
            ))}
          </div>
          <div className="feeling-actions">
            <button
              type="button"
              aria-pressed={mark === 'skipped'}
              onClick={() => choose('skipped')}
            >
              <CircleMinus size={14} aria-hidden="true" />
              没做
            </button>
            {mark && (
              <button type="button" onClick={() => choose(null)}>
                清除记录
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
