import type { PipMood } from './brand/pip';
import { PipeMosaic } from './brand/pipe-mosaic';

/**
 * The header band shared by the content pages (DPG explainer, compliance, legal, tour). On wide screens Pip's pipe
 * mosaic fills the space beside the title; each page passes its own seed so no two draw the same network.
 */
export function PageHeader({
  title,
  lede,
  note,
  pip,
}: {
  title: string;
  lede: string;
  note?: string;
  pip?: { seed: number; mood?: PipMood };
}) {
  return (
    <header className="border-b border-border">
      <div
        className={`mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24 ${pip ? 'grid items-center gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]' : ''}`}
      >
        <div className="animate-rise">
          {note && (
            <p className="mb-6 inline-block rounded-full border border-amber-300/30 bg-amber-300/[0.06] px-3 py-1 text-xs text-amber-200">
              {note}
            </p>
          )}
          <h1 className="max-w-4xl text-4xl leading-[1.05] font-medium tracking-[-0.03em] sm:text-6xl">
            {title}
          </h1>
          <p className="mt-6 max-w-[60ch] text-lg text-muted-foreground sm:text-xl">{lede}</p>
        </div>
        {pip && (
          <PipeMosaic
            seed={pip.seed}
            mood={pip.mood}
            cols={9}
            rows={6}
            className="hidden w-full animate-rise [animation-delay:120ms] lg:block"
          />
        )}
      </div>
    </header>
  );
}
