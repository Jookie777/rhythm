import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  ChevronRight,
  BookOpen,
  Feather,
  Pencil,
  Search,
  LockKeyhole,
  Pin,
  Plus,
} from 'lucide-react';
import { useApp } from '../appContext';
import { refreshBackupStatus, setPrefs, useBackupStatus } from '../data/store';
import { thoughtsOf, pinnedThought, type Prefs } from '../data/model';
import { appearance } from '../data/labels';
import { Button, SideDrawer, Eyebrow } from './ui';
export function ManualDrawer({ onClose, status }: { onClose: () => void; status: ReactNode }) {
  const { prefs, open, startReset } = useApp(),
    [section, setSection] = useState<'想记住的话' | '调整方法' | '设备与备份'>('想记住的话'),
    [filter, setFilter] = useState('全部'),
    [query, setQuery] = useState('');
  const all = thoughtsOf(prefs),
    pin = pinnedThought(prefs);
  const visible = all
    .filter(
      (t) =>
        (filter === '全部' || t.type === filter) &&
        t.text.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .reverse();
  const showPin = pin && filter === '全部' && !query.trim();
  const types = ['全部', ...new Set(all.map((t) => t.type))];
  return (
    <SideDrawer
      id="life-manual"
      side="right"
      title="生活手册"
      icon={<BookOpen size={21} />}
      onClose={onClose}
      status={status}
    >
      <div className="manual-tabs" role="group" aria-label="手册章节">
        {(['想记住的话', '调整方法', '设备与备份'] as const).map((v) => (
          <button key={v} aria-pressed={section === v} onClick={() => setSection(v)}>
            {v}
          </button>
        ))}
      </div>
      <div className="manual-content" key={section}>
        {section === '想记住的话' ? (
          <>
            {pin && showPin && (
              <section className="philosophy">
                <div>
                  <Eyebrow>
                    <Pin size={14} /> 今日置顶
                  </Eyebrow>
                  <h2>{pin.text}</h2>
                  <button
                    className="text-link"
                    onClick={() => open({ type: 'thought', id: pin.id })}
                  >
                    编辑这句话 <ArrowUpRight size={14} />
                  </button>
                </div>
                <img src="/art/sprig.svg" alt="" />
              </section>
            )}
            <div className="section-heading book-section">
              <h3>我的手册</h3>
              <Button variant="outline" onClick={() => open({ type: 'thought' })}>
                <Plus size={15} />
                记下一条
              </Button>
            </div>
            {(all.length > 5 || query) && (
              <div className="search-field">
                <Search size={15} />
                <input
                  type="search"
                  value={query}
                  aria-label="搜索手册"
                  placeholder="搜索手册"
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            )}
            {(types.length > 2 || filter !== '全部') && (
              <div className="chips book-filters">
                {types.map((v) => (
                  <button
                    className={'chip ' + (v === filter ? 'selected' : '')}
                    key={v}
                    onClick={() => setFilter(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
            <div className="thought-grid">
              {visible
                .filter((t) => !showPin || t.id !== pin?.id)
                .map((t) => (
                  <button
                    className="thought-card"
                    key={t.id}
                    onClick={() => open({ type: 'thought', id: t.id })}
                  >
                    <Eyebrow>
                      {t.id === pin?.id ? <Pin size={13} /> : <Feather size={13} />} {t.type}
                    </Eyebrow>
                    <p>{t.text}</p>
                    <small>
                      {prefs.protocols.find((p) => p.id === t.protocolId)?.title ??
                        (t.id === pin?.id ? '显示在今日' : '留在手册里')}{' '}
                      <ChevronRight size={12} />
                    </small>
                  </button>
                ))}
            </div>
            {!visible.length && (
              <p className="empty">
                {all.length ? '没有匹配的记录' : '在手记里选中一句话，就能把它放在这里。'}
              </p>
            )}
          </>
        ) : section === '调整方法' ? (
          <>
            <div className="section-heading">
              <h3>遇到这种时候</h3>
              <Button variant="outline" onClick={() => open({ type: 'protocol' })}>
                <Plus size={15} />
                添加方法
              </Button>
            </div>
            <div className="method-list">
              {prefs.protocols.map((r) => (
                <div key={r.id} className="method-row">
                  <button
                    className="method-start"
                    aria-label={'开始「' + r.title + '」'}
                    onClick={() => startReset(r)}
                  >
                    <span>
                      <b>{r.title}</b>
                      <small>{r.steps[0]}</small>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                  <button
                    className="icon-button"
                    title="编辑方法"
                    aria-label={'编辑「' + r.title + '」的方法'}
                    onClick={() => open({ type: 'protocol', id: r.id })}
                  >
                    <Pencil size={15} />
                  </button>
                </div>
              ))}
            </div>
            <details className="disclosure">
              <summary>管理常用小动作</summary>
              <div className="record-list">
                {prefs.routines.map((r) => (
                  <button key={r.id} onClick={() => open({ type: 'routine', id: r.id })}>
                    {r.title}
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
              <Button variant="outline" onClick={() => open({ type: 'routine' })}>
                <Plus size={14} />
                添加一组小动作
              </Button>
            </details>
          </>
        ) : (
          <section className="device-settings">
            <div>
              <Eyebrow>
                <LockKeyhole size={14} /> 本机设置
              </Eyebrow>
              <BackupStatus />
            </div>
            <div>
              <label className="theme-select">
                外观
                <select
                  value={prefs.theme}
                  onChange={(e) => setPrefs({ ...prefs, theme: e.target.value as Prefs['theme'] })}
                >
                  {(['Light', 'Dark', 'System'] as const).map((v) => (
                    <option key={v} value={v}>
                      {appearance[v]}
                    </option>
                  ))}
                </select>
              </label>
              <Button variant="outline" onClick={() => open({ type: 'backup' })}>
                导出或恢复 <ArrowUpRight size={14} />
              </Button>
            </div>
          </section>
        )}
      </div>
    </SideDrawer>
  );
}

function BackupStatus() {
  const { phase, savedAt, folder, github } = useBackupStatus();
  useEffect(refreshBackupStatus, []);
  if (phase === 'browser')
    return (
      <>
        <h3>保存在当前浏览器</h3>
        <p>这个版本不会自动备份到电脑。换设备或清除浏览器数据前，可以导出一份。</p>
      </>
    );
  const message = {
    empty: '写下第一条记录后，会自动备份到这台电脑。',
    pending: '正在准备本机备份…',
    saved: '更改会自动备份，无需手动导出。',
    retry: '磁盘备份暂未完成。浏览器仍会保存，节律会自动重试。',
    'too-large': '记录超过自动备份的大小限制。请先手动导出一份。',
    invalid: '这次备份未通过校验，已有备份仍保留。请先手动导出一份。',
  }[phase];
  return (
    <>
      <h3>自动备份到桌面「节律数据」</h3>
      <p role="status">{message}</p>
      {savedAt && (
        <p>
          本机备份：
          <time dateTime={savedAt}>
            {new Date(savedAt).toLocaleString('zh-CN', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hourCycle: 'h23',
            })}
          </time>
        </p>
      )}
      {github && (
        <p>
          GitHub 加密备份：
          {github.savedAt ? (
            <time dateTime={github.savedAt}>
              {new Date(github.savedAt).toLocaleString('zh-CN', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23',
              })}
            </time>
          ) : (
            '尚未上传'
          )}
          {github.failed ? '（上次检查失败，将自动重试）' : ''}
        </p>
      )}
      <details className="backup-location">
        <summary>备份位置与恢复方法</summary>
        <p>在访达按 ⇧⌘G，粘贴这个路径：</p>
        <code>{savedAt && folder ? folder : '~/Desktop/节律数据/'}</code>
        {!savedAt && <p>如果换过浏览器或清除了数据，可以在这里找到原来的备份文件夹。</p>}
        <p>在「导出或恢复」选择 latest.json，或从 history 文件夹选一个旧版本。</p>
      </details>
    </>
  );
}
