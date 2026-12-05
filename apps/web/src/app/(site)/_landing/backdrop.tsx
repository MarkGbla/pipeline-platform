import type { CSSProperties } from 'react';

/**
 * Decorative background: a faint 64px grid with occasional pulses running along its lines, like work moving through
 * a pipeline. CSS only (no client JS); pulses are hidden for reduced motion. Pulses sit on grid lines (multiples of
 * 64px) so they read as part of it.
 */
type Pulse = { at: number; dur: number; delay: number; axis?: 'x' | 'y' };

const GRID = {
  light:
    'bg-[linear-gradient(to_right,rgb(255_255_255/0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.07)_1px,transparent_1px)]',
  dark: 'bg-[linear-gradient(to_right,rgb(0_0_0/0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgb(0_0_0/0.08)_1px,transparent_1px)]',
};

export function Backdrop({
  pulses = [],
  mask,
  tone = 'light',
  glow = false,
}: {
  pulses?: Pulse[];
  /** CSS mask that fades the grid out, e.g. a radial gradient around where the eye should land. */
  mask: string;
  tone?: 'light' | 'dark';
  glow?: boolean;
}) {
  const pulse = tone === 'light' ? 'via-primary' : 'via-black/35';
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {glow && (
        <div className="animate-breathe absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_75%_40%,rgb(189_226_91/0.12),transparent_70%)]" />
      )}
      <div
        className={`absolute inset-0 bg-size-[64px_64px] ${GRID[tone]}`}
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        {pulses.map((p, i) =>
          p.axis === 'y' ? (
            <span
              key={i}
              className={`animate-flow-y absolute top-0 h-56 w-px bg-linear-to-b from-transparent ${pulse} to-transparent motion-reduce:hidden`}
              style={
                { left: p.at * 64, '--dur': `${p.dur}s`, animationDelay: `${p.delay}s` } as CSSProperties
              }
            />
          ) : (
            <span
              key={i}
              className={`animate-flow-x absolute left-0 h-px w-72 bg-linear-to-r from-transparent ${pulse} to-transparent motion-reduce:hidden`}
              style={{ top: p.at * 64, '--dur': `${p.dur}s`, animationDelay: `${p.delay}s` } as CSSProperties}
            />
          ),
        )}
      </div>
    </div>
  );
}
