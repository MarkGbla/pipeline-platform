'use client';

import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DotsSixVerticalIcon } from '@phosphor-icons/react/dist/ssr/DotsSixVertical';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/ssr/MagnifyingGlass';
import { PushPinIcon } from '@phosphor-icons/react/dist/ssr/PushPin';
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/ssr/SlidersHorizontal';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import type { SideItem } from '@/components/side-nav';
import { useWorkspaceTabs } from '@/components/workspace-tabs';

const gridClass = 'mt-4 grid grid-cols-2 gap-2.5 min-[360px]:gap-3 sm:grid-cols-3 xl:grid-cols-4';
const cardClass = 'relative flex min-w-0 flex-col rounded-2xl border border-border bg-card';
const faceClass =
  'flex min-h-24 w-full flex-1 flex-col items-start gap-2.5 rounded-2xl p-3 text-start text-sm font-medium wrap-anywhere sm:p-4';
const focusClass = 'focus-visible:outline-2 focus-visible:outline-primary';
const pinClass = 'absolute end-1 top-1 grid size-11 place-items-center rounded-xl [&_svg]:size-5';

function CardFace({ item, editing, pinned }: { item: SideItem; editing?: boolean; pinned: boolean }) {
  const t = useTranslations('Workspace.tabs');
  return (
    <>
      <span className="flex w-full items-center justify-between gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary [&_svg]:size-5">
          {item.icon}
        </span>
        {pinned && !editing && (
          <span title={t('pinned')} className="text-primary">
            <PushPinIcon aria-hidden weight="fill" className="size-4" />
            <span className="sr-only">{t('pinned')}</span>
          </span>
        )}
      </span>
      <span className="flex w-full items-start justify-between gap-1">
        <span className="min-w-0">{item.label}</span>
        {editing && <DotsSixVerticalIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
      </span>
    </>
  );
}

function SortableCard({
  item,
  pinned,
  pinDisabled,
  onPin,
}: {
  item: SideItem;
  pinned: boolean;
  pinDisabled: boolean;
  onPin: () => void;
}) {
  const t = useTranslations('Workspace.tabs');
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.href });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${cardClass} motion-reduce:transition-none! ${isDragging ? 'border-dashed border-primary/50 bg-primary/5' : ''}`}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={t('reorder', { name: item.label })}
        onContextMenu={(event) => event.preventDefault()}
        className={`${faceClass} ${focusClass} touch-manipulation cursor-grab select-none [-webkit-touch-callout:none] active:cursor-grabbing ${isDragging ? 'opacity-0' : 'hover:bg-accent'}`}
      >
        <CardFace item={item} editing pinned={pinned} />
      </button>
      <button
        type="button"
        aria-label={t('pin', { name: item.label })}
        aria-pressed={pinned}
        aria-disabled={pinDisabled}
        onClick={onPin}
        className={`${pinClass} ${focusClass} text-muted-foreground hover:bg-accent hover:text-foreground aria-disabled:opacity-40 aria-pressed:text-primary ${isDragging ? 'opacity-0' : ''}`}
      >
        <PushPinIcon aria-hidden weight={pinned ? 'fill' : 'regular'} />
      </button>
    </li>
  );
}

export function WorkspaceMore() {
  const { items, pinned, limit, ready, save, publicLink } = useWorkspaceTabs();
  const t = useTranslations('Workspace.tabs');
  const dndId = useId();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [draggedHref, setDraggedHref] = useState<string>();
  const sensors = useSensors(
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const pinnedHrefs = pinned.map((item) => item.href);
  const itemHrefs = items.map((item) => item.href);
  const dragged = items.find((item) => item.href === draggedHref);
  const visible = items.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()));

  function togglePin(item: SideItem, isPinned: boolean) {
    if (!isPinned && pinned.length >= limit) return;
    save({
      order: itemHrefs,
      pinned: isPinned ? pinnedHrefs.filter((href) => href !== item.href) : [...pinnedHrefs, item.href],
    });
    setAnnouncement(t(isPinned ? 'unpinnedStatus' : 'pinnedStatus', { name: item.label }));
  }

  function finishDrag({ active, over }: DragEndEvent) {
    setDraggedHref(undefined);
    if (!over || active.id === over.id) return;
    const from = itemHrefs.indexOf(String(active.id));
    const to = itemHrefs.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    save({ order: arrayMove(itemHrefs, from, to), pinned: pinnedHrefs });
  }

  return (
    <section aria-labelledby="workspace-more-heading" className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="workspace-more-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t('more')}
        </h1>
        <button
          type="button"
          disabled={!ready}
          onClick={() => {
            setEditing(!editing);
            setAnnouncement('');
            if (!editing) setQuery('');
          }}
          className={`${focusClass} inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium hover:bg-accent disabled:opacity-50`}
        >
          {!editing && <SlidersHorizontalIcon aria-hidden className="size-4" />}
          {t(editing ? 'done' : 'customize')}
        </button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {editing ? t('editingHelp', { count: pinned.length, limit }) : t('help')}
      </p>
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {editing ? (
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={({ active }) => setDraggedHref(String(active.id))}
          onDragEnd={finishDrag}
          onDragCancel={() => setDraggedHref(undefined)}
          accessibility={{
            screenReaderInstructions: { draggable: t('keyboardDragHelp') },
            announcements: {
              onDragStart: ({ active }) =>
                t('pickedUpStatus', { name: items.find(({ href }) => href === active.id)?.label ?? '' }),
              onDragOver: ({ over }) =>
                over
                  ? t('positionStatus', {
                      position: itemHrefs.indexOf(String(over.id)) + 1,
                      total: items.length,
                    })
                  : undefined,
              onDragEnd: ({ active, over }) =>
                over
                  ? t('movedStatus', {
                      name: items.find(({ href }) => href === active.id)?.label ?? '',
                      position: itemHrefs.indexOf(String(over.id)) + 1,
                      total: items.length,
                    })
                  : t('cancelledStatus'),
              onDragCancel: () => t('cancelledStatus'),
            },
          }}
        >
          <SortableContext items={itemHrefs}>
            <ol className={gridClass}>
              {items.map((item) => {
                const isPinned = pinnedHrefs.includes(item.href);
                return (
                  <SortableCard
                    key={item.href}
                    item={item}
                    pinned={isPinned}
                    pinDisabled={!isPinned && pinned.length >= limit}
                    onPin={() => togglePin(item, isPinned)}
                  />
                );
              })}
            </ol>
          </SortableContext>
          <DragOverlay dropAnimation={null} className="pointer-events-none">
            {dragged && (
              <div aria-hidden className={`${cardClass} min-h-full border-primary/60 shadow-xl`}>
                <div className={faceClass}>
                  <CardFace item={dragged} editing pinned={false} />
                </div>
                <span
                  className={`${pinClass} ${pinnedHrefs.includes(dragged.href) ? 'text-primary' : 'text-muted-foreground'}`}
                >
                  <PushPinIcon weight={pinnedHrefs.includes(dragged.href) ? 'fill' : 'regular'} />
                </span>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        <>
          <label className="mt-5 flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 focus-within:outline-2 focus-within:outline-primary">
            <MagnifyingGlassIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <span className="sr-only">{t('search')}</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('search')}
              className="min-h-11 min-w-0 flex-1 border-0 !bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
          {visible.length ? (
            <ol className={gridClass}>
              {visible.map((item) => (
                <li key={item.href} className={cardClass}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    className={`${faceClass} ${focusClass} hover:bg-accent`}
                  >
                    <CardFace item={item} pinned={pinnedHrefs.includes(item.href)} />
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p role="status" className="mt-5 text-sm text-muted-foreground">
              {t('empty')}
            </p>
          )}
          {!query.trim() && <div className="mt-4">{publicLink}</div>}
        </>
      )}
    </section>
  );
}
