import { BadgeCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Avatar } from './avatar';
import { PipeMosaic } from './brand/pipe-mosaic';

/**
 * The top of a public owner page, for a person or an organization: who they are, a few counts, and how to share
 * them. Pip's mosaic fills the space on the right on wide screens.
 */
export function OwnerHeader({
  eyebrow,
  verified,
  name,
  sub,
  about,
  avatar,
  person,
  stats,
  actions,
  seed,
}: {
  eyebrow: string;
  /** Shown as a lime badge in the eyebrow, e.g. "Verified organization". */
  verified?: string;
  name: string;
  sub?: ReactNode;
  about?: string | null;
  avatar?: string | null;
  /** People get their photo or Pip; organizations their initial. */
  person?: boolean;
  stats: { label: string; value: number }[];
  actions: ReactNode;
  seed: number;
}) {
  return (
    <header className="border-b border-border">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 animate-rise">
          <p
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${verified ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}
          >
            {verified && <BadgeCheck aria-hidden className="size-3.5" />}
            {verified ?? eyebrow}
          </p>
          <div className="mt-6 flex items-center gap-5">
            {person ? (
              <Avatar src={avatar} size={80} className="size-16! ring-1 ring-border sm:size-20!" />
            ) : (
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#262626] text-2xl font-medium text-primary ring-1 ring-border sm:size-20">
                <span aria-hidden>{name.charAt(0).toUpperCase()}</span>
              </span>
            )}
            <div className="min-w-0">
              <h1 className="text-4xl leading-[1.05] font-medium tracking-[-0.03em] text-balance sm:text-5xl">
                {name}
              </h1>
              {sub && <p className="mt-2 text-muted-foreground">{sub}</p>}
            </div>
          </div>
          {about && <p className="mt-6 max-w-[60ch] text-lg text-muted-foreground">{about}</p>}
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="text-sm text-muted-foreground">{s.label}</dt>
                <dd className="mt-1 text-3xl font-medium tracking-[-0.02em] tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap items-center gap-2">{actions}</div>
        </div>
        <PipeMosaic
          seed={seed}
          mood="happy"
          cols={9}
          rows={6}
          className="hidden w-full animate-rise [animation-delay:120ms] lg:block"
        />
      </div>
    </header>
  );
}
