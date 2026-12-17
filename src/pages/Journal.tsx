import { useEffect, useMemo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  BookOpen,
  BookmarkPlus,
  Eye,
  Feather,
  FileInput,
  Maximize2,
  Minimize2,
  PenLine,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../appContext';
import { recordedLabel } from '../data/labels';
import { blankEntry, entryName, excerpt, hasText, newestFirst } from '../data/journal';
import { dateLabel, timeLabel, type Entry } from '../data/model';
import { deleteEntry, setEntry } from '../data/store';
import { Button, Modal } from '../components/ui';
import { SaveState } from '../components/QuickNote';

export function Journal() {
  const { entries, activeEntry, draft, selectEntry, write, open, date, selectDate } = useApp();
  const [query, setQuery] = useState('');
  const [archive, setArchive] = useState(false);
  const [focus, setFocus] = useState(false);
  const [browse, setBrowse] = useState(false);
  const blank = useMemo(() => blankEntry(date), [date]);
  const all = useMemo(() => Object.values(entries).filter(hasText).sort(newestFirst), [entries]);
  const search = query.trim().toLowerCase();
  const visible = all.filter(
    (e) =>
      (archive || search || e.date === date) &&
      (!search ||
        [e.title, e.body, e.tags, recordedLabel(e.source)]
          .join(' ')
          .toLowerCase()
          .includes(search)),
  );
  const selected =
    activeEntry && entries[activeEntry]?.date === date ? entries[activeEntry] : undefined;
  const entry =
    selected ?? (draft?.date === date ? draft : all.find((e) => e.date === date)) ?? blank;
  const start = () => {
    setQuery('');
    setBrowse(false);
    write();
  };
  useEffect(() => {
    if (!focus) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing && !document.querySelector('dialog[open]'))
        setFocus(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [focus]);
  function choose(e: Entry) {
    selectDate(e.date);
    selectEntry(e.id);
    setBrowse(false);
  }
  return (
    <>
      <header className="section-title journal-top">
        <h1>手记</h1>
        <div className="journal-actions">
          <button
            className="text-link browse-toggle"
            aria-expanded={browse}
            onClick={() => setBrowse(!browse)}
          >
            <BookOpen size={15} />
            {browse ? '收起' : '目录'}
          </button>
          <button
            className="text-link journal-import"
            aria-label="从备忘录带入"
            title="从备忘录带入"
            onClick={() => open({ type: 'importNote' })}
          >
            <FileInput size={15} />
            从备忘录带入
          </button>
          <Button variant="primary" aria-label="写一篇手记" onClick={start}>
            <Plus size={15} />
            新手记
          </Button>
        </div>
      </header>
      <div
        className={'journal-layout' + (focus ? ' focus-mode' : '') + (browse ? ' browsing' : '')}
      >
        <aside className="journal-library" aria-label="手记目录">
          <div className="library-top">
            <b>{search ? '搜索结果' : archive ? '全部手记' : '当天手记'}</b>
            <button
              className="text-link"
              aria-pressed={archive || !!search}
              onClick={() => {
                setArchive(!archive && !search);
                setQuery('');
              }}
            >
              {archive || search ? '只看当天' : '浏览全部'}
            </button>
          </div>
          <div className="search-field">
            <Search size={15} />
            <input
              aria-label="搜索手记或标签"
              placeholder="搜索所有手记和标签"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button className="icon-button" aria-label="清空搜索" onClick={() => setQuery('')}>
                <X size={14} />
              </button>
            )}
          </div>
          <div className="journal-records">
            {visible.map((e) => (
              <button
                className={'entry-row ' + (e.id === entry.id ? 'selected' : '')}
                key={e.id}
                aria-current={e.id === entry.id || undefined}
                onClick={() => choose(e)}
              >
                <small>
                  {dateLabel(e.date)} · {timeLabel(e.at)}
                </small>
                <b>{entryName(e)}</b>
                <span>{excerpt(e, search)}</span>
              </button>
            ))}
            {!visible.length && (
              <p className="library-empty">
                {search ? '没找到匹配的手记' : archive ? '还没有手记' : '这一天还没有手记'}
              </p>
            )}
          </div>
        </aside>
        <Editor key={entry.id} entry={entry} focus={focus} toggle={() => setFocus(!focus)} />
      </div>
    </>
  );
}

function Editor({ entry, focus, toggle }: { entry: Entry; focus: boolean; toggle: () => void }) {
  const { entries, selectEntry, open, days, notify, draft } = useApp();
  const [leading, setLeading] = useState<Partial<Entry>>({});
  const [preview, setPreview] = useState(false);
  const [remove, setRemove] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const saved = !!entries[entry.id];
  const fields = saved ? entry : { ...entry, ...leading };
  const event = entry.resetId && days[entry.date]?.resets.find((r) => r.id === entry.resetId);
  const patch = (changes: Partial<Entry>) => {
    const at = new Date().toISOString();
    const next = { ...fields, ...changes, at: saved ? entry.at : at, updated: at };
    if (!saved && !hasText(next)) {
      setLeading({ ...leading, ...changes });
      return;
    }
    if (!saved || !hasText(next)) selectEntry(entry.id);
    setEntry(next);
  };
  useEffect(() => {
    if (draft?.id === entry.id) bodyRef.current?.focus();
  }, [draft?.id, entry.id]);
  const check = entry.source === 'Daily check-in' && days[entry.date]?.check;
  const source = event
    ? event.trigger
    : check
      ? [
          recordedLabel(entry.source),
          recordedLabel(check.mind),
          check.energy && '精力' + recordedLabel(check.energy),
        ]
          .filter(Boolean)
          .join(' · ')
      : recordedLabel(entry.source);
  return (
    <section className="editor">
      <div className="editor-bar">
        <div className="note-origin">
          <Feather size={15} />
          {saved ? timeLabel(entry.at) : '新手记'}
          {event ? (
            <button
              className="text-link"
              onClick={() => open({ type: 'event', id: event.id, dayKey: entry.date })}
            >
              {source}
            </button>
          ) : (
            entry.source !== 'Free writing' && <span>· {source}</span>
          )}
        </div>
        <div>
          {saved && (
            <button
              className="icon-button"
              aria-label="删除这篇手记"
              title="删除手记"
              onClick={() => setRemove(true)}
            >
              <Trash2 size={15} />
            </button>
          )}
          <button
            className="icon-button"
            aria-label={preview ? '编辑原文' : '预览排版'}
            title={preview ? '编辑原文' : '预览排版'}
            onClick={() => setPreview(!preview)}
          >
            {preview ? <PenLine size={16} /> : <Eye size={16} />}
          </button>
          <button
            className="icon-button"
            aria-label={focus ? '退出专注书写' : '专注书写'}
            title={focus ? '退出专注书写' : '专注书写'}
            onClick={toggle}
          >
            {focus ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </div>
      {preview ? (
        <div className="markdown-body">
          {entry.title && <h2>{entry.title}</h2>}
          <Markdown
            components={{
              img: ({ alt }) => <em>{alt ?? '图片'}</em>,
              a: ({ children, href }) => (
                <a href={href} target="_blank" rel="noreferrer">
                  {children}
                </a>
              ),
            }}
          >
            {entry.body || '还没有正文'}
          </Markdown>
        </div>
      ) : (
        <>
          <input
            className="entry-title"
            value={fields.title}
            onChange={(e) => patch({ title: e.target.value })}
            aria-label="手记标题"
            placeholder="标题（选填）"
          />
          <textarea
            ref={bodyRef}
            className="entry-body"
            aria-label="手记正文"
            placeholder="直接写在这里…"
            value={fields.body}
            onChange={(e) => patch({ body: e.target.value })}
          />
        </>
      )}
      <div className="editor-bottom">
        <label className="tag-field">
          <span>标签</span>
          <input
            aria-label="手记标签"
            placeholder="用空格或逗号分隔"
            value={fields.tags}
            onChange={(e) => patch({ tags: e.target.value })}
          />
        </label>
        <div className="editor-meta">
          <button
            className="text-link clip-thought"
            disabled={!hasText(entry)}
            aria-label="把一句话收入手册"
            onClick={() => {
              const el = bodyRef.current;
              const selection = el ? entry.body.slice(el.selectionStart, el.selectionEnd) : '';
              open({
                type: 'thought',
                entryId: entry.id,
                text: selection.trim() || entryName(entry),
                protocolId: event ? event.protocolId : undefined,
              });
            }}
          >
            <BookmarkPlus size={15} />
            收入生活手册
          </button>
          <SaveState saved={saved && hasText(entry)} />
        </div>
      </div>
      {remove && (
        <Modal title="删除这篇手记？" kicker="手记" onClose={() => setRemove(false)}>
          <p className="dialog-intro">「{entryName(entry)}」将从此浏览器中删除，且无法撤销。</p>
          <div className="form-actions">
            <Button onClick={() => setRemove(false)}>保留手记</Button>
            <Button
              variant="primary"
              onClick={() => {
                deleteEntry(entry.id);
                selectEntry(null);
                setRemove(false);
                notify('手记已删除');
              }}
            >
              删除手记
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
