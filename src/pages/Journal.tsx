import { recordedLabel } from '../data/labels';
import { useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  Check,
  Eye,
  Feather,
  LockKeyhole,
  Maximize2,
  Minimize2,
  PenLine,
  Plus,
  Search,
  Sparkle,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../appContext';
import { dateLabel, timeLabel, type Entry } from '../data/model';
import { deleteEntry, setEntry } from '../data/store';
import { Button, Eyebrow, Modal } from '../components/ui';
const prompts = [
  '今天什么时候，我最有做自己的感觉？',
  '什么让我有了精神？什么让我觉得累？',
  '刚才，是什么让我重新踏实下来？',
  '今天哪段休息，是我主动留给自己的？',
  '今天有什么想带进明天？',
];
export function Journal() {
  const {
      entries,
      activeEntry,
      selectEntry,
      write,
      open,
      date,
      selectDate,
      days,
      pending,
      error,
      notify,
    } = useApp(),
    [query, setQuery] = useState(''),
    [archive, setArchive] = useState(false),
    [focus, setFocus] = useState(false),
    [preview, setPreview] = useState(false),
    [prompt, setPrompt] = useState(-1),
    [remove, setRemove] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const all = Object.values(entries).sort(
    (a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at),
  );
  const visible = all.filter(
    (e) =>
      (archive || !!query.trim() || e.date === date) &&
      [e.title, e.body, e.tags, recordedLabel(e.source)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const entry =
    activeEntry && entries[activeEntry]?.date === date ? entries[activeEntry] : undefined;
  const patch = (p: Partial<Entry>) => {
    if (entry) setEntry({ ...entry, ...p, updated: new Date().toISOString() });
  };
  function start(source = 'Free writing') {
    setPreview(false);
    setPrompt(-1);
    setQuery('');
    write(source);
  }
  function choose(e: Entry) {
    selectDate(e.date);
    selectEntry(e.id);
    setPreview(false);
    setPrompt(-1);
  }
  const title = entry?.title || '无标题手记';
  const ctx = entry && days[entry.date];
  const event = entry?.resetId && ctx?.resets.find((r) => r.id === entry.resetId);
  return (
    <>
      <div className="page-heading">
        <div>
          <Eyebrow>
            <span className="tiny-rule" /> 生活手记
          </Eyebrow>
          <h1>手记</h1>
          <p>给自己留一页纸，把心里的话慢慢写下来。</p>
        </div>
        <div className="journal-actions">
          <Button variant="outline" onClick={() => open({ type: 'importNote' })}>
            从备忘录带入
          </Button>
          <Button variant="primary" onClick={() => start()}>
            <Plus size={16} />
            写一篇手记
          </Button>
        </div>
      </div>
      <div className={'journal-layout ' + (focus && entry ? 'focus-mode' : '')}>
        <aside className="journal-library">
          <div className="library-top">
            <Eyebrow>{query ? '搜索全部手记' : archive ? '全部手记' : '当天手记'}</Eyebrow>
            <button
              className="text-link"
              aria-pressed={archive}
              onClick={() => {
                setArchive(!archive);
                selectEntry(null);
              }}
            >
              {archive ? '只看当天' : '浏览全部'}
            </button>
          </div>
          <div className="search-field">
            <Search size={15} />
            <input
              aria-label="搜索手记或标签"
              placeholder="搜索手记或标签"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                selectEntry(null);
              }}
            />
          </div>
          <div className="journal-records">
            {visible.map((e) => (
              <button
                className={'entry-row ' + (e.id === activeEntry ? 'selected' : '')}
                key={e.id}
                onClick={() => choose(e)}
              >
                <small>
                  {dateLabel(e.date)} · {timeLabel(e.at)}
                </small>
                <b>{e.title || e.body.trim().split('\n')[0] || '无标题手记'}</b>
                <span>{e.body.replace(/[#*_]/g, '').slice(0, 80) || recordedLabel(e.source)}</span>
              </button>
            ))}
            {!visible.length && (
              <p className="library-empty">
                {all.length ? '没有找到符合条件的手记。' : '写下第一篇后，就能在这里找到它。'}
              </p>
            )}
          </div>
        </aside>
        {entry ? (
          <section className="editor" key={entry.id}>
            <div className="editor-bar">
              <Eyebrow>
                <Feather size={15} />
                {dateLabel(entry.date)}
              </Eyebrow>
              <div>
                <button
                  className="icon-button"
                  aria-label={preview ? '编辑原文' : '预览排版'}
                  title={preview ? '编辑' : '预览排版'}
                  onClick={() => setPreview(!preview)}
                >
                  {preview ? <PenLine size={16} /> : <Eye size={16} />}
                </button>
                <button
                  className="icon-button"
                  aria-label={focus ? '退出专注书写' : '专注书写'}
                  onClick={() => setFocus(!focus)}
                >
                  {focus ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
                <button
                  className="icon-button"
                  aria-label="删除这篇手记"
                  onClick={() => setRemove(true)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            {entry.source !== 'Free writing' && (
              <div className="entry-context">
                {recordedLabel(entry.source)}
                {event
                  ? ' · ' + event.trigger
                  : entry.source === 'Daily check-in' && ctx?.check
                    ? ' · ' +
                      [
                        recordedLabel(ctx.check.mind),
                        ctx.check.energy && '精力' + recordedLabel(ctx.check.energy),
                      ]
                        .filter(Boolean)
                        .join('、')
                    : ''}
              </div>
            )}
            {preview ? (
              <div className="markdown-body">
                <h2>{title}</h2>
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
                  {entry.body || '这一页还是空白。'}
                </Markdown>
              </div>
            ) : (
              <>
                <input
                  className="entry-title"
                  value={entry.title}
                  onChange={(e) => patch({ title: e.target.value })}
                  aria-label="手记标题"
                  placeholder="给这页起个名字……"
                />
                {prompt >= 0 && (
                  <div className="prompt-note">
                    {prompts[prompt % prompts.length]}
                    <button
                      className="icon-button"
                      aria-label="收起提示"
                      onClick={() => setPrompt(-1)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
                <textarea
                  ref={bodyRef}
                  className="entry-body"
                  aria-label="手记正文"
                  placeholder={
                    entry.source === 'Evening reflection'
                      ? '今天有什么事，到现在还留在心里？'
                      : '从最想说的那一句写起。'
                  }
                  value={entry.body}
                  onChange={(e) => patch({ body: e.target.value })}
                />
              </>
            )}
            <div className="editor-bottom">
              <button
                className="text-link clip-thought"
                onClick={() => {
                  const el = bodyRef.current;
                  const selected = el ? entry.body.slice(el.selectionStart, el.selectionEnd) : '';
                  open({ type: 'thought', entryId: entry.id, text: selected });
                }}
              >
                <Feather size={13} />
                把一句话收入手册
              </button>
              <label className="tag-field">
                <span>标签</span>
                <input
                  aria-label="手记标签"
                  placeholder="音乐、户外……"
                  value={entry.tags}
                  onChange={(e) => patch({ tags: e.target.value })}
                />
              </label>
              <div className="editor-meta">
                <button
                  className="text-link"
                  onClick={() => {
                    setPreview(false);
                    setPrompt(prompt + 1);
                  }}
                >
                  <Sparkle size={14} />
                  给我一个写作提示
                </button>
                <span>
                  {error ? (
                    '暂时无法保存'
                  ) : pending ? (
                    '正在保存…'
                  ) : (
                    <>
                      <Check size={13} />
                      已保存到本机
                    </>
                  )}
                </span>
              </div>
            </div>
          </section>
        ) : (
          <section className="writing-empty">
            <div className="writing-symbol">
              <Feather size={34} />
            </div>
            <Eyebrow>书写角落</Eyebrow>
            <h2>{visible.length ? '翻开一篇手记' : '从一张白纸开始'}</h2>
            <p>
              {visible.length
                ? '选一篇旧手记重读，也可以另起一页。'
                : '一闪而过的念头、一段长长的思考，或是一件舍不得忘记的小事。'}
            </p>
            <Button variant="primary" onClick={() => start()}>
              <PenLine size={15} />
              开始写
            </Button>
            <small>
              <LockKeyhole size={12} /> 仅保存在此浏览器中
            </small>
          </section>
        )}
      </div>
      {remove && entry && (
        <Modal title="删除这篇手记？" kicker="手记" onClose={() => setRemove(false)}>
          <p className="dialog-intro">“{title}”将从此浏览器中删除，且无法撤销。</p>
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
    </>
  );
}
