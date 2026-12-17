import { useState } from 'react';
import { ArrowRight, BookOpen, Check, Trash2 } from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, timeLabel, pinnedThought, thoughtsOf, uid, type Thought } from '../data/model';
import { recordedLabel } from '../data/labels';
import { setDay, setEntry, setPrefs } from '../data/store';
import { Button, Field, Modal } from './ui';
export function ThoughtDialog() {
  const { prefs, modal, close, notify, entries, selectEntry, selectDate, nav } = useApp();
  const all = thoughtsOf(prefs),
    old = all.find((t) => t.id === modal?.id);
  const [text, setText] = useState(old?.text ?? modal?.text ?? ''),
    [type, setType] = useState<Thought['type']>(old?.type ?? '新领悟'),
    [protocol, setProtocol] = useState(old?.protocolId ?? modal?.protocolId ?? ''),
    [pin, setPin] = useState(!!old && old.id === pinnedThought(prefs)?.id);
  const sourceId = old?.entryId ?? modal?.entryId,
    source = sourceId ? entries[sourceId] : null;
  return (
    <Modal title={old ? '再读这句话' : '留一句自己的话'} kicker="生活手册" onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          const item: Thought = {
            id: old?.id ?? uid(),
            type,
            text: text.trim(),
            protocolId: protocol || undefined,
            entryId: sourceId,
          };
          const next = old ? all.map((t) => (t.id === old.id ? item : t)) : [...all, item];
          setPrefs({
            ...prefs,
            thoughts: next,
            pin: pin ? item.id : old && old.id === pinnedThought(prefs)?.id ? '' : prefs.pin,
          });
          close();
          notify('已收入生活手册');
        }}
      >
        <Field label="写给自己的话">
          <textarea
            required
            rows={3}
            className="serif-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="用当时真正想到的那句话就好。"
          />
        </Field>
        <div className="form-two">
          <Field label="放在哪一页">
            <select value={type} onChange={(e) => setType(e.target.value as Thought['type'])}>
              {['原则', '优先事项', '新领悟'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="在哪种情境下提醒我">
            <select value={protocol} onChange={(e) => setProtocol(e.target.value)}>
              <option value="">仅留在手册里</option>
              {prefs.protocols.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <label className="tick-line">
          <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} />
          放在「今日」的提醒位置
        </label>
        {source && (
          <button
            type="button"
            className="text-link source-link"
            onClick={() => {
              selectDate(source.date);
              selectEntry(source.id);
              nav('Journal');
            }}
          >
            <BookOpen size={14} />
            重读原手记 · {source.title || dateLabel(source.date)}
          </button>
        )}
        <div className="form-actions">
          {old && (
            <Button
              variant="plain"
              onClick={() => {
                setPrefs({
                  ...prefs,
                  thoughts: all.filter((t) => t.id !== old.id),
                  pin: pinnedThought(prefs)?.id === old.id ? '' : prefs.pin,
                });
                close();
                notify('已从手册移除');
              }}
            >
              <Trash2 size={14} />
              移除
            </Button>
          )}
          <Button type="submit" variant="primary">
            <Check size={15} />
            保存
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function EventDialog() {
  const { days, date, modal, prefs, entries, selectDate, selectEntry, nav, open, close, notify } =
    useApp();
  const key = modal?.dayKey ?? date,
    d = days[key],
    r = d?.resets.find((e) => e.id === modal?.id);
  const [note, setNote] = useState(r?.note ?? ''),
    [help, setHelp] = useState(r?.helped ?? '');
  if (!r)
    return (
      <Modal title="未找到这条记录" kicker="调整记录" onClose={close}>
        <p>这条记录已不在当前设备上。</p>
      </Modal>
    );
  const linked = Object.values(entries).filter(
    (e) => e.resetId === r.id && (e.title.trim() || e.body.trim()),
  );
  const save = () =>
    setDay({
      ...d,
      resets: d.resets.map((x) => (x.id === r.id ? { ...x, note, helped: help || undefined } : x)),
    });
  const thought = thoughtsOf(prefs).find(
    (t) => t.protocolId === r.protocolId && t.text === note.trim(),
  );
  return (
    <Modal title={r.trigger} kicker="调整记录" onClose={close}>
      <p className="dialog-intro">
        {dateLabel(key)} · {timeLabel(r.started)}
        {r.ended ? ' — ' + timeLabel(r.ended) : ' 开始'} ·{' '}
        {r.ended ? (r.outcome === 'paused' ? '提前收尾' : '已收尾') : '尚未收尾'}
      </p>
      {r.reminder && <p className="principle-slip">{r.reminder}</p>}
      <ol className="event-steps">
        {r.steps.map((s, i) => (
          <li key={i} className={i <= r.step ? 'visited' : ''}>
            <b>{String(i + 1).padStart(2, '0')}</b>
            {s}
            {i === r.step && <small>最后看到这里</small>}
          </li>
        ))}
      </ol>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
          close();
          notify('调整记录已保存');
        }}
      >
        <Field label="这次有帮助吗">
          <select value={help} onChange={(e) => setHelp(e.target.value)}>
            <option value="">还没记</option>
            {['Yes', 'A little', 'Not this time'].map((x) => (
              <option key={x} value={x}>
                {recordedLabel(x)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="想补记的细节">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="刚才哪一步有用？也可以留空。"
          />
        </Field>
        {note.trim() && prefs.protocols.some((p) => p.id === r.protocolId) && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              save();
              open({
                type: 'thought',
                text: note.trim(),
                protocolId: r.protocolId,
                id: thought?.id,
              });
            }}
          >
            {thought ? '编辑手册里的提醒' : '收入手册，下次遇到时提醒我'}
          </button>
        )}
        {linked.map((e) => (
          <button
            type="button"
            key={e.id}
            className="text-link source-link"
            onClick={() => {
              save();
              selectDate(e.date);
              selectEntry(e.id);
              nav('Journal');
            }}
          >
            <BookOpen size={14} />
            {e.title || '关联手记'} <ArrowRight size={13} />
          </button>
        ))}
        <div className="form-actions">
          {!r.ended && (
            <Button
              onClick={() => {
                save();
                open({ type: 'reset', id: r.id, dayKey: key });
              }}
            >
              继续这次调整
            </Button>
          )}
          <Button type="submit" variant="primary">
            保存记录
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function ImportNote() {
  const { date, close, selectEntry, selectDate, nav, notify } = useApp();
  const [body, setBody] = useState(''),
    [title, setTitle] = useState(''),
    [key, setKey] = useState(date),
    [err, setErr] = useState('');
  return (
    <Modal title="把备忘录带过来" kicker="收进手记" onClose={close}>
      <p className="dialog-intro">
        在 iPhone 备忘录里复制想留下的一段，粘贴到这里。也可以选择一份纯文本文件。
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!body.trim() || !key) return;
          const id = uid(),
            t = new Date().toISOString();
          setEntry({
            id,
            title,
            body,
            date: key,
            source: 'Apple Notes',
            at: t,
            updated: t,
            tags: '',
          });
          selectDate(key);
          selectEntry(id);
          nav('Journal');
          notify('已收进手记');
        }}
      >
        <div className="form-two">
          <Field label="标题（选填）">
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="归在哪一天">
            <input required type="date" value={key} onChange={(e) => setKey(e.target.value)} />
          </Field>
        </div>
        <Field label="粘贴正文">
          <textarea
            required
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="长按这里粘贴…"
          />
        </Field>
        <label className="file-picker upload-note">
          <span className="text-link">读取文本文件</span>
          <input
            type="file"
            aria-label="选择纯文本手记"
            accept=".txt,.md,text/plain,text/markdown"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const content = await f.text();
                setBody((b) => (b ? b + '\n\n' + content : content));
                setTitle((t) => t || f.name.replace(/\.(md|txt)$/i, ''));
                setErr('');
              } catch {
                setErr('读取失败，可以直接粘贴正文。');
              }
            }}
          />
        </label>
        {err && <p role="alert">{err}</p>}
        <div className="form-actions">
          <Button variant="primary" type="submit" disabled={!body.trim()}>
            收进手记
          </Button>
        </div>
      </form>
    </Modal>
  );
}
