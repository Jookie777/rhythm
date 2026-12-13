import { useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  ChevronRight,
  BookOpen,
  PanelRightClose,
  Feather,
  Leaf,
  LockKeyhole,
  Pin,
  Plus,
} from 'lucide-react';
import { useApp } from '../appContext';
import { setPrefs } from '../data/store';
import { thoughtsOf, pinnedThought, microSteps, type Prefs } from '../data/model';
import { appearance } from '../data/labels';
import { Button, DialogFrame, Eyebrow } from './ui';
export function ManualDrawer({ onClose, status }: { onClose: () => void; status: ReactNode }) {
  const { prefs, open } = useApp(),
    [section, setSection] = useState<'想记住的话' | '调整方法' | '设备与备份'>('想记住的话'),
    [filter, setFilter] = useState('全部');
  const all = thoughtsOf(prefs),
    pin = pinnedThought(prefs);
  return (
    <DialogFrame
      id="life-manual"
      labelledBy="manual-title"
      className="manual-drawer"
      onClose={onClose}
    >
      <header className="manual-head">
        <h2 id="manual-title">
          <BookOpen size={21} />
          生活手册
        </h2>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="收起生活手册"
          title="收起生活手册"
        >
          <PanelRightClose size={20} />
        </button>
      </header>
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
            <section className="philosophy">
              <div>
                <Eyebrow>
                  <Pin size={14} /> 今日置顶
                </Eyebrow>
                <h2>{pin?.text ?? '留一句自己想记住的话。'}</h2>
                <button
                  className="text-link"
                  onClick={() => open({ type: 'thought', id: pin?.id })}
                >
                  编辑这句话 <ArrowUpRight size={14} />
                </button>
              </div>
              <img src="/art/sprig.svg" alt="" />
            </section>
            <div className="section-heading book-section">
              <h3>我的收藏</h3>
              <Button variant="outline" onClick={() => open({ type: 'thought' })}>
                <Plus size={15} />
                记下一条
              </Button>
            </div>
            <div className="chips book-filters">
              {['全部', '原则', '优先事项', '新领悟'].map((v) => (
                <button
                  className={'chip ' + (v === filter ? 'selected' : '')}
                  key={v}
                  onClick={() => setFilter(v)}
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="thought-grid">
              {all
                .filter((t) => filter === '全部' || t.type === filter)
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
            {!all.some((t) => filter === '全部' || t.type === filter) && (
              <p className="empty">这一页还空着。有想留下的话，再来写。</p>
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
            <div className="protocol-grid">
              {prefs.protocols.map((r) => (
                <button
                  className="protocol-card"
                  key={r.id}
                  onClick={() => open({ type: 'protocol', id: r.id })}
                >
                  <small>{r.steps.length} 步</small>
                  <h3>{r.title}</h3>
                  <p>{r.steps[0]}</p>
                  <span>
                    编辑方法 <ChevronRight size={13} />
                  </span>
                </button>
              ))}
            </div>
            <div className="book-section">
              <Eyebrow>
                <Leaf size={15} /> 可复用的小动作
              </Eyebrow>
              <h2>从一件小事开始</h2>
              <p className="section-sub">编辑调整方法时，可以直接挑这些动作加入步骤。</p>
              <div className="micro-shelf">
                {microSteps(prefs)
                  .slice(0, 6)
                  .map((s) => (
                    <span key={s}>{s}</span>
                  ))}
              </div>
              <div className="record-list">
                {prefs.routines.map((r) => (
                  <button key={r.id} onClick={() => open({ type: 'routine', id: r.id })}>
                    <Leaf size={14} />
                    {r.title}
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
              <Button variant="outline" onClick={() => open({ type: 'routine' })}>
                <Plus size={14} />
                添加一组小动作
              </Button>
            </div>
          </>
        ) : (
          <section className="device-settings">
            <div>
              <Eyebrow>
                <LockKeyhole size={14} /> 本机设置
              </Eyebrow>
              <h3>隐私与备份</h3>
              <p>
                手记只保存在当前设备的浏览器中。换设备前可以导出备份；恢复会替换目标设备的记录。
              </p>
              <p className="source-link">
                iPhone 可在 Safari 打开手机版，在「手记」中粘贴备忘录。两台设备不会自动同步。
              </p>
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
      {status}
    </DialogFrame>
  );
}
