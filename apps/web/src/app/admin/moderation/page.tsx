import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../step-up';
import { AppealDecision, ReportDecision } from './forms';

export default async function ModerationPage() {
  const t = await getTranslations('Moderation');
  const format = await getFormatter();
  let data;
  try {
    data = await getContainer().services.moderation.queue(await currentActor());
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required') return <StepUp />;
    if (e instanceof DomainError && e.kind === 'FORBIDDEN') notFound();
    throw e;
  }
  return (
    <main className="space-y-8">
      <section aria-labelledby="reports-h" className="space-y-3">
        <h1 id="reports-h" className="text-2xl font-semibold">
          {t('reports', { n: data.reports.length })}
        </h1>
        {data.reports.length === 0 && <p className="text-sm text-muted-foreground">{t('none')}</p>}
        <ul className="space-y-3">
          {data.reports.map((r) => (
            <li key={r.id} className="space-y-1 rounded-md border p-3 text-sm">
              <p>
                <span className="font-medium">{r.target}</span> · {t(`target.${r.targetType}`)} ·{' '}
                {t(`reasons.${r.reason}`)} · {format.dateTime(r.createdAt, { dateStyle: 'medium' })}
              </p>
              {r.details && <p className="whitespace-pre-wrap text-muted-foreground">{r.details}</p>}
              <ReportDecision id={r.id} targetType={r.targetType} />
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="appeals-h" className="space-y-3">
        <h2 id="appeals-h" className="text-xl font-semibold">
          {t('appeals', { n: data.appeals.length })}
        </h2>
        <ul className="space-y-3">
          {data.appeals.map((a) => (
            <li key={a.id} className="space-y-1 rounded-md border p-3 text-sm">
              <p className="font-medium">
                {t(`action.${a.action.action}`)}: {a.action.reason}
              </p>
              <p className="whitespace-pre-wrap">{a.text}</p>
              <AppealDecision id={a.id} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
