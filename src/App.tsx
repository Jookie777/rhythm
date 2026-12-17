import { DateStrip } from './components/DateStrip';
import { pageName } from './data/labels';
import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Sun,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  PanelRightOpen,
  RotateCcw,
  Check,
  Download,
} from 'lucide-react';
import { Context, type Page, type ModalState } from './appContext';
import { Mark } from './components/ui';
import { useBook, exportBook, updateDay } from './data/store';
import { blankEntry } from './data/journal';
import { keyDate, newDay, thoughtsOf, uid, type Prefs, type Entry } from './data/model';
import { Today } from './pages/Today';
import { Journal } from './pages/Journal';
import { Insights } from './pages/Insights';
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
    [manualOpen, setManualOpen] = useState(() => location.hash === '#my-rhythm'),
    [modal, setModal] = useState<ModalState>(null),
    [now, setNow] = useState(new Date()),
    [date, setDate] = useState(keyDate()),
    [activeEntry, setActiveEntry] = useState<string | null>(null),
    [draft, setDraft] = useState<Entry | null>(null),
    [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const today = keyDate(now),
    previousToday = useRef(today);
  useEffect(() => {
    if (today === previousToday.current) return;
    // Keep the date of a form or an evening writing session stable at midnight.
    if (
      date === previousToday.current &&
      page === 'Today' &&
      !modal &&
      !manualOpen &&
      !document.activeElement?.matches('input,textarea,select')
    )
      setDate(today);
    previousToday.current = today;
  }, [today, date, page, modal, manualOpen]);
  const day = useMemo(() => book.days[date] ?? newDay(date), [date, book.days]);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    const hash = () => {
      setPage(fromHash());
      setManualOpen(location.hash === '#my-rhythm');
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
    if (page !== 'Journal') setDraft(null);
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
    setManualOpen(false);
    setModal(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const notify = (s: string) => {
    setMsg(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2600);
  };
  const selectEntry = (id: string | null) => {
    setActiveEntry(id);
    setDraft(null);
  };
  const write = (source = 'Free writing', resetId?: string, dayKey = date) => {
    const next = blankEntry(dayKey, source, resetId);
    setDate(dayKey);
    setDraft(next);
    setActiveEntry(next.id);
    nav('Journal');
  };
  const open = (m: NonNullable<ModalState>) => setModal(m);
  const startReset = (protocol: Prefs['protocols'][number]) => {
    const id = uid();
    const started = new Date();
    const dayKey = keyDate(started);
    const reminder = [...thoughtsOf(book.prefs)]
      .reverse()
      .find((t) => t.protocolId === protocol.id)?.text;
    updateDay(dayKey, (d) => ({
      ...d,
      resets: [
        ...d.resets,
        {
          id,
          trigger: protocol.title,
          protocolId: protocol.id,
          reminder,
          steps: [...protocol.steps],
          step: 0,
          started: started.toISOString(),
        },
      ],
    }));
    setManualOpen(false);
    if (location.hash === '#my-rhythm') history.replaceState(null, '', '#today');
    setModal({ type: 'reset', id, dayKey });
  };
  const openManual = () => setManualOpen(true);
  const closeManual = () => {
    setManualOpen(false);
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
        startReset,
        close: () => setModal(null),
        modal,
        notify,
        write,
        activeEntry,
        draft,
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
              if (date !== today) selectEntry(null);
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
            <button
              disabled={!book.ready}
              className="reset-top"
              onClick={() => open({ type: 'reset' })}
            >
              <RotateCcw size={15} />
              找回节奏
            </button>
            <button
              type="button"
              className="edge-tab manual-tab"
              aria-haspopup="dialog"
              aria-expanded={manualOpen}
              aria-controls={manualOpen ? 'life-manual' : undefined}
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
        {book.ready && <DateStrip />}
        {!book.ready ? (
          <p className="loading">正在读取手记…</p>
        ) : page === 'Today' ? (
          <Today />
        ) : page === 'Journal' ? (
          <Journal />
        ) : (
          <Insights />
        )}
      </main>
      <nav className="mobile-nav" aria-label="移动端主导航">
        {navItems}
      </nav>
      {book.ready && manualOpen ? <ManualDrawer onClose={closeManual} status={toast} /> : toast}
      {modal && <Dialogs key={modal.type + (modal.id ?? '')} />}
    </Context.Provider>
  );
}
