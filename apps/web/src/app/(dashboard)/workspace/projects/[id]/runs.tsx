import type { AssessmentService } from '@pipeline/domain';
import { getFormatter, getTranslations } from 'next-intl/server';

type Run = Awaited<ReturnType<AssessmentService['dashboard']>>['runs'][number];

/** Assessment history: when each check ran, what started it, and what it found. */
export async function Runs({ runs }: { runs: Run[] }) {
  const t = await getTranslations('Dashboard');
  const format = await getFormatter();
  const trigger = (k: string) => {
    const key = `triggers.${k.replace(/\./g, '_')}`;
    return t.has(key) ? t(key) : k.replace(/[._]/g, ' ');
  };
  return (
    <section aria-labelledby="runs-h" className="space-y-3">
      <h2 id="runs-h" className="text-lg font-semibold">
        {t('runs')}
      </h2>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="sr-only">{t('runsCaption')}</caption>
          <thead className="bg-card text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">
                {t('runDate')}
              </th>
              <th scope="col" className="px-4 font-medium">
                {t('runTrigger')}
              </th>
              <th scope="col" className="px-4 font-medium">
                {t('runStatus')}
              </th>
              <th scope="col" className="px-4 font-medium">
                {t('runReadiness')}
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {runs.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-4 py-2.5">
                  {format.dateTime(r.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                  {r.isCurrent && <span className="text-muted-foreground"> · {t('current')}</span>}
                </td>
                <td className="px-4">{trigger(r.trigger)}</td>
                <td className="px-4">{t(`runStatuses.${r.status}`)}</td>
                <td className="px-4">
                  {r.readiness != null ? (
                    t('runResult', { met: r.metCount ?? 0, readiness: r.readiness })
                  ) : (
                    <span className="text-muted-foreground">{t('noResult')}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
