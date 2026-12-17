import { createContext, useContext } from 'react';
import type { Day, Entry, Prefs, Todo } from './data/model';
export type Page = 'Today' | 'Journal' | 'Insights';
export type ModalState = {
  type:
    | 'check'
    | 'quickNote'
    | 'observations'
    | 'intention'
    | 'block'
    | 'replan'
    | 'templates'
    | 'reset'
    | 'routine'
    | 'protocol'
    | 'backup'
    | 'date'
    | 'compose'
    | 'thought'
    | 'event'
    | 'importNote'
    | 'todo'
    | 'blockTodos';
  id?: string;
  dayKey?: string;
  copy?: boolean;
  text?: string;
  entryId?: string;
  protocolId?: string;
} | null;
export type AppCtx = {
  page: Page;
  nav: (p: Page) => void;
  day: Day;
  date: string;
  today: string;
  now: Date;
  selectDate: (key: string) => void;
  days: Record<string, Day>;
  entries: Record<string, Entry>;
  prefs: Prefs;
  todos: Record<string, Todo>;
  modal: ModalState;
  open: (m: NonNullable<ModalState>) => void;
  close: () => void;
  openManual: () => void;
  startReset: (protocol: Prefs['protocols'][number]) => void;
  notify: (s: string) => void;
  write: (source?: string, resetId?: string, dayKey?: string) => void;
  activeEntry: string | null;
  draft: Entry | null;
  selectEntry: (id: string | null) => void;
  pending: number;
  error: string;
};
export const Context = createContext<AppCtx | null>(null);
export const useApp = () => useContext(Context)!;
