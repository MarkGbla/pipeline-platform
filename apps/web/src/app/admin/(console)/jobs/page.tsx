import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../step-up';
import { JobActions } from './actions';

export default async function JobsPage() {
  const t = await getTranslations('Jobs');
  const format = await getFormatter();
  let d;
  try {
    d = await getContainer().services.jobMonitor.overview(await currentActor());
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required') return <StepUp />;
    if (e instanceof DomainError && e.kind === 'FORBIDDEN') notFound();
    throw e;
  }
  return (
    <main className="space-y-8">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <section aria-labelledby="backlog-h" className="space-y-2">
        <h2 id="backlog-h" className="text-lg font-semibold">
          {t('backlog')}
        </h2>
        {d.backlog.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noBacklog')}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-1">{t('type')}</th>
                <th>{t('count')}</th>
                <th>{t('oldest')}</th>
              </tr>
            </thead>
            <tbody>
              {d.backlog.map((b) => (
                <tr key={b.type} className="border-b">
                  <td className="py-1 font-mono text-xs">{b.type}</td>
                  <td>{b.count}</td>
                  <td>{b.oldest && format.relativeTime(b.oldest)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section aria-labelledby="failed-h" className="space-y-2">
        <h2 id="failed-h" className="text-lg font-semibold">
          {t('failed', { n: d.failed.length })}
        </h2>
        <ul className="space-y-2">
          {d.failed.map((j) => (
            <li key={j.id} className="space-y-1 rounded-md border p-2 text-sm">
              <p>
                <span className="font-mono text-xs">{j.name}</span> ·{' '}
                {format.dateTime(j.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
              <p className="break-words text-xs text-destructive">{j.error}</p>
              <JobActions id={j.id} />
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="ai-h" className="space-y-2">
        <h2 id="ai-h" className="text-lg font-semibold">
          {t('ai', { days: d.aiWindowDays })}
        </h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-1">{t('project')}</th>
              <th>{t('runs')}</th>
              <th>{t('tokensIn')}</th>
              <th>{t('tokensOut')}</th>
            </tr>
          </thead>
          <tbody>
            {d.aiUsage.map((u) => (
              <tr key={u.projectId ?? 'platform'} className="border-b">
                <td className="py-1">{u.project}</td>
                <td>{format.number(u.runs)}</td>
                <td>{format.number(u.inputTokens)}</td>
                <td>{format.number(u.outputTokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
