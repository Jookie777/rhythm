import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useApp } from '../appContext';
import { blankEntry, hasText } from '../data/journal';
import { dateLabel } from '../data/model';
import { deleteEntry, setEntry } from '../data/store';
import { Button, Modal } from './ui';

export function SaveState({ saved }: { saved: boolean }) {
  const { error, pending } = useApp();
  return (
    <span className="save-caption">
      {error ? '暂时无法保存' : pending ? '正在保存…' : saved ? '已保存到本机' : '自动保存'}
    </span>
  );
}

export function QuickNote() {
  const { date, entries, close, nav, selectEntry, write } = useApp();
  const [draft] = useState(() => blankEntry(date, 'Daily note'));
  const [body, setBody] = useState('');
  const saved = entries[draft.id];
  return (
    <Modal title="随手记" kicker={dateLabel(date)} onClose={close}>
      <textarea
        className="quick-body"
        aria-label="随手记正文"
        data-focus
        rows={6}
        placeholder="写几句…"
        value={body}
        onChange={(e) => {
          const value = e.target.value;
          setBody(value);
          const next = { ...draft, body: value, updated: new Date().toISOString() };
          if (hasText(next)) {
            if (!saved) selectEntry(next.id);
            setEntry(next);
          } else if (saved) deleteEntry(draft.id);
        }}
        onKeyDown={(e) => {
          if (!e.nativeEvent.isComposing && (e.metaKey || e.ctrlKey) && e.key === 'Enter') close();
        }}
      />
      <div className="form-actions quick-actions">
        <SaveState saved={!!saved} />
        <Button
          variant="plain"
          onClick={() => {
            if (!saved) return write('Daily note');
            selectEntry(saved.id);
            nav('Journal');
          }}
        >
          展开写 <ArrowUpRight size={14} />
        </Button>
        <Button variant="primary" onClick={close}>
          完成
        </Button>
      </div>
    </Modal>
  );
}
