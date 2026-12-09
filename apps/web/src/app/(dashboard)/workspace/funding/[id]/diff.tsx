import { fromMinor, type Currency } from '@pipeline/contracts';
import { getTranslations } from 'next-intl/server';
import { lineDiff } from '@/lib/diff';

type A = {
  version: number;
  terms: string;
  totalMinor: string;
  currency: string;
  milestones: { title: string; allocationMinor: string }[];
};

/** What changed from one agreement version to the next: totals, milestones and a line diff of the terms. */
export async function VersionDiff({ prev, next }: { prev: A; next: A }) {
  const t = await getTranslations('Funding');
  const amt = (m: string, c: string) => `${fromMinor(m, c as Currency)} ${c}`;
  const rows = Array.from(
    { length: Math.max(prev.milestones.length, next.milestones.length) },
    (_, i) => [prev.milestones[i], next.milestones[i]] as const,
  );
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        {t('diffTitle', { a: prev.version, b: next.version })}
      </summary>
      <div className="mt-2 space-y-2">
        {(prev.totalMinor !== next.totalMinor || prev.currency !== next.currency) && (
          <p>
            {t('diffTotal', {
              a: amt(prev.totalMinor, prev.currency),
              b: amt(next.totalMinor, next.currency),
            })}
          </p>
        )}
        <table className="w-full text-left">
          <thead>
            <tr className="border-b">
              <th className="py-1">{t('version', { v: prev.version })}</th>
              <th>{t('version', { v: next.version })}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([a, b], i) => {
              const same = a && b && a.title === b.title && a.allocationMinor === b.allocationMinor;
              return (
                <tr key={i} className={`border-b ${same ? 'text-muted-foreground' : ''}`}>
                  <td className="py-1">
                    {a ? `${a.title} · ${amt(a.allocationMinor, prev.currency)}` : '—'}
                  </td>
                  <td>{b ? `${b.title} · ${amt(b.allocationMinor, next.currency)}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs">
          {lineDiff(prev.terms, next.terms).map((l, i) => (
            <span
              key={i}
              className={
                l.kind === 'add'
                  ? 'block bg-green-500/15'
                  : l.kind === 'del'
                    ? 'block bg-red-500/15 line-through'
                    : 'block'
              }
            >
              <span aria-hidden>{l.kind === 'add' ? '+ ' : l.kind === 'del' ? '− ' : '  '}</span>
              <span className="sr-only">
                {l.kind === 'add' ? t('added') : l.kind === 'del' ? t('removed') : ''}
              </span>
              {l.text}
            </span>
          ))}
        </pre>
      </div>
    </details>
  );
}
