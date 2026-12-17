import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookmarkPlus,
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
import { recordedLabel } from '../data/labels';
import { type ResetEvent, thoughtsOf, blockFeeling } from '../data/model';
import { updateDay } from '../data/store';
import { Modal, Button, Field } from './ui';

const icons: Record<string, typeof Wind> = {
  scattered: Wind,
  'reading-drift': BookOpen,
  bed: Sunrise,
  social: Moon,
  scroll: Smartphone,
  sleep: Leaf,
  plans: Shuffle,
};

function ChooseReset() {
  const { days, now, prefs, close, open, startReset } = useApp();
  const recent = Object.values(days)
    .flatMap((day) => day.resets.map((r) => ({ dayKey: day.date, r })))
    .filter(({ r }) => !r.ended && now.valueOf() - Date.parse(r.started) < 86400000)
    .sort((a, b) => b.r.started.localeCompare(a.r.started))[0];
  return (
    <Modal title="怎么了？" kicker="找回节奏" onClose={close}>
      {recent && (
        <button
          className="resume-method"
          onClick={() => open({ type: 'reset', dayKey: recent.dayKey, id: recent.r.id })}
        >
          <RotateCcw size={17} />
          <span>
            继续「{recent.r.trigger}」<small>第 {recent.r.step + 1} 步</small>
          </span>
          <ArrowRight size={15} />
        </button>
      )}
      <div className="trigger-list">
        {prefs.protocols.map((p) => {
          const I = icons[p.id] ?? Waves;
          return (
            <button key={p.id} aria-label={p.title} onClick={() => startReset(p)}>
              <I size={18} />
              <span>{p.title}</span>
              <ArrowRight size={14} />
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

export function ResetDialog() {
  const { days, prefs, close, open, write, modal, selectDate, today, nav } = useApp();
  const key = modal?.dayKey ?? today;
  const r = days[key]?.resets.find((e) => e.id === modal?.id);
  const [full, setFull] = useState(false);
  const [choice, setChoice] = useState(0);
  if (!r) return <ChooseReset />;
  const patch = (change: Partial<ResetEvent>) =>
    updateDay(key, (d) => ({
      ...d,
      resets: d.resets.map((v) => (v.id === r.id ? { ...v, ...change } : v)),
    }));
  const linked = r.protocolId
    ? thoughtsOf(prefs)
        .filter((t) => t.protocolId === r.protocolId)
        .reverse()
    : [];
  const reminders = [...new Set([r.reminder, ...linked.map((t) => t.text)].filter(Boolean))];
  if (!r.ended) {
    const last = r.step + 1 >= r.steps.length;
    const Icon = (r.protocolId && icons[r.protocolId]) || Waves;
    return (
      <Modal title={r.trigger} kicker="找回节奏" onClose={close}>
        <div className="reset-focus">
          <div className="reset-emblem">
            <Icon size={28} />
          </div>
          {!full && (
            <div className="eyebrow">
              第 {r.step + 1} 步，共 {r.steps.length} 步
            </div>
          )}
          {full ? (
            <ol className="method-steps">
              {r.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          ) : (
            <h3 aria-live="polite">{r.steps[Math.min(r.step, r.steps.length - 1)]}</h3>
          )}
          {reminders.length > 0 && (
            <div className="personal-reminder">
              <p className="reset-reminder">“{reminders[choice % reminders.length]}”</p>
              {reminders.length > 1 && (
                <button className="text-link" onClick={() => setChoice(choice + 1)}>
                  换一句
                </button>
              )}
            </div>
          )}
          {r.steps.length > 1 && (
            <button className="text-link toggle-method" onClick={() => setFull(!full)}>
              {full ? '一次看一步' : '一次看完'}
            </button>
          )}
        </div>
        <div className="form-actions">
          {!full && r.step > 0 && (
            <Button variant="plain" onClick={() => patch({ step: r.step - 1 })}>
              <ArrowLeft size={14} />
              上一步
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => {
              if (full || last)
                patch({
                  step: r.steps.length - 1,
                  ended: new Date().toISOString(),
                  outcome: 'finished',
                });
              else patch({ step: r.step + 1 });
            }}
          >
            {full || last ? '完成这次调整' : '下一步'} <ArrowRight size={14} />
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
  }
  const saved = linked.find((t) => t.text === r.note?.trim());
  return (
    <Modal title="这次有帮助吗？" kicker={r.trigger} onClose={close}>
      <div className="chips reset-feedback">
        {['Yes', 'A little', 'Not this time'].map((v) => (
          <button
            type="button"
            className={'chip ' + (r.helped === v ? 'selected' : '')}
            aria-pressed={r.helped === v}
            key={v}
            onClick={() => patch({ helped: r.helped === v ? undefined : v })}
          >
            {recordedLabel(v)}
          </button>
        ))}
      </div>
      <Field label="想留给下次的经验（选填）">
        <textarea
          rows={2}
          value={r.note ?? ''}
          onChange={(e) => patch({ note: e.target.value })}
          placeholder="比如，把手机留在客厅更容易睡着。"
        />
      </Field>
      {r.note?.trim() && prefs.protocols.some((p) => p.id === r.protocolId) && (
        <button
          className="text-link remember-reset"
          onClick={() =>
            open({ type: 'thought', protocolId: r.protocolId, text: r.note, id: saved?.id })
          }
        >
          <BookmarkPlus size={15} />
          {saved ? '编辑手册里的提醒' : '收入手册，下次遇到时提醒我'}
        </button>
      )}
      <div className="reset-followups">
        <button
          className="text-link"
          onClick={() => {
            selectDate(today);
            nav('Today');
            open({
              type:
                days[today]?.blocks.length || days[today]?.archived.some((b) => !blockFeeling(b))
                  ? 'replan'
                  : 'compose',
            });
          }}
        >
          <RotateCcw size={15} />
          安排剩下的时间
        </button>
        <button className="text-link" onClick={() => write('Reset reflection', r.id, key)}>
          <Feather size={15} />
          写几句感受
        </button>
        <Button variant="primary" onClick={close}>
          <Check size={15} />
          完成
        </Button>
      </div>
    </Modal>
  );
}
