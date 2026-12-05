import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AdminPage, Empty, guarded, Panel, Pill, STEP_UP, StepUpPage } from '../ui';
import { AppealDecision, ReportDecision } from './forms';

export default async function ModerationPage() {
  const t = await getTranslations('Moderation');
  const tp = await getTranslations('AdminPages');
  const title = (await getTranslations('AdminShell'))('moderation');
  const format = await getFormatter();
  const data = await guarded(async () => getContainer().services.moderation.queue(await currentActor()));
  if (data === STEP_UP) return <StepUpPage title={title} lede={tp('moderationLede')} />;

  return (
    <AdminPage title={title} lede={tp('moderationLede')}>
      <section aria-labelledby="reports-h" className="space-y-4">
        <h2 id="reports-h" className="text-lg font-medium">
          {t('reports', { n: data.reports.length })}
        </h2>
        {data.reports.length === 0 ? (
          <Empty>{t('none')}</Empty>
        ) : (
          <ul className="space-y-4">
            {data.reports.map((r) => (
              <li key={r.id}>
                <Panel
                  id={`r-${r.id}`}
                  title={r.target}
                  aside={
                    <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <Pill>{t(`target.${r.targetType}`)}</Pill>
                      <Pill tone="amber">{t(`reasons.${r.reason}`)}</Pill>
                      {tp('reportedOn', { date: format.dateTime(r.createdAt, { dateStyle: 'medium' }) })}
                    </span>
                  }
                >
                  <div className="grid gap-8 border-t border-border p-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
                    <p className="text-sm whitespace-pre-wrap text-muted-foreground">{r.details || '—'}</p>
                    <ReportDecision id={r.id} targetType={r.targetType} />
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="appeals-h" className="space-y-4">
        <h2 id="appeals-h" className="text-lg font-medium">
          {t('appeals', { n: data.appeals.length })}
        </h2>
        {data.appeals.length === 0 ? (
          <Empty>{tp('appealsEmpty')}</Empty>
        ) : (
          <ul className="space-y-4">
            {data.appeals.map((a) => (
              <li key={a.id}>
                <Panel id={`a-${a.id}`} title={t(`action.${a.action.action}`)}>
                  <div className="grid gap-8 border-t border-border p-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
                    <div className="space-y-3 text-sm">
                      <p className="text-muted-foreground">{a.action.reason}</p>
                      <p className="whitespace-pre-wrap">{a.text}</p>
                    </div>
                    <AppealDecision id={a.id} />
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminPage>
  );
}
