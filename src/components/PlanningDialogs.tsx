import { duplicateBlock, occupiedFor, timeRange } from '../data/catalog';
import {
  groupInfo,
  groupOf,
  lengthOf,
  shiftStart,
  placePicks,
  presetById,
  durationFor,
} from '../data/catalog';
import { dayMode, recordedLabel } from '../data/labels';
import { useState } from 'react';
import { Check, Plus, Archive, Bookmark, ChevronRight } from 'lucide-react';
import { useApp } from '../appContext';
import { Button, Modal, Field, Chips, ModeIcon } from './ui';
import {
  modes,
  momentsOf,
  timeLabel,
  groups,
  modeInfo,
  asDate,
  block,
  suggested,
  uid,
  splitRemaining,
  nowTime,
  offset,
  replan,
  type Mode,
  type Block,
} from '../data/model';
import { setDay, setPrefs } from '../data/store';
export function ModeField({ value, onChange }: { value: Mode; onChange: (v: Mode) => void }) {
  return (
    <div className="mode-options" role="group" aria-label="今日节奏">
      {modes.map((m) => {
        const I = ModeIcon[m];
        return (
          <button
            type="button"
            key={m}
            className={value === m ? 'selected' : ''}
            aria-pressed={value === m}
            onClick={() => onChange(m)}
          >
            <I size={17} />
            {dayMode[m]}
          </button>
        );
      })}
    </div>
  );
}
export function CheckDialog() {
  const { day, date, now, close, notify } = useApp();
  const [energy, setEnergy] = useState(''),
    [mind, setMind] = useState(''),
    [note, setNote] = useState(''),
    [sleep, setSleep] = useState(''),
    [quality, setQuality] = useState(''),
    [time, setTime] = useState(nowTime(now));
  const history = momentsOf(day);
  return (
    <Modal kicker="此刻的状态" title="现在感觉怎么样？" onClose={close}>
      <p className="dialog-intro">只记这个时刻。同一天可以记几次，也可以一次都不记。</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!time || !(energy || mind || note.trim() || sleep || quality)) return;
          setDay({
            ...day,
            moments: [
              ...(day.moments ?? []),
              { energy, mind, note, sleep, quality, at: new Date(date + 'T' + time).toISOString() },
            ],
          });
          close();
          notify('已记下这个时刻');
        }}
      >
        <Field label="记录时间">
          <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        <Chips
          label="精力"
          values={['Low', 'Steady', 'High']}
          value={energy}
          onChange={setEnergy}
        />
        <Chips
          label="心绪"
          values={['Calm', 'Clear', 'Scattered', 'Groggy', 'Overstimulated', 'Tired']}
          value={mind}
          onChange={setMind}
        />
        <Field label="一句备注（选填）">
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <details className="disclosure">
          <summary>也记下睡眠</summary>
          <div className="form-two">
            <Field label="睡了几小时">
              <input
                type="number"
                min="0"
                max="24"
                step=".25"
                value={sleep}
                onChange={(e) => setSleep(e.target.value)}
              />
            </Field>
            <Field label="睡眠感受">
              <select value={quality} onChange={(e) => setQuality(e.target.value)}>
                <option value="">选填</option>
                {['Restful', 'Mixed', 'Restless'].map((v) => (
                  <option key={v} value={v}>
                    {recordedLabel(v)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </details>
        <div className="form-actions">
          <Button
            type="submit"
            disabled={!(energy || mind || note.trim() || sleep || quality)}
            variant="primary"
          >
            记下此刻
          </Button>
        </div>
      </form>
      {!!history.length && (
        <details className="disclosure">
          <summary>当天已记的状态（{history.length}）</summary>
          {history.map((c, i) => (
            <p className="moment-record" key={i}>
              <b>{timeLabel(c.at)}</b>{' '}
              {[
                recordedLabel(c.mind),
                c.energy && '精力' + recordedLabel(c.energy),
                c.sleep && '睡眠 ' + c.sleep + ' 小时',
                recordedLabel(c.quality),
                c.note,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ))}
        </details>
      )}
    </Modal>
  );
}
export function ModeDialog() {
  const { day, close, notify } = useApp(),
    [mode, setMode] = useState(day.mode),
    [plan, setPlan] = useState(false);
  return (
    <Modal title="选一个适合今天的节奏" kicker="今日节奏" onClose={close}>
      <p className="dialog-intro">看一看此刻的精力，再决定今天怎么过。</p>
      <div className="option-list">
        {modes.map((m) => {
          const I = ModeIcon[m];
          return (
            <button
              key={m}
              className={m === mode ? 'selected' : ''}
              onClick={() => {
                setMode(m);
                setPlan(m !== day.mode);
              }}
            >
              <I />
              <span>
                <b>{dayMode[m]}</b>
                <small>{modeInfo[m]}</small>
              </span>
              {m === mode && <Check size={16} />}
            </button>
          );
        })}
      </div>
      <label className="tick-line">
        <input type="checkbox" checked={plan} onChange={(e) => setPlan(e.target.checked)} />
        换用这个节奏的建议日程，原安排会保留在历史记录中
      </label>
      <div className="form-actions">
        <Button
          variant="primary"
          onClick={() => {
            setDay({
              ...day,
              mode,
              ...(plan
                ? {
                    blocks: suggested(mode, [0, 6].includes(asDate(day.date).getDay())),
                    archived: [...day.archived, ...day.blocks],
                  }
                : {}),
            });
            close();
            notify('今日节奏已更新');
          }}
        >
          采用这个节奏
        </Button>
      </div>
    </Modal>
  );
}
export function IntentionDialog() {
  const { day, close, notify } = useApp(),
    [v, set] = useState(day.intention || '给运动、音乐和独处留一点时间。');
  return (
    <Modal title="今天，我想……" kicker="今日心愿" onClose={close}>
      <p className="dialog-intro">你希望怎样度过今天？</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setDay({ ...day, intention: v.trim() });
          close();
          notify('心愿已保存');
        }}
      >
        <Field label="我的心愿">
          <textarea
            className="serif-input"
            rows={3}
            value={v}
            onChange={(e) => set(e.target.value)}
          />
        </Field>
        <div className="form-actions">
          <Button type="submit" variant="primary">
            保存心愿
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function BlockDialog() {
  const { day, date, days, prefs, modal, close, notify } = useApp();
  const index = day.blocks.findIndex((b) => b.id === modal?.id),
    copying = !!modal?.copy && index >= 0,
    existing = index >= 0 && !copying;
  const [b, set] = useState<Block>(() =>
      copying
        ? duplicateBlock(
            day.blocks[index],
            uid(),
            occupiedFor(date, days, offset(date, -1)),
            days[offset(date, 1)]?.blocks ?? [],
          )
        : existing
          ? day.blocks[index]
          : block('', 'Open space'),
    ),
    [saveActivity, setSaveActivity] = useState(false),
    [usualMinutes, setUsualMinutes] = useState(30),
    [err, setErr] = useState('');
  const patch = (p: Partial<Block>) => set({ ...b, ...p });
  return (
    <Modal
      title={copying ? '复制时段' : existing ? '编辑时段' : '添加一个时段'}
      kicker="今日行程"
      onClose={close}
    >
      {copying && (
        <p className="dialog-intro">
          {day.blocks[index].start && !b.start
            ? '当天没有合适的空档，副本先留在「随时」。也可以在下面指定时间。'
            : '已带入原活动的内容。保存后，副本才会加入当天行程。'}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!b.title.trim()) {
            setErr('请给这个时段起个名字。');
            return;
          }
          if (b.start && b.end && (b.overnight ? b.end >= b.start : b.end <= b.start)) {
            setErr(
              b.overnight
                ? '跨夜时段须在次日更早的钟点结束。'
                : '结束时间要晚于开始时间，跨夜时请勾选次日结束。',
            );
            return;
          }
          const item = {
            ...b,
            overnight: !!(b.start && b.end && b.overnight),
            title: b.title.trim(),
            tasks: b.tasks.map((s) => s.trim()).filter(Boolean),
          };
          if (saveActivity) {
            const id = item.preset ?? uid();
            item.preset = id;
            const duration = lengthOf(item) || usualMinutes;
            const all = prefs.activities ?? [];
            const existingPreset = presetById(id);
            if (existingPreset)
              setPrefs({ ...prefs, durations: { ...prefs.durations, [id]: duration } });
            else
              setPrefs({
                ...prefs,
                activities: [
                  ...all.filter((p) => p.id !== id),
                  { id, name: item.title, group: groupOf(item), duration },
                ],
                durations: { ...prefs.durations, [id]: duration },
              });
          }
          setDay({
            ...day,
            blocks: existing
              ? day.blocks.map((v) => (v.id === item.id ? item : v))
              : [...day.blocks, item],
          });
          close();
          notify(existing ? '时段已更新' : '时段已添加');
        }}
      >
        <Field label="时段名称">
          <input
            required
            value={b.title}
            placeholder="例如：去河边散步"
            onChange={(e) => patch({ title: e.target.value })}
          />
        </Field>
        <Field label="活动类型">
          <select
            value={groupOf(b)}
            onChange={(e) => {
              const group = e.target.value as NonNullable<Block['group']>;
              patch({ group, kind: groupInfo[group].kind });
            }}
          >
            {groups.map((g) => (
              <option key={g} value={g}>
                {groupInfo[g].name}
              </option>
            ))}
          </select>
        </Field>
        <div className="form-two">
          <Field label="开始时间（选填）">
            <input
              type="time"
              value={b.start}
              onChange={(e) => set(shiftStart(b, e.target.value))}
            />
          </Field>
          <Field label="结束时间（选填）">
            <input type="time" value={b.end} onChange={(e) => patch({ end: e.target.value })} />
          </Field>
        </div>
        <label className="tick-line">
          <input
            type="checkbox"
            disabled={!b.start || !b.end}
            checked={!!b.overnight}
            onChange={(e) => patch({ overnight: e.target.checked })}
          />
          次日结束（如夜间睡眠）
        </label>
        <Field label="一句备注">
          <input
            value={b.detail}
            onChange={(e) => patch({ detail: e.target.value })}
            placeholder="这段时间想怎么过？"
          />
        </Field>
        <details className="disclosure">
          <summary>
            这个时段的小事项 <span>选填</span>
          </summary>
          <Field label="每行一件事">
            <textarea
              value={b.tasks.join('\n')}
              onChange={(e) => patch({ tasks: e.target.value.split('\n') })}
            />
          </Field>
        </details>
        <label className="tick-line">
          <input
            type="checkbox"
            checked={saveActivity}
            onChange={(e) => setSaveActivity(e.target.checked)}
          />
          {b.preset ? '记住这个活动的常用时长' : '也存为我的常用活动'}
        </label>
        {saveActivity && !lengthOf(b) && (
          <Field label="常用时长（分钟）">
            <input
              type="number"
              required
              min="1"
              max="1439"
              value={usualMinutes || ''}
              onChange={(e) => setUsualMinutes(Number(e.target.value))}
            />
          </Field>
        )}
        <p className="field-hint">保存后按开始时间排列；没有开始时间的活动留在「随时」。</p>
        {err && (
          <p role="alert" className="error-text">
            {err}
          </p>
        )}
        <div className="form-actions">
          <Button variant="primary" type="submit">
            {copying ? '保存副本' : existing ? '保存时段' : '添加时段'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function ReplanDialog() {
  const { day, close, now, date, today, notify } = useApp(),
    [at, setAt] = useState(date === today ? nowTime(now) : '15:00'),
    [mode, setMode] = useState(day.mode),
    [first, setFirst] = useState(''),
    [keep, setKeep] = useState<string[]>(splitRemaining(day.blocks, at).remaining.map((b) => b.id));
  const { remaining, past } = splitRemaining(day.blocks, at);
  return (
    <Modal title="从现在重新安排" kicker="重排日程" onClose={close}>
      <p className="dialog-intro">过去的时间不用补。看看接下来，还有什么是你想做的。</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setDay(replan(day, at, keep, first, mode));
          close();
          notify('接下来的日程已更新');
        }}
      >
        <div className="form-two">
          <Field label="从几点开始">
            <input
              type="time"
              required
              value={at}
              onChange={(e) => {
                setAt(e.target.value);
                setKeep(splitRemaining(day.blocks, e.target.value).remaining.map((b) => b.id));
              }}
            />
          </Field>
          <Field label="今日节奏">
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              {modes.map((m) => (
                <option value={m} key={m}>
                  {dayMode[m]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="info-strip">
          <Archive size={16} />
          {past.length
            ? '之前的 ' + past.length + ' 个时段会保留在当天的历史记录中。'
            : '接下来的时间，可以由你来安排。'}
        </p>
        <Field label="接下来，我想先做的一件事">
          <input
            placeholder="例如：换好衣服，走去咖啡馆"
            value={first}
            onChange={(e) => setFirst(e.target.value)}
          />
        </Field>
        <div className="field">
          <span>选择想保留的安排</span>
          {remaining.length ? (
            remaining.map((b) => (
              <label className="check-row" key={b.id}>
                <input
                  type="checkbox"
                  checked={keep.includes(b.id)}
                  onChange={(e) =>
                    setKeep(e.target.checked ? [...keep, b.id] : keep.filter((i) => i !== b.id))
                  }
                />
                <b>{b.title}</b>
                <small>{timeRange(b)}</small>
              </label>
            ))
          ) : (
            <p className="muted">没有剩余时段。留点空白也很好。</p>
          )}
        </div>
        <div className="form-actions">
          <Button type="submit" variant="primary">
            采用这个安排 <ChevronRight size={14} />
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function TemplatesDialog() {
  const { day, prefs, close, notify } = useApp(),
    [name, setName] = useState(''),
    [chosen, setChosen] = useState('');
  const presets = [
    ...modes.map((mode, i) => ({
      id: mode,
      title: ['平常的工作日', '悠闲周末', '只做最基本的事'][i],
      mode,
      blocks:
        mode === 'Recovery'
          ? suggested(mode)
          : placePicks(
              (mode === 'Normal'
                ? ['yoga', 'work', 'gym', 'voice']
                : ['yoga', 'book', 'family-call', 'dinner']
              ).map((id) => {
                const p = presetById(id);
                return { key: uid(), preset: p, duration: durationFor(p, prefs) };
              }),
              mode === 'Normal' ? '07:00' : '09:00',
              [],
              true,
            ).blocks,
    })),
    ...prefs.templates,
  ];
  const tpl = presets.find((t) => t.id === chosen);
  return (
    <Modal title="从熟悉的安排开始" kicker="日程模板" onClose={close}>
      <p className="dialog-intro">
        选一个大致的框架，再按自己的需要调整。原来的安排会留在当天的历史记录里。
      </p>
      <div className="option-list">
        {presets.map((t) => (
          <button
            className={chosen === t.id ? 'selected' : ''}
            key={t.id}
            onClick={() => setChosen(t.id)}
          >
            <Bookmark size={17} />
            <span>
              <b>{t.title}</b>
              <small>
                {t.blocks.length} 个时段 · {dayMode[t.mode]}
              </small>
            </span>
            {t.id === chosen && <Check size={16} />}
          </button>
        ))}
      </div>
      {tpl && (
        <div className="form-actions">
          <Button
            variant="primary"
            onClick={() => {
              setDay({
                ...day,
                mode: tpl.mode,
                blocks: tpl.blocks.map((b) => ({ ...b, id: uid() })),
                archived: [...day.archived, ...day.blocks],
              });
              close();
              notify('已采用模板');
            }}
          >
            采用模板
          </Button>
        </div>
      )}
      <form
        className="separate-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setPrefs({
            ...prefs,
            templates: [
              ...prefs.templates,
              { id: uid(), title: name.trim(), mode: day.mode, blocks: day.blocks },
            ],
          });
          setName('');
          notify('模板已保存');
        }}
      >
        <Field label="把当天的日程存为模板">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：咖啡馆里的下午"
          />
        </Field>
        <Button type="submit" variant="outline">
          <Plus size={14} />
          保存模板
        </Button>
      </form>
    </Modal>
  );
}
