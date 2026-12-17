import { recordedLabel } from '../data/labels';
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Feather,
  Leaf,
  Moon,
  RotateCcw,
  Shuffle,
  Smartphone,
  Sunrise,
  Waves,
  Wind,
} from 'lucide-react';
import { useApp } from '../appContext';
import { type ResetEvent, thoughtsOf, pinnedThought, uid } from '../data/model';
import { setDay } from '../data/store';
import { Modal, Button } from './ui';
const icons: Record<string, typeof Wind> = {
  scattered: Wind,
  'reading-drift': BookOpen,
  bed: Sunrise,
  social: Moon,
  scroll: Smartphone,
  sleep: Leaf,
  plans: Shuffle,
};
export function ResetDialog() {
  const { day, prefs, close, open, write, notify, modal, selectDate, today, nav } = useApp();
  const current = [...day.resets].reverse().find((r) => !r.ended);
  const [eventId, setId] = useState(modal?.id ?? current?.id ?? '');
  const r = day.resets.find((e) => e.id === eventId);
  const pin = pinnedThought(prefs);
  const patch = (p: Partial<ResetEvent>) => {
    if (!r) return;
    setDay({ ...day, resets: day.resets.map((v) => (v.id === r.id ? { ...v, ...p } : v)) });
  };
  if (!r)
    return (
      <Modal title="怎么了？" kicker="找回节奏" onClose={close}>
        <p className="dialog-intro">哪种情况最接近现在的你？选一个，就从那里开始。</p>
        <div className="trigger-list">
          {prefs.protocols.map((p) => {
            const I = icons[p.id] ?? Waves;
            return (
              <button
                key={p.id}
                onClick={() => {
                  const id = uid();
                  setDay({
                    ...day,
                    resets: [
                      ...day.resets,
                      {
                        id,
                        trigger: p.title,
                        protocolId: p.id,
                        reminder: (pin?.protocolId === p.id
                          ? pin
                          : [...thoughtsOf(prefs)].reverse().find((t) => t.protocolId === p.id)
                        )?.text,
                        steps: [...p.steps],
                        step: 0,
                        started: new Date().toISOString(),
                      },
                    ],
                  });
                  setId(id);
                }}
              >
                <I size={18} />
                <span>{p.title}</span>
                <ArrowRight size={14} />
              </button>
            );
          })}
        </div>
        {pin && (
          <div className="principle-slip">
            <Feather size={16} />
            <p>{pin.text}</p>
          </div>
        )}
      </Modal>
    );
  if (!r.ended)
    return (
      <Modal title="先做这一小步" kicker="找回节奏" onClose={close}>
        <div className="reset-focus">
          <div className="reset-emblem">
            <Waves size={33} />
          </div>
          <div className="eyebrow">
            第 {r.step + 1} 步，共 {r.steps.length} 步
          </div>
          <h3>{r.steps[Math.min(r.step, r.steps.length - 1)]}</h3>
          <span className="muted">{r.trigger}</span>
          {r.reminder && <p className="reset-reminder">“{r.reminder}”</p>}
          <div className="step-bars">
            {r.steps.map((_, i) => (
              <i key={i} className={i <= r.step ? 'filled' : ''} />
            ))}
          </div>
        </div>
        <div className="form-actions">
          {r.step > 0 && (
            <Button variant="plain" onClick={() => patch({ step: r.step - 1 })}>
              <ArrowLeft size={14} />
              上一步
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() =>
              patch(
                r.step + 1 >= r.steps.length
                  ? { ended: new Date().toISOString(), outcome: 'finished' }
                  : { step: r.step + 1 },
              )
            }
          >
            {r.step + 1 >= r.steps.length ? '完成这次调整' : '下一步'} <ArrowRight size={14} />
          </Button>
        </div>
        <button
          className="quiet-action"
          onClick={() => patch({ ended: new Date().toISOString(), outcome: 'paused' })}
        >
          今天先到这里
        </button>
      </Modal>
    );
  return (
    <Modal title="欢迎回来" kicker="这次调整已记下" onClose={close}>
      <p className="dialog-intro">接下来的时间，你可以重新选择怎么过。</p>
      <div className="field">
        <span>刚才的调整有帮助吗？（选填）</span>
        <div className="chips">
          {['Yes', 'A little', 'Not this time'].map((v) => (
            <button
              className={'chip ' + (r.helped === v ? 'selected' : '')}
              key={v}
              onClick={() => patch({ helped: v })}
            >
              {recordedLabel(v)}
            </button>
          ))}
        </div>
      </div>
      <div className="option-list">
        <button
          onClick={() => {
            selectDate(today);
            nav('Today');
            open({ type: 'replan' });
          }}
        >
          <RotateCcw size={18} />
          <span>
            <b>重排今天剩下的时间</b>
            <small>从现在还能做的事开始。</small>
          </span>
          <ArrowRight size={15} />
        </button>
        <button onClick={() => write('Reset reflection', r.id)}>
          <Feather size={18} />
          <span>
            <b>写几句感受</b>
            <small>记下刚才什么对你有用。</small>
          </span>
          <ArrowRight size={15} />
        </button>
      </div>
      <div className="form-actions">
        <Button
          variant="primary"
          onClick={() => {
            close();
            notify('调整记录已保存');
          }}
        >
          <Check size={15} />
          完成
        </Button>
      </div>
    </Modal>
  );
}
