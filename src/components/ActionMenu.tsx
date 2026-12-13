import { useEffect, useId, useRef, useState } from 'react';
import { Ellipsis, type LucideIcon } from 'lucide-react';
type Action = { label: string; icon: LucideIcon; run: () => void; remove?: boolean };
export function ActionMenu({ label, items }: { label: string; items: Action[] }) {
  const [open, setOpen] = useState(false),
    [above, setAbove] = useState(false);
  const host = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    list = useRef<HTMLDivElement>(null),
    first = useRef(0),
    id = useId();
  function show(index = 0) {
    first.current = index;
    setAbove(
      window.innerHeight - (trigger.current?.getBoundingClientRect().bottom ?? 0) <
        items.length * 42 + 18,
    );
    setOpen(true);
  }
  function close(focus = false) {
    setOpen(false);
    if (focus) trigger.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!open) return;
    list.current
      ?.querySelectorAll<HTMLButtonElement>('[role=menuitem]')
      [first.current]?.focus({ preventScroll: true });
    const outside = (e: Event) => {
      if (!host.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);
  return (
    <div ref={host} className={'action-host' + (open ? ' menu-open' : '')}>
      <button
        ref={trigger}
        type="button"
        className="more-trigger"
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            show(e.key === 'ArrowUp' ? items.length - 1 : 0);
          }
        }}
      >
        <Ellipsis size={19} />
      </button>
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          className={'action-pop ' + (above ? 'above' : '')}
          onKeyDown={(e) => {
            const buttons = Array.from(
                list.current!.querySelectorAll<HTMLButtonElement>('[role=menuitem]'),
              ),
              i = buttons.indexOf(document.activeElement as HTMLButtonElement);
            let n: number;
            switch (e.key) {
              case 'Escape':
                e.preventDefault();
                e.stopPropagation();
                close(true);
                return;
              case 'Home':
                n = 0;
                break;
              case 'End':
                n = buttons.length - 1;
                break;
              case 'ArrowDown':
                n = (i + 1) % buttons.length;
                break;
              case 'ArrowUp':
                n = (i - 1 + buttons.length) % buttons.length;
                break;
              default:
                return;
            }
            e.preventDefault();
            buttons[n]?.focus();
          }}
        >
          {items.map(({ label: txt, icon: I, run, remove }) => (
            <button
              key={txt}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={remove ? 'destructive' : ''}
              onClick={() => {
                close(true);
                run();
              }}
            >
              <I size={15} />
              {txt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
