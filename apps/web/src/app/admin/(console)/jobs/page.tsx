import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AdminPage, Empty, guarded, Panel, Pill, STEP_UP, StepUpPage, tbl } from '../ui';
import { JobActions } from './actions';

export default async function JobsPage() {
  const t = await getTranslations('Jobs');
  const tp = await getTranslations('AdminPages');
  const title = (await getTranslations('AdminShell'))('jobs');
  const format = await getFormatter();
  const d = await guarded(async () => getContainer().services.jobMonitor.overview(await currentActor()));
  if (d === STEP_UP) return <StepUpPage title={title} lede={tp('jobsLede')} />;
  const waiting = d.backlog.reduce((a, b) => a + b.count, 0);

  return (
    <AdminPage title={title} lede={tp('jobsLede')}>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Panel
          id="backlog-h"
          title={t('backlog')}
          aside={<Pill tone={waiting ? 'amber' : 'neutral'}>{tp('waiting', { n: waiting })}</Pill>}
        >
          {d.backlog.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">{t('noBacklog')}</p>
          ) : (
            <table className={tbl.table}>
              <thead className={tbl.head}>
                <tr className={`${tbl.headRow} border-t`}>
                  <th className={tbl.th}>{t('type')}</th>
                  <th className={`${tbl.th} text-right`}>{t('count')}</th>
                  <th className={`${tbl.th} text-right`}>{t('oldest')}</th>
                </tr>
              </thead>
              <tbody className={tbl.body}>
                {d.backlog.map((b) => (
                  <tr key={b.type} className={tbl.row}>
                    <td className={tbl.td}>
                      <code className="text-xs">{b.type}</code>
                    </td>
                    <td className={`${tbl.td} text-right`}>{format.number(b.count)}</td>
                    <td className={`${tbl.td} text-right text-muted-foreground`}>
                      {b.oldest && format.relativeTime(b.oldest)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        <Panel id="ai-h" title={t('ai', { days: d.aiWindowDays })}>
          {d.aiUsage.length === 0 ? (
            <p className="px-6 pb-6 text-sm text-muted-foreground">{tp('aiEmpty')}</p>
          ) : (
            <div
              className="overflow-x-auto"
              tabIndex={0}
              role="region"
              aria-label={t('ai', { days: d.aiWindowDays })}
            >
              <table className={`${tbl.table} min-w-[28rem]`}>
                <thead className={tbl.head}>
                  <tr className={`${tbl.headRow} border-t`}>
                    <th className={tbl.th}>{t('project')}</th>
                    <th className={`${tbl.th} text-right`}>{t('runs')}</th>
                    <th className={`${tbl.th} text-right`}>{t('tokensIn')}</th>
                    <th className={`${tbl.th} text-right`}>{t('tokensOut')}</th>
                  </tr>
                </thead>
                <tbody className={tbl.body}>
                  {d.aiUsage.map((u) => (
                    <tr key={u.projectId ?? 'platform'} className={tbl.row}>
                      <td className={tbl.td}>{u.project}</td>
                      <td className={`${tbl.td} text-right`}>{format.number(u.runs)}</td>
                      <td className={`${tbl.td} text-right`}>{format.number(u.inputTokens)}</td>
                      <td className={`${tbl.td} text-right`}>{format.number(u.outputTokens)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <section aria-labelledby="failed-h" className="space-y-4">
        <h2 id="failed-h" className="text-lg font-medium">
          {t('failed', { n: d.failed.length })}
        </h2>
        {d.failed.length === 0 ? (
          <Empty>{tp('failedEmpty')}</Empty>
        ) : (
          <Panel>
            <ul className="divide-y divide-border">
              {d.failed.map((j) => (
                <li key={j.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 px-6 py-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex flex-wrap items-baseline gap-x-3">
                      <code className="text-sm">{j.name}</code>
                      <span className="text-xs text-muted-foreground">
                        {format.dateTime(j.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}
                      </span>
                    </p>
                    <p className="text-xs break-words text-destructive">{j.error}</p>
                  </div>
                  <JobActions id={j.id} />
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </section>
    </AdminPage>
  );
}
