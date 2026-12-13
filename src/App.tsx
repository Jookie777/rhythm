import { DateStrip } from './components/DateStrip';
import { pageName } from './data/labels';
import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Sun,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  PanelRightOpen,
  Activity,
  RotateCcw,
  LockKeyhole,
  Check,
  Download,
} from 'lucide-react';
import { Context, type Page, type ModalState } from './appContext';
import { Mark } from './components/ui';
import { useBook, exportBook, setEntry } from './data/store';
import { keyDate, newDay, uid } from './data/model';
import { Today } from './pages/Today';
import { Journal } from './pages/Journal';
import { Insights } from './pages/Insights';
import { MomentsDrawer } from './components/MomentLog';
import { ManualDrawer } from './components/ManualDrawer';
import { Dialogs } from './components/Dialogs';
const links = [
  { page: 'Today', icon: Sun, path: 'today' },
  { page: 'Journal', icon: BookOpen, path: 'journal' },
  { page: 'Insights', icon: ChartNoAxesColumnIncreasing, path: 'insights' },
] as const;
const fromHash = (): Page => links.find((l) => '#' + l.path === location.hash)?.page ?? 'Today';
export default function App() {
  const book = useBook();
  const [page, setPage] = useState<Page>(fromHash),
    [drawer, setDrawer] = useState<'moments' | 'manual' | null>(() =>
      location.hash === '#my-rhythm' ? 'manual' : null,
    ),
    [modal, setModal] = useState<ModalState>(null),
    [now, setNow] = useState(new Date()),
    [date, setDate] = useState(keyDate()),
    [activeEntry, selectEntry] = useState<string | null>(null),
    [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const today = keyDate(now),
    previousToday = useRef(today);
  useEffect(() => {
    if (date === previousToday.current && today !== previousToday.current) setDate(today);
    previousToday.current = today;
  }, [today, date]);
  const day = useMemo(() => book.days[date] ?? newDay(date), [date, book.days]);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    const hash = () => {
      setPage(fromHash());
      setDrawer(location.hash === '#my-rhythm' ? 'manual' : null);
      setModal(null);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', hash);
    return () => {
      clearInterval(t);
      window.removeEventListener('hashchange', hash);
    };
  }, []);
  useEffect(() => {
    document.title = pageName[page] + ' · 节律';
  }, [page]);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () =>
      (document.documentElement.dataset.theme =
        book.prefs.theme === 'Dark' || (book.prefs.theme === 'System' && mq.matches)
          ? 'dark'
          : 'light');
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [book.prefs.theme]);
  const nav = (p: Page) => {
    const url = links.find((l) => l.page === p)!;
    if (location.hash !== '#' + url.path) history.pushState(null, '', '#' + url.path);
    setPage(p);
    setDrawer(null);
    setModal(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const notify = (s: string) => {
    setMsg(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2600);
  };
  const write = (source = 'Free writing', resetId?: string) => {
    const id = uid(),
      at = new Date().toISOString();
    setEntry({ id, date, at, updated: at, source, title: '', body: '', tags: '', resetId });
    selectEntry(id);
    nav('Journal');
  };
  const open = (m: NonNullable<ModalState>) => {
    if (m.type === 'reset') {
      const recent = Object.values(book.days)
        .flatMap((d) =>
          d.resets
            .filter((r) => !r.ended && now.valueOf() - Date.parse(r.started) < 86400000)
            .map((r) => ({ date: d.date, at: r.started })),
        )
        .sort((a, b) => b.at.localeCompare(a.at))[0];
      setDate(m.dayKey ?? recent?.date ?? today);
    }
    setModal(m);
  };
  const openManual = () => setDrawer('manual');
  const closeDrawer = () => {
    setDrawer(null);
    if (location.hash === '#my-rhythm') history.replaceState(null, '', '#today');
  };
  const navItems = links.map(({ page: p, icon: I, path }) => (
    <a
      key={p}
      href={'#' + path}
      aria-current={page === p ? 'page' : undefined}
      className={'nav-item ' + (page === p ? 'active' : '')}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        nav(p);
      }}
    >
      <I size={17} />
      <span>{pageName[p]}</span>
    </a>
  ));
  const toast = (
    <div role="status" aria-live="polite" className={'toast ' + (msg ? 'show' : '')}>
      {msg && (
        <>
          <Check size={15} />
          {msg}
        </>
      )}
    </div>
  );
  return (
    <Context.Provider
      value={{
        ...book,
        page,
        nav,
        day,
        date,
        today,
        now,
        selectDate: (k) => {
          setDate(k);
          if (k !== date) selectEntry(null);
        },
        open,
        openManual,
        close: () => setModal(null),
        modal,
        notify,
        write,
        activeEntry,
        selectEntry,
      }}
    >
      <a className="skip" href="#main">
        跳至正文
      </a>
      <header className="topbar">
        <div className="nav-inner">
          <a
            href="#today"
            aria-label="节律首页"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              setDate(today);
              nav('Today');
            }}
          >
            <Mark />
            <span>节律</span>
          </a>
          <nav className="desktop-nav" aria-label="主导航">
            {navItems}
          </nav>
          <div className="nav-utilities">
            <button className="reset-top" onClick={() => open({ type: 'reset' })}>
              <RotateCcw size={15} />
              找回节奏
            </button>
            <button
              type="button"
              className="edge-tab manual-tab"
              aria-haspopup="dialog"
              aria-expanded={drawer === 'manual'}
              aria-controls={drawer === 'manual' ? 'life-manual' : undefined}
              onClick={openManual}
              disabled={!book.ready}
            >
              <PanelRightOpen size={17} />
              <span>生活手册</span>
            </button>
          </div>
        </div>
      </header>
      {book.error && (
        <div className="storage-warning" role="alert">
          {book.error}{' '}
          <button onClick={exportBook}>
            <Download size={13} /> 导出备份
          </button>
        </div>
      )}
      <main id="main" className={'main page-' + page.replace(' ', '').toLowerCase()}>
        {book.ready && (
          <DateStrip
            leading={
              page === 'Today' ? (
                <button
                  type="button"
                  className="edge-tab moments-tab"
                  title="状态记录"
                  aria-label="状态记录"
                  aria-haspopup="dialog"
                  aria-expanded={drawer === 'moments'}
                  aria-controls={drawer === 'moments' ? 'moment-log' : undefined}
                  onClick={() => setDrawer('moments')}
                >
                  <Activity size={17} />
                  <span>
                    状态<span className="tab-suffix">记录</span>
                  </span>
                </button>
              ) : undefined
            }
          />
        )}
        {!book.ready ? (
          <p className="loading">正在读取手记…</p>
        ) : page === 'Today' ? (
          <Today />
        ) : page === 'Journal' ? (
          <Journal key={date} />
        ) : (
          <Insights />
        )}
      </main>
      <footer className="footer">
        <span>
          <Mark /> 节律 <i> / </i> 生活手记
        </span>
        <span>
          <LockKeyhole size={12} /> 仅保存在本机
        </span>
      </footer>
      <nav className="mobile-nav" aria-label="移动端主导航">
        {navItems}
      </nav>
      {book.ready && drawer === 'manual' ? (
        <ManualDrawer onClose={closeDrawer} status={toast} />
      ) : book.ready && drawer === 'moments' && page === 'Today' ? (
        <MomentsDrawer onClose={closeDrawer} status={toast} />
      ) : (
        toast
      )}
      {modal && <Dialogs key={modal.type + (modal.id ?? '')} />}
    </Context.Provider>
  );
}
