import { DomainError, type ProjectState } from '@pipeline/domain';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../step-up';

const FILTERS: { key: string; states?: ProjectState[]; harmOnly?: boolean }[] = [
  { key: 'pending' },
  { key: 'review', states: ['UNDER_REVIEW'] },
  { key: 'harm', harmOnly: true },
  { key: 'approved', states: ['APPROVED', 'SUSPENDED'] },
];

export default async function AdmissionsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const t = await getTranslations('Admin');
  const format = await getFormatter();
  const { f = 'pending' } = await searchParams;
  const filter = FILTERS.find((x) => x.key === f) ?? FILTERS[0]!;
  let rows;
  try {
    rows = await getContainer().services.admission.queue(await currentActor(), filter);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required') return <StepUp />;
    if (e instanceof DomainError && e.kind === 'FORBIDDEN') notFound();
    throw e;
  }
  return (
    <main>
      <h1 className="text-2xl font-semibold">{t('queueTitle')}</h1>
      <ul className="mt-4 flex gap-2 text-sm" aria-label={t('filters')}>
        {FILTERS.map((x) => (
          <li key={x.key}>
            <Link
              href={`?f=${x.key}`}
              aria-current={x.key === filter.key ? 'page' : undefined}
              className="rounded-md border px-2 py-1 aria-[current=page]:bg-muted aria-[current=page]:font-medium"
            >
              {t(`filter.${x.key}`)}
            </Link>
          </li>
        ))}
      </ul>
      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">{t('queueEmpty')}</p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead className="border-b text-muted-foreground">
            <tr>
              <th className="py-2 font-medium">{t('colProject')}</th>
              <th className="font-medium">{t('colState')}</th>
              <th className="font-medium">{t('colScreening')}</th>
              <th className="font-medium">{t('colSubmitted')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const s = p.screeningReports[0];
              return (
                <tr key={p.id} className="border-b">
                  <td className="py-2">
                    <Link href={`/admin/admissions/${p.id}`} className="font-medium hover:underline">
                      {p.name}
                    </Link>
                  </td>
                  <td>{t(`state.${p.state}`)}</td>
                  <td>
                    {s ? t(`screening.${s.status}`) : '—'}
                    {s?.harmConcern && (
                      <span className="ml-2 font-medium text-destructive">{t('harmFlag')}</span>
                    )}
                  </td>
                  <td>{p.submittedAt ? format.relativeTime(p.submittedAt) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </main>
  );
}
