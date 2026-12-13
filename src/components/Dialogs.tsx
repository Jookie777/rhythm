import { TodoDialog, BlockTodosDialog } from './TodoDialogs';
import { Composer } from './Composer';
import { ThoughtDialog, EventDialog, ImportNote } from './BookDialogs';
import { useState } from 'react';
import { ArrowRight, CalendarDays, Download, Trash2, Upload } from 'lucide-react';
import { useApp } from '../appContext';
import { type Backup, dateLabel, microSteps, uid } from '../data/model';
import { checkBackup, exportBook, restore, setPrefs } from '../data/store';
import { Button, Field, Modal } from './ui';
import {
  CheckDialog,
  ModeDialog,
  IntentionDialog,
  BlockDialog,
  ReplanDialog,
  TemplatesDialog,
} from './PlanningDialogs';
import { ResetDialog } from './ResetDialog';
export function Dialogs() {
  switch (useApp().modal?.type) {
    case 'todo':
      return <TodoDialog />;
    case 'blockTodos':
      return <BlockTodosDialog />;
    case 'compose':
      return <Composer />;
    case 'event':
      return <EventDialog />;
    case 'thought':
      return <ThoughtDialog />;
    case 'importNote':
      return <ImportNote />;
    case 'check':
      return <CheckDialog />;
    case 'mode':
      return <ModeDialog />;
    case 'intention':
      return <IntentionDialog />;
    case 'block':
      return <BlockDialog />;
    case 'replan':
      return <ReplanDialog />;
    case 'templates':
      return <TemplatesDialog />;
    case 'reset':
      return <ResetDialog />;
    case 'routine':
    case 'protocol':
      return <RoutineEditor />;
    case 'date':
      return <HistoryDialog />;
    case 'backup':
      return <BackupDialog />;
    default:
      return null;
  }
}
function RoutineEditor() {
  const { prefs, modal, close, notify } = useApp(),
    protocol = modal?.type === 'protocol';
  const items = protocol ? prefs.protocols : prefs.routines,
    r = items.find((v) => v.id === modal?.id);
  const [title, setTitle] = useState(r?.title ?? ''),
    [detail, setDetail] = useState(prefs.routines.find((v) => v.id === r?.id)?.detail ?? ''),
    [steps, setSteps] = useState(r?.steps.join('\n') ?? ''),
    [err, setErr] = useState('');
  return (
    <Modal
      title={protocol ? '编辑调整方法' : r ? '编辑日常小事' : '添加日常小事'}
      kicker={protocol ? '调整方法' : '日常习惯'}
      onClose={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const parts = steps
            .split('\n')
            .map((v) => v.trim())
            .filter(Boolean);
          if (!title.trim() || !parts.length) {
            setErr('请填写名称和至少一个步骤。');
            return;
          }
          const obj = {
            id: r?.id ?? uid(),
            title: title.trim(),
            detail: detail.trim(),
            steps: parts,
          };
          if (protocol)
            setPrefs({
              ...prefs,
              protocols: r
                ? prefs.protocols.map((x) => (x.id === r.id ? obj : x))
                : [...prefs.protocols, obj],
            });
          else
            setPrefs({
              ...prefs,
              routines: r
                ? prefs.routines.map((x) => (x.id === r.id ? obj : x))
                : [...prefs.routines, obj],
            });
          close();
          notify(protocol ? '调整方法已保存' : '日常小事已保存');
        }}
      >
        <Field label={protocol ? '遇到什么情况' : '习惯名称'}>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        {!protocol && (
          <Field label="一句提醒">
            <input value={detail} onChange={(e) => setDetail(e.target.value)} />
          </Field>
        )}
        <Field label="具体步骤（每行一步）">
          <textarea
            required
            rows={6}
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            placeholder="从一件容易做的事开始。"
          />
        </Field>
        {protocol && (
          <details className="disclosure">
            <summary>从小动作里挑一步</summary>
            <div className="micro-select">
              {microSteps(prefs).map((v) => (
                <button
                  type="button"
                  key={v}
                  onClick={() => setSteps((s) => s.trimEnd() + (s.trim() ? '\n' : '') + v)}
                >
                  ＋ {v}
                </button>
              ))}
            </div>
          </details>
        )}
        {err && <p role="alert">{err}</p>}
        <div className="form-actions">
          {r && (!protocol || prefs.protocols.length > 1) && (
            <Button
              variant="plain"
              onClick={() => {
                setPrefs(
                  protocol
                    ? { ...prefs, protocols: prefs.protocols.filter((x) => x.id !== r.id) }
                    : { ...prefs, routines: prefs.routines.filter((x) => x.id !== r.id) },
                );
                close();
                notify('已移除');
              }}
            >
              <Trash2 size={14} />
              移除
            </Button>
          )}
          <Button variant="primary" type="submit">
            {protocol ? '保存调整方法' : '保存日常小事'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
function HistoryDialog() {
  const { days, date, today, selectDate, entries, todos, close } = useApp(),
    [v, set] = useState(date);
  const keys = Array.from(
    new Set([
      ...Object.keys(days),
      ...Object.values(entries).map((e) => e.date),
      ...Object.values(todos).flatMap((t) => (t.date ? [t.date] : [])),
      today,
    ]),
  )
    .sort()
    .reverse();
  function go(k: string) {
    selectDate(k);
    close();
  }
  return (
    <Modal title="选择日期" kicker="日历" onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (v) go(v);
        }}
      >
        <Field label="选择日期">
          <input required type="date" value={v} onChange={(e) => set(e.target.value)} />
        </Field>
        <Button type="submit" variant="primary">
          查看当天 <ArrowRight size={14} />
        </Button>
      </form>
      <div className="separate-form">
        <div className="eyebrow">最近的日子</div>
        <div className="record-list">
          {keys.slice(0, 14).map((k) => (
            <button key={k} onClick={() => go(k)}>
              <CalendarDays size={15} />
              {dateLabel(k)}
              {k === today ? ' · 今天' : ''}
              <ArrowRight size={14} />
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
function BackupDialog() {
  const { close, notify } = useApp(),
    [backup, setBackup] = useState<Backup | null>(null),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false),
    [filename, setFilename] = useState('');
  return (
    <Modal title="留一份备份" kicker="我的数据" onClose={close}>
      <p className="dialog-intro">
        手记保存在当前浏览器中。备份包含所有手记、待办、日程、调整记录和个人设置。文件没有加密，请放在只有自己能访问的地方。
      </p>
      <Button variant="primary" onClick={exportBook}>
        <Download size={16} />
        导出备份
      </Button>
      <div className="separate-form">
        <Field label="从节律备份中恢复">
          <span className="file-picker">
            <span className="btn btn-outline">选择备份文件</span>
            <span>{filename || '尚未选择文件'}</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                setBackup(null);
                setErr('');
                try {
                  const f = e.target.files?.[0];
                  setFilename(f?.name ?? '');
                  if (f) setBackup(checkBackup(await f.text()));
                } catch {
                  setErr('这不是有效的节律备份文件。已有手记未更改。');
                }
              }}
            />
          </span>
        </Field>
        {backup && (
          <>
            <p className="info-strip">
              备份中有 {backup.days.length} 天的记录、{backup.entries.length} 篇手记、
              {backup.todos?.length ??
                backup.days.reduce(
                  (n, d) =>
                    n +
                    d.blocks.reduce(
                      (total, b) => total + b.tasks.filter((t) => t.trim()).length,
                      0,
                    ),
                  0,
                )}{' '}
              项待办。要用这份备份替换当前浏览器中的数据吗？
            </p>
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await restore(backup);
                  close();
                  notify('备份已恢复');
                } catch {
                  setErr('未能完成恢复，原有记录已保留。');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Upload size={15} />
              替换并恢复
            </Button>
          </>
        )}
        {err && (
          <p role="alert" className="error-text">
            {err}
          </p>
        )}
      </div>
    </Modal>
  );
}
