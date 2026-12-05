import { fromMinor, type Currency } from '@pipeline/contracts';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

type Row = {
  id: string;
  state: string;
  currency: string | null;
  proposedTotalMinor: string | null;
  funder?: string;
  project?: { name: string };
};

export async function FundingList({ rows }: { rows: Row[] }) {
  if (!rows.length) return null;
  const t = await getTranslations('Funding');
  return (
    <section aria-labelledby="funding-h" className="space-y-2">
      <h2 id="funding-h" className="text-lg font-semibold">
        {t('listTitle')}
      </h2>
      <ul className="space-y-1 text-sm">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/workspace/funding/${r.id}`} className="underline">
              {r.funder ?? r.project?.name}
            </Link>{' '}
            · {t(`state.${r.state}`)}
            {r.currency &&
              r.proposedTotalMinor &&
              ` · ${fromMinor(r.proposedTotalMinor, r.currency as Currency)} ${r.currency}`}
          </li>
        ))}
      </ul>
    </section>
  );
}
