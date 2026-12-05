'use client';

import { Check, CircleDashed, LoaderCircle, Minus, RotateCcw, UserCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { shouldPlay } from '@/components/motion';

type Status = 'MET' | 'PARTIAL' | 'HUMAN';
export type HeroRow = { id: string; name: string; status: Status };

const STEP_MS = 340;
const ICON = { MET: Check, PARTIAL: Minus, HUMAN: UserCheck } as const;
const TONE = { MET: 'text-primary', PARTIAL: 'text-amber-300', HUMAN: 'text-violet' } as const;

/**
 * The landing page's focal moment: an example assessment checking the nine DPG indicators one by one.
 * Server-rendered finished, so it reads without JavaScript; it replays on load and on demand.
 */
export function HeroAssessment({
  rows,
  labels,
}: {
  rows: HeroRow[];
  labels: {
    example: string;
    project: string;
    checking: string;
    done: string;
    replay: string;
    met: string;
    status: Record<Status, string>;
    footnote: string;
  };
}) {
  const [step, setStep] = useState(rows.length);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  const play = () => {
    clearInterval(timer.current);
    setStep(0);
    timer.current = setInterval(
      () =>
        setStep((s) => {
          if (s + 1 >= rows.length) clearInterval(timer.current);
          return s + 1;
        }),
      STEP_MS,
    );
  };
  useEffect(() => {
    if (panel.current && shouldPlay(panel.current)) {
      const t = setTimeout(play, 500);
      return () => clearTimeout(t);
    }
    return () => clearInterval(timer.current);
  }, []);

  const checked = rows.slice(0, step);
  const met = checked.filter((r) => r.status === 'MET').length;
  const pct = Math.round((met / rows.length) * 100);
  const running = step < rows.length;

  return (
    <div
      ref={panel}
      className="relative rounded-2xl border border-border bg-card shadow-[0_40px_80px_-24px_rgb(0_0_0/0.9)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{labels.project}</p>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {running ? labels.checking : labels.done}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-violet/40 px-2.5 py-0.5 text-[11px] font-medium text-violet">
          {labels.example}
        </span>
      </div>

      <ol className="px-2 py-2">
        {rows.map((r, i) => {
          const done = i < step;
          const current = i === step && running;
          const Icon = done ? ICON[r.status] : current ? LoaderCircle : CircleDashed;
          return (
            <li
              key={r.id}
              className={`flex items-center gap-3 rounded-lg px-3 py-[7px] text-sm transition-colors duration-300 ${current ? 'bg-accent' : ''}`}
            >
              <span className="w-4 shrink-0 text-right text-xs text-muted-foreground" data-num>
                {r.id}
              </span>
              <span
                className={`min-w-0 flex-1 truncate transition-colors duration-300 ${done ? 'text-foreground' : 'text-muted-foreground'}`}
              >
                {r.name}
              </span>
              <span
                className={`flex shrink-0 items-center gap-1.5 text-xs font-medium transition-all duration-300 ${done ? TONE[r.status] : 'text-muted-foreground'}`}
              >
                <Icon
                  aria-hidden
                  className={`size-3.5 ${current ? 'animate-spin' : ''} ${done ? 'animate-in zoom-in-50 duration-300' : ''}`}
                />
                <span className="hidden sm:inline">{done ? labels.status[r.status] : ''}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-border px-5 py-4">
        <div className="flex items-baseline justify-between">
          <p className="text-sm">
            <span className="text-2xl font-semibold tracking-tight" data-num>
              {met}
            </span>
            <span className="text-muted-foreground">
              {' '}
              / {rows.length} {labels.met}
            </span>
          </p>
          <p className="text-2xl font-semibold tracking-tight text-primary" data-num>
            {pct}%
          </p>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full origin-left rounded-full bg-primary transition-transform duration-500 ease-(--ease-out-expo)"
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">{labels.footnote}</p>
          <button
            type="button"
            onClick={play}
            disabled={running}
            className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
          >
            <RotateCcw aria-hidden className="size-3" />
            {labels.replay}
          </button>
        </div>
      </div>
    </div>
  );
}
