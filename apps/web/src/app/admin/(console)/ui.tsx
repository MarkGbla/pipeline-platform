import { DomainError } from '@pipeline/domain';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { StepUp } from './step-up';

/** Shared building blocks for console pages, so every section reads like the overview. */

export const STEP_UP = Symbol('step-up');

/** Runs a service call: a missing step-up becomes STEP_UP, a denial or a missing record a 404. */
export async function guarded<T>(
  fn: () => Promise<T>,
  notFoundCodes: string[] = [],
): Promise<T | typeof STEP_UP> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required') return STEP_UP;
    if (e instanceof DomainError && (e.kind === 'FORBIDDEN' || notFoundCodes.includes(e.code))) notFound();
    throw e;
  }
}

export function AdminPage({
  title,
  lede,
  meta,
  back,
  children,
}: {
  title: string;
  lede?: ReactNode;
  meta?: ReactNode;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <main className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          {back && (
            <Link
              href={back.href}
              className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowRight aria-hidden className="size-3.5 rotate-180" />
              {back.label}
            </Link>
          )}
          <h1 className="text-3xl font-medium tracking-[-0.02em]">{title}</h1>
          {lede && <p className="mt-2 max-w-[65ch] text-muted-foreground">{lede}</p>}
        </div>
        {meta}
      </header>
      {children}
    </main>
  );
}

/** The step-up prompt inside the page's own header, so every gated page still has its heading. */
export const StepUpPage = ({ title, lede }: { title: string; lede?: string }) => (
  <AdminPage title={title} lede={lede}>
    <StepUp />
  </AdminPage>
);

export function Panel({
  title,
  id,
  more,
  aside,
  children,
  className = '',
}: {
  title?: ReactNode;
  id?: string;
  more?: { href: string; label: string };
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={`min-w-0 rounded-2xl border border-border bg-card ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 pt-5 pb-4">
          <h2 id={id} className="font-medium">
            {title}
          </h2>
          {aside}
          {more && (
            <Link
              href={more.href}
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              {more.label}
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted-foreground">
    {children}
  </p>
);

const TONES = {
  neutral: 'border-line text-muted-foreground',
  violet: 'border-violet/40 bg-violet/10 text-violet',
  lime: 'border-primary/40 bg-primary/10 text-primary',
  danger: 'border-destructive/40 bg-destructive/10 text-destructive',
  amber: 'border-amber-300/40 bg-amber-300/10 text-amber-300',
} as const;

export const Pill = ({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: ReactNode }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap ${TONES[tone]}`}
  >
    {children}
  </span>
);

/** Label and value pairs for a record. */
export const Facts = ({ items, cols = 2 }: { items: [ReactNode, ReactNode][]; cols?: 1 | 2 | 3 }) => (
  <dl
    className={`grid gap-x-8 gap-y-4 ${cols === 3 ? 'sm:grid-cols-3' : cols === 2 ? 'sm:grid-cols-2' : ''}`}
  >
    {items.map(([k, v], i) => (
      <div key={i} className="min-w-0">
        <dt className="text-xs text-muted-foreground">{k}</dt>
        <dd className="mt-1 text-sm break-words whitespace-pre-wrap">{v || '—'}</dd>
      </div>
    ))}
  </dl>
);

/** Table cell classes, shared so every console table lines up with the overview queue. */
export const tbl = {
  table: 'w-full text-left text-sm',
  head: 'text-muted-foreground',
  headRow: 'border-b border-border',
  th: 'py-2.5 font-normal first:pl-6 last:pr-6',
  body: 'divide-y divide-border',
  row: 'transition-colors hover:bg-white/[0.02]',
  td: 'py-3.5 align-top first:pl-6 last:pr-6',
};

const STATE_TONE: Record<string, keyof typeof TONES> = {
  UNDER_REVIEW: 'violet',
  APPROVED: 'lime',
  CHANGES_REQUESTED: 'amber',
  SUSPENDED: 'danger',
  REJECTED: 'danger',
};

/** A project's admission state, as text with a tone (never colour alone). */
export async function StatePill({ state }: { state: string }) {
  const t = await getTranslations('Admin.state');
  return <Pill tone={STATE_TONE[state] ?? 'neutral'}>{t(state)}</Pill>;
}
