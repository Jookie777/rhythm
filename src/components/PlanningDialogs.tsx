import {
  duplicateBlock,
  occupiedFor,
  lengthLabel,
  groupInfo,
  groupOf,
  lengthOf,
  shiftStart,
  presetById,
} from '../data/catalog';
import { recordedLabel } from '../data/labels';
import { useState } from 'react';
import { Plus, Bookmark, ChevronRight, Trash2 } from 'lucide-react';
import { useApp } from '../appContext';
import { Button, Modal, Field, Chips } from './ui';
import { groups, block, uid, nowTime, offset, withBlockFeeling, type Block } from '../data/model';
import { setDay, setPrefs } from '../data/store';
export function CheckDialog() {
  const { day, date, now, close, notify, modal, open } = useApp();
  const legacy = modal?.id === 'check';
  const index = Number(modal?.id);
  const original = legacy ? day.check : day.moments?.[index];
  const [energy, setEnergy] = useState(original?.energy ?? ''),
    [mind, setMind] = useState(original?.mind ?? ''),
    [note, setNote] = useState(original?.note ?? ''),
    [sleep, setSleep] = useState(original?.sleep ?? ''),
    [quality, setQuality] = useState(original?.quality ?? ''),
    [deleting, setDeleting] = useState(false),
    [time, setTime] = useState(nowTime(original ? new Date(original.at) : now));
  function save(remove = false) {
    const at =
      original && time === nowTime(new Date(original.at))
        ? original.at
        : new Date(date + 'T' + time).toISOString();
    const item = { energy, mind, note, sleep, quality, at };
    const moments = [...(day.moments ?? [])];
    if (legacy) setDay({ ...day, check: remove ? undefined : item });
    else {
      if (original) moments.splice(index, 1, ...(remove ? [] : [item]));
      else moments.push(item);
      setDay({ ...day, moments });
    }
  }
  return (
    <Modal kicker="此刻的状态" title={original ? '编辑状态' : '现在感觉怎么样？'} onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!time || !(energy || mind || note.trim() || sleep || quality)) return;
          save();
          close();
          notify(original ? '已更新状态' : '已记下这个时刻');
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
          values={[
            'Calm',
            'Clear',
            'Happy',
            'Excited',
            'Wired',
            'Scattered',
            'Groggy',
            'Overstimulated',
            'Tired',
          ]}
          value={mind}
          onChange={setMind}
        />
        <Field label="此刻的想法（选填）">
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <details
          className="disclosure"
          open={!!(original?.sleep || original?.quality) || undefined}
        >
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
        {original && note.trim() && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              if (!time) return;
              save();
              open({ type: 'thought', text: note.trim() });
            }}
          >
            <Bookmark size={14} />
            把这段话收入手册
          </button>
        )}
        <div className="form-actions">
          {original && (
            <Button
              variant="plain"
              disabled={!time}
              onClick={() => {
                if (!deleting) return setDeleting(true);
                save(true);
                close();
                notify('已移除这条状态');
              }}
            >
              {deleting ? '确认移除' : '移除'}
            </Button>
          )}
          <Button
            type="submit"
            disabled={!(energy || mind || note.trim() || sleep || quality)}
            variant="primary"
          >
            {original ? '保存修改' : '记下此刻'}
          </Button>
        </div>
      </form>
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
  const changeTimes = (next: Block) => {
    setErr('');
    set({ ...next, overnight: !!(next.start && next.end && next.end < next.start) });
  };
  const patch = (p: Partial<Block>) => set({ ...b, ...p });
  return (
    <Modal
      title={copying ? '复制时段' : existing ? '编辑时段' : '添加一个时段'}
      kicker="当天行程"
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
          if (b.start && b.start === b.end) {
            setErr('开始和结束时间不能相同。');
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
              onChange={(e) => changeTimes(shiftStart(b, e.target.value))}
            />
          </Field>
          <Field label={b.overnight ? '结束时间（次日）' : '结束时间（选填）'}>
            <input
              type="time"
              value={b.end}
              onChange={(e) => changeTimes({ ...b, end: e.target.value })}
            />
          </Field>
        </div>
        {(b.start || b.end) && (
          <div className="interval-tools">
            <span>
              {lengthOf(b) > 0 && (b.overnight ? '次日结束 · ' : '') + lengthLabel(lengthOf(b))}
            </span>
            <button
              type="button"
              className="text-link"
              onClick={() => changeTimes({ ...b, start: '', end: '' })}
            >
              暂不定时间
            </button>
          </div>
        )}
        <Field label="一句备注">
          <input
            value={b.detail}
            onChange={(e) => patch({ detail: e.target.value })}
            placeholder="这段时间想怎么过？"
          />
        </Field>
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
export function TemplatesDialog() {
  const { day, prefs, open, close, notify } = useApp();
  const [name, setName] = useState('');
  const [remove, setRemove] = useState('');
  return (
    <Modal title="日程模板" kicker="当天行程" onClose={close}>
      {prefs.templates.length > 0 && (
        <div className="saved-templates">
          {prefs.templates.map((t) => (
            <div key={t.id}>
              <button
                className="template-preview"
                disabled={!t.blocks.length}
                onClick={() => open({ type: 'compose', id: 'template:' + t.id })}
              >
                <Bookmark size={15} />
                <span>
                  <b>{t.title}</b>
                  <small>{t.blocks.map((b) => b.title).join(' · ') || '空模板'}</small>
                </span>
                <ChevronRight size={14} />
              </button>
              {remove === t.id ? (
                <>
                  <button className="text-link" onClick={() => setRemove('')}>
                    取消
                  </button>
                  <button
                    className="text-link"
                    onClick={() => {
                      setPrefs({
                        ...prefs,
                        templates: prefs.templates.filter((x) => x.id !== t.id),
                      });
                      setRemove('');
                    }}
                  >
                    确定移除
                  </button>
                </>
              ) : (
                <button
                  className="icon-button"
                  aria-label={'移除模板「' + t.title + '」'}
                  onClick={() => setRemove(t.id)}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {day.blocks.length > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            setPrefs({
              ...prefs,
              templates: [
                ...prefs.templates,
                {
                  id: uid(),
                  title: name.trim(),
                  mode: day.mode,
                  blocks: day.blocks.map((b) => ({ ...withBlockFeeling(b, null), tasks: [] })),
                },
              ],
            });
            close();
            notify('模板已保存');
          }}
        >
          <Field label="把这一天存为模板">
            <input
              required
              placeholder="模板名称"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <div className="form-actions">
            <Button type="submit" variant="primary" disabled={!name.trim()}>
              <Plus size={14} />
              保存模板
            </Button>
          </div>
        </form>
      )}
      {!day.blocks.length && !prefs.templates.length && (
        <p className="dialog-intro">先安排几个时段，就能保存自己的模板。</p>
      )}
    </Modal>
  );
}
