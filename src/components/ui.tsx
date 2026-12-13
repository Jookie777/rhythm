import { recordedLabel } from '../data/labels';
import { useEffect, useRef, useId, type ReactNode, type ButtonHTMLAttributes } from 'react';
import {
  Sun,
  Sprout,
  Feather,
  Laptop,
  Coffee,
  Music2,
  UsersRound,
  Moon,
  Waves,
  X,
  PanelLeftClose,
  PanelRightClose,
  Compass,
  Leaf,
  Sunrise,
  Footprints,
  type LucideIcon,
} from 'lucide-react';
import { type Kind, type Mode } from '../data/model';
export const KindIcon: Record<Kind, LucideIcon> = {
  Movement: Sprout,
  Focus: Laptop,
  Nourishment: Coffee,
  Music: Music2,
  Connection: UsersRound,
  Rest: Moon,
  'Open space': Feather,
};
export const ModeIcon: Record<Mode, LucideIcon> = { Normal: Sun, Slow: Leaf, Recovery: Waves };
export const routineIcons = [Sunrise, Footprints, Moon, Leaf, Compass];
export function Mark() {
  return (
    <svg
      className="logo-mark"
      width="37"
      height="37"
      viewBox="0 0 44 44"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 24q9-7 19-1t19-1M3 30q9-7 19-1t19-1M7 36q7-5 15-1t15 0M12 19a10 10 0 0 1 20 0M22 2v4M8 8l3 3m25-3-3 3" />
    </svg>
  );
}
export function Button({
  children,
  variant = 'soft',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'soft' | 'primary' | 'plain' | 'outline';
}) {
  return (
    <button type="button" {...props} className={'btn btn-' + variant + ' ' + className}>
      {children}
    </button>
  );
}
export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={'eyebrow ' + className}>{children}</div>;
}
export function DialogFrame({
  id,
  labelledBy,
  className,
  onClose,
  children,
}: {
  id?: string;
  labelledBy: string;
  className: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const previous = document.activeElement as HTMLElement;
    el.showModal();
    return () => {
      el.close();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      id={id}
      aria-labelledby={labelledBy}
      className={className}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      {children}
    </dialog>
  );
}
export function SideDrawer({
  id,
  side,
  title,
  icon,
  onClose,
  children,
  status,
}: {
  id: string;
  side: 'left' | 'right';
  title: string;
  icon: ReactNode;
  onClose: () => void;
  children: ReactNode;
  status: ReactNode;
}) {
  const CloseIcon = side === 'left' ? PanelLeftClose : PanelRightClose;
  return (
    <DialogFrame
      id={id}
      labelledBy={id + '-title'}
      className={'side-drawer drawer-' + side}
      onClose={onClose}
    >
      <header className="drawer-head">
        <h2 id={id + '-title'}>
          {icon}
          {title}
        </h2>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label={'收起' + title}
          title={'收起' + title}
        >
          <CloseIcon size={20} />
        </button>
      </header>
      {children}
      {status}
    </DialogFrame>
  );
}
export function Modal({
  title,
  kicker,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  kicker: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const id = useId();
  return (
    <DialogFrame labelledBy={id} className={wide ? 'sheet wide' : 'sheet'} onClose={onClose}>
      <div className="sheet-head">
        <Eyebrow>
          <span className="tiny-rule" />
          {kicker}
        </Eyebrow>
        <button type="button" className="icon-button" onClick={onClose} aria-label="关闭对话框">
          <X size={19} />
        </button>
      </div>
      <h2 id={id}>{title}</h2>
      {children}
    </DialogFrame>
  );
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Chips({
  values,
  value,
  onChange,
  label,
}: {
  values: readonly string[];
  value: string;
  onChange: (s: string) => void;
  label: string;
}) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="chips" role="group" aria-label={label}>
        {values.map((v) => (
          <button
            type="button"
            className={'chip ' + (v === value ? 'selected' : '')}
            key={v}
            aria-pressed={value === v}
            onClick={() => onChange(v === value ? '' : v)}
          >
            {recordedLabel(v)}
          </button>
        ))}
      </div>
    </div>
  );
}
