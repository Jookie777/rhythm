import { BlockChecklist } from './TodoList';
import { inBlock } from '../data/todos';
import { useId, useMemo, useState, type ReactNode } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type Modifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ActionMenu } from './ActionMenu';
import { Check, GripVertical, ListTodo, Pencil, Copy, Trash2, Undo2, X } from 'lucide-react';
import { useApp } from '../appContext';
import { nowTime, offset, type Block } from '../data/model';
import { timeRange, groupInfo, groupOf, lengthLabel, lengthOf, moveBlock } from '../data/catalog';
import { updateDay } from '../data/store';
import { groupIcons } from './Composer';

const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });
const modifiers = [vertical];
const collisionWithinList: CollisionDetection = (args) => {
  // Keyboard drags have no pointer coordinates. For pointers, dropping outside the list cancels.
  const point = args.pointerCoordinates;
  if (
    point &&
    !args.droppableContainers.some((c) => {
      const r = args.droppableRects.get(c.id);
      return (
        r &&
        point.x >= r.left - 16 &&
        point.x <= r.right + 16 &&
        point.y >= r.top - 12 &&
        point.y <= r.bottom + 12
      );
    })
  )
    return [];
  return closestCenter(args);
};
type Removed = { links: string[]; block: Block; index: number; next?: string; previous?: string };
export function DayBlocks({ children }: { children: ReactNode }) {
  const { day, date, todos } = useApp();
  const [removed, setRemoved] = useState<Removed[]>([]);
  const timed = day.blocks.filter((b) => b.start),
    loose = day.blocks.filter((b) => !b.start),
    last = removed.at(-1);
  function remove(b: Block) {
    const i = day.blocks.findIndex((v) => v.id === b.id);
    setRemoved((list) => [
      ...list,
      {
        links: inBlock(todos, date, b.id).map((t) => t.id),
        block: b,
        index: i,
        next: day.blocks[i + 1]?.id,
        previous: day.blocks[i - 1]?.id,
      },
    ]);
    updateDay(date, (d) => ({ ...d, blocks: d.blocks.filter((v) => v.id !== b.id) }));
  }
  function undo() {
    if (!last) return;
    updateDay(
      date,
      (d) => {
        if (d.blocks.some((b) => b.id === last.block.id)) return d;
        const next = d.blocks.findIndex((b) => b.id === last.next),
          prev = d.blocks.findIndex((b) => b.id === last.previous);
        const result = [...d.blocks];
        result.splice(
          next >= 0 ? next : prev >= 0 ? prev + 1 : Math.min(last.index, result.length),
          0,
          last.block,
        );
        return { ...d, blocks: result };
      },
      last.links
        .map((id) => todos[id])
        .filter((t) => t && t.date === date && !t.blockId)
        .map((t) => ({ ...t, blockId: last.block.id })),
    );
    setRemoved((list) => list.slice(0, -1));
  }
  return (
    <>
      {last && (
        <div className="block-removal">
          <span role="status">已移除「{last.block.title}」</span>
          <button type="button" className="text-link" onClick={undo}>
            <Undo2 size={14} />
            撤销
          </button>
          <button
            className="icon-button"
            type="button"
            aria-label="关闭撤销提示"
            onClick={() => setRemoved([])}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {!day.blocks.length ? (
        children
      ) : (
        <>
          {timed.length > 0 && <SortableBlocks blocks={timed} loose={false} remove={remove} />}
          {loose.length > 0 && <SortableBlocks blocks={loose} loose remove={remove} />}
        </>
      )}
    </>
  );
}

function SortableBlocks({
  blocks,
  loose,
  remove,
}: {
  blocks: Block[];
  loose: boolean;
  remove: (b: Block) => void;
}) {
  const { day, date, days, notify } = useApp();
  const [drag, setDrag] = useState<{ active: string; over: string | null } | null>(null);
  const id = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = blocks.map((b) => b.id);
  const previous = days[offset(date, -1)]?.blocks,
    following = days[offset(date, 1)]?.blocks;
  const preview = useMemo(
    () => (drag?.over ? moveBlock(day.blocks, drag.active, drag.over, previous, following) : null),
    [drag, day.blocks, previous, following],
  );
  const view = new Map(preview?.ok ? preview.blocks.map((b) => [b.id, b]) : []);
  const label = (id: string | number) => blocks.find((b) => b.id === id)?.title ?? '时段';
  function describe(active: string, over: string | null) {
    if (!over) return '已移出列表，放开将取消移动。';
    if (!preview?.ok) return preview?.reason ?? '拖到想放的位置。';
    const b = view.get(active);
    return b
      ? '「' +
          b.title +
          '」' +
          (b.start
            ? ' → ' + b.start + (b.end ? '–' + (b.overnight ? '次日 ' : '') + b.end : '')
            : ' → 第 ' + (ids.indexOf(over) + 1) + ' 项') +
          ' · 放开保存'
      : '放开保存顺序';
  }
  return (
    <section className="schedule-group" aria-label={loose ? '随时安排' : '有开始时间的行程'}>
      {loose && <div className="eyebrow loose-heading">随时安排</div>}
      {blocks.length > 1 && (
        <p className={'move-hint ' + (drag ? 'moving' : '')} aria-hidden="true">
          {drag ? (
            describe(drag.active, drag.over)
          ) : (
            <>
              <GripVertical size={13} />
              {loose ? '拖动手柄调整先后顺序' : '拖动手柄换顺序，时间会随之调整'}
            </>
          )}
        </p>
      )}
      <DndContext
        id={id}
        sensors={sensors}
        modifiers={modifiers}
        collisionDetection={collisionWithinList}
        accessibility={{
          screenReaderInstructions: {
            draggable: '按空格或回车拿起，用上下方向键移动，再按空格或回车放下，按退出键取消。',
          },
          announcements: {
            onDragStart: ({ active }) => '已拿起「' + label(active.id) + '」。',
            onDragOver: ({ over }) =>
              over
                ? '目标位置：第 ' + (ids.indexOf(String(over.id)) + 1) + ' 项。'
                : '已移出列表。',
            onDragEnd: ({ over }) => (over ? '已放下时段。' : '已取消移动。'),
            onDragCancel: () => '已取消移动，原安排不变。',
          },
        }}
        onDragStart={({ active }) =>
          setDrag({ active: String(active.id), over: String(active.id) })
        }
        onDragOver={({ active, over }) =>
          setDrag({ active: String(active.id), over: over ? String(over.id) : null })
        }
        onDragCancel={() => setDrag(null)}
        onDragEnd={({ active, over }) => {
          setDrag(null);
          if (!over || active.id === over.id) return;
          const change = moveBlock(
            day.blocks,
            String(active.id),
            String(over.id),
            previous,
            following,
          );
          if (!change.ok) {
            notify(change.reason);
            return;
          }
          updateDay(date, (d) => {
            const latest = moveBlock(
              d.blocks,
              String(active.id),
              String(over.id),
              previous,
              following,
            );
            return latest.ok ? { ...d, blocks: latest.blocks } : d;
          });
          notify(loose ? '已保存活动顺序' : '已调整顺序和时间');
        }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="flow-list sortable-flow" role="list">
            {blocks.map((b) => (
              <BlockRow
                key={b.id}
                block={view.get(b.id) ?? b}
                canDrag={blocks.length > 1}
                remove={() => remove(b)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </section>
  );
}

export function BlockCompletion({
  block,
  date,
  archived = false,
}: {
  block: Block;
  date: string;
  archived?: boolean;
}) {
  return (
    <label
      className="block-completion"
      title={block.completedAt ? '撤销时段完成标记' : '将时段标为已完成'}
    >
      <input
        type="checkbox"
        checked={!!block.completedAt}
        aria-label={'完成时段「' + block.title + '」'}
        onChange={(e) => {
          const completedAt = e.target.checked ? new Date().toISOString() : null;
          const list = archived ? 'archived' : 'blocks';
          updateDay(date, (day) => ({
            ...day,
            [list]: day[list].map((b) => (b.id === block.id ? { ...b, completedAt } : b)),
          }));
        }}
      />
      <span className="check-mark" aria-hidden="true">
        {block.completedAt && <Check size={15} strokeWidth={2.5} />}
      </span>
    </label>
  );
}

function BlockRow({
  block: b,
  canDrag,
  remove,
}: {
  block: Block;
  canDrag: boolean;
  remove: () => void;
}) {
  const { open, now, today, date } = useApp(),
    g = groupOf(b),
    I = groupIcons[g],
    at = nowTime(now);
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: b.id,
    disabled: !canDrag,
    attributes: { roleDescription: '时段拖动手柄' },
  });
  const current =
    date === today && b.start && b.end && b.start <= at && (b.overnight || at < b.end);
  return (
    <div
      ref={setNodeRef}
      role="listitem"
      className={
        'flow-line draggable-line ' +
        (current ? 'is-current ' : '') +
        (b.completedAt ? 'block-complete ' : '') +
        (isDragging ? 'dragging' : '')
      }
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        disabled={!canDrag}
        className="block-grip"
        aria-label={'拖动「' + b.title + '」'}
        title="拖动排序"
      >
        <GripVertical size={17} />
      </button>
      <div className="flow-time">
        <b>{timeRange(b)}</b>
      </div>
      <div className="flow-rail">
        <i />
      </div>
      <div className="flow-block" role="group" aria-label={b.title}>
        <div className="block-heading-row">
          <BlockCompletion block={b} date={date} />
          <button
            type="button"
            className="block-summary"
            aria-label={'编辑「' + b.title + '」'}
            onClick={() => open({ type: 'block', id: b.id })}
          >
            <span className="flow-text">
              <span className="block-title">
                <span className="activity-name">{b.title}</span>
                {current && <small className="now-tag">此刻</small>}
              </span>
              <span className="block-detail">
                <span className={'block-category tone-' + g} aria-hidden="true">
                  <I size={12} />
                </span>
                {groupInfo[g].name}
                {b.detail ? ' · ' + b.detail : ''}
              </span>
            </span>
            <span className="flow-end">{lengthOf(b) > 0 ? lengthLabel(lengthOf(b)) : ''}</span>
          </button>
        </div>
        <BlockChecklist id={b.id} />
      </div>
      <ActionMenu
        label={'「' + b.title + '」的更多操作'}
        items={[
          { label: '编辑时段', icon: Pencil, run: () => open({ type: 'block', id: b.id }) },
          {
            label: '复制一份',
            icon: Copy,
            run: () => open({ type: 'block', id: b.id, copy: true }),
          },
          { label: '时段待办', icon: ListTodo, run: () => open({ type: 'blockTodos', id: b.id }) },
          { label: '移除时段', icon: Trash2, remove: true, run: remove },
        ]}
      />
    </div>
  );
}
