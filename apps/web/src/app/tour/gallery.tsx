'use client';

import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { useAnimate } from 'motion/react-mini';
import { useEffect, useRef, useState } from 'react';
import { EASE } from '@/components/motion';

type Shot = { key: string; role: string; title: string; body: string };
type Labels = { demo: string; open: string; close: string; prev: string; next: string };
const src = (key: string) => `/tour/${key}.jpg`;

/** Role tabs, a large screen with thumbnails, and a full-size viewer (arrow keys, Esc, swipe). */
export function Gallery({
  roles,
  shots,
  labels,
}: {
  roles: { id: string; label: string }[];
  shots: Shot[];
  labels: Labels;
}) {
  const [i, setI] = useState(0);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const dialog = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const shot = shots[i]!;
  const go = (n: number) => setI((n + shots.length) % shots.length);

  // Ease each new screen in; skipped under reduced motion by the global CSS override of WAAPI durations.
  useEffect(() => {
    if (!scope.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animate(
      scope.current,
      { opacity: [0, 1], transform: ['scale(0.985)', 'scale(1)'] },
      { duration: 0.45, ease: EASE },
    );
  }, [i, scope, animate]);

  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(i + 1);
    else if (e.key === 'ArrowLeft') go(i - 1);
  };
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => (touchX.current = e.touches[0]!.clientX),
    onTouchEnd: (e: React.TouchEvent) => {
      const dx = e.changedTouches[0]!.clientX - (touchX.current ?? 0);
      if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
    },
  };

  return (
    <div onKeyDown={keys}>
      <div role="tablist" aria-label={labels.demo} className="flex flex-wrap gap-2">
        {roles.map((r) => {
          const active = shot.role === r.id;
          return (
            <button
              key={r.id}
              role="tab"
              aria-selected={active}
              onClick={() => go(shots.findIndex((s) => s.role === r.id))}
              className={`h-9 rounded-full border px-4 text-sm transition-colors ${
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-[#3a3a3a] text-muted-foreground hover:border-[#555] hover:text-foreground'
              }`}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      <figure role="tabpanel" className="mt-8">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card" {...swipe}>
          <div className="flex h-9 items-center gap-1.5 border-b border-border px-4" aria-hidden>
            <span className="size-2.5 rounded-full bg-[#333]" />
            <span className="size-2.5 rounded-full bg-[#333]" />
            <span className="size-2.5 rounded-full bg-[#333]" />
            <span className="ml-auto text-xs text-muted-foreground">{labels.demo}</span>
          </div>
          <div ref={scope}>
            <button
              type="button"
              onClick={() => dialog.current?.showModal()}
              className="group relative block w-full cursor-zoom-in"
              aria-label={`${labels.open}: ${shot.title}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- static screenshots, sized; no optimizer needed */}
              <img src={src(shot.key)} width={1440} height={900} alt="" className="h-auto w-full" />
              <span className="absolute right-4 bottom-4 inline-flex size-9 items-center justify-center rounded-lg bg-black/70 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <Maximize2 aria-hidden className="size-4" />
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => go(i - 1)}
            aria-label={labels.prev}
            className="absolute top-1/2 left-3 inline-flex size-10 items-center justify-center rounded-full border border-[#3a3a3a] bg-black/70 hover:bg-black"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => go(i + 1)}
            aria-label={labels.next}
            className="absolute top-1/2 right-3 inline-flex size-10 items-center justify-center rounded-full border border-[#3a3a3a] bg-black/70 hover:bg-black"
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
        <figcaption className="mt-6 grid gap-2 sm:grid-cols-[1fr_2fr] sm:gap-8" aria-live="polite">
          <p className="text-xl font-medium">{shot.title}</p>
          <p className="text-muted-foreground">{shot.body}</p>
        </figcaption>
      </figure>

      <ul className="mt-8 hidden gap-3 sm:grid sm:grid-cols-5 lg:grid-cols-9">
        {shots.map((s, n) => (
          <li key={s.key}>
            <button
              type="button"
              onClick={() => go(n)}
              aria-current={n === i}
              aria-label={s.title}
              className={`block overflow-hidden rounded-lg border-2 transition-[border-color,opacity] ${
                n === i ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- thumbnail of the same file, lazy */}
              <img
                src={src(s.key)}
                width={288}
                height={180}
                alt=""
                loading="lazy"
                className="h-auto w-full"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        aria-label={shot.title}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/90"
        {...swipe}
      >
        <div className="relative w-[min(96vw,1600px)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- full-size view of the same file */}
          <img
            src={src(shot.key)}
            width={1440}
            height={900}
            alt={shot.title}
            className="h-auto w-full rounded-xl"
          />
          <div className="mt-3 flex items-center justify-between gap-4 text-sm">
            <p>{shot.title}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => go(i - 1)}
                aria-label={labels.prev}
                className="inline-flex size-9 items-center justify-center rounded-full border border-[#3a3a3a] hover:bg-accent"
              >
                <ChevronLeft aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => go(i + 1)}
                aria-label={labels.next}
                className="inline-flex size-9 items-center justify-center rounded-full border border-[#3a3a3a] hover:bg-accent"
              >
                <ChevronRight aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label={labels.close}
                className="inline-flex size-9 items-center justify-center rounded-full border border-[#3a3a3a] hover:bg-accent"
              >
                <X aria-hidden className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
