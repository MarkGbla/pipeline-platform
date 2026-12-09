'use client';

import { Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';

type Item = { href: string; label: string; group: string };

/** ⌘K / Ctrl+K: jump to a section by typing its name. */
export function JumpMenu({
  items,
  labels,
  shortcut = '⌘K',
}: {
  items: Item[];
  labels: { jump: string; placeholder: string; empty: string; close: string };
  shortcut?: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const list = useId();
  const hits = items.filter((x) => x.label.toLowerCase().includes(q.trim().toLowerCase()));
  const open = () => {
    setQ('');
    setI(0);
    dialog.current?.showModal();
  };
  const go = (x?: Item) => {
    if (!x) return;
    dialog.current?.close();
    router.push(x.href);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        className="flex h-10 w-full max-w-md items-center gap-2.5 rounded-lg border border-line bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-[#444] hover:text-foreground"
      >
        <Search aria-hidden className="size-4 shrink-0" />
        <span className="truncate">{labels.jump}</span>
        <kbd className="ml-auto hidden rounded border border-line px-1.5 py-px font-sans text-[11px] text-muted-foreground sm:inline">
          {shortcut}
        </kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label={labels.jump}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="mx-auto mt-[12vh] w-[min(92vw,32rem)] rounded-2xl border border-line bg-popover p-0 text-foreground shadow-[0_24px_64px_rgb(0_0_0/0.6)] backdrop:bg-black/70"
      >
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setI(0);
            }}
            onKeyDown={(e) => {
              const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
              if (step) {
                e.preventDefault();
                setI((n) => Math.max(0, Math.min(n + step, hits.length - 1)));
              }
              if (e.key === 'Enter') go(hits[i]);
            }}
            role="combobox"
            aria-expanded
            aria-controls={list}
            aria-activedescendant={hits[i] ? `${list}-${i}` : undefined}
            aria-label={labels.placeholder}
            placeholder={labels.placeholder}
            className="h-12 flex-1 border-0 !bg-transparent text-sm outline-none placeholder:text-muted-foreground focus-visible:outline-none"
          />
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={labels.close}
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
        <ul id={list} role="listbox" aria-label={labels.jump} className="max-h-80 overflow-y-auto p-2">
          {hits.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">{labels.empty}</li>
          )}
          {hits.map((x, n) => (
            <li
              key={x.href}
              id={`${list}-${n}`}
              role="option"
              aria-selected={n === i}
              onMouseEnter={() => setI(n)}
              onClick={() => go(x)}
              className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-sm aria-selected:bg-accent"
            >
              {x.label}
              <span className="text-xs text-muted-foreground">{x.group}</span>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
