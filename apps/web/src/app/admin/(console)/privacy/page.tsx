import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AdminPage, Empty, guarded, Panel, Pill, STEP_UP, StepUpPage } from '../ui';
import { HandleRequest } from './handle';

/** Data-subject requests, oldest due first (P4.3). */
export default async function PrivacyQueuePage() {
  const t = await getTranslations('PrivacyQueue');
  const tp = await getTranslations('AdminPages');
  const title = (await getTranslations('AdminShell'))('privacy');
  const format = await getFormatter();
  const rows = await guarded(async () => getContainer().services.privacy.queue(await currentActor()));
  if (rows === STEP_UP) return <StepUpPage title={title} lede={t('help')} />;

  return (
    <AdminPage
      title={title}
      lede={t('help')}
      meta={<Pill tone={rows.length ? 'lime' : 'neutral'}>{t('queue', { n: rows.length })}</Pill>}
    >
      {rows.length === 0 ? (
        <Empty>{tp('privacyEmpty')}</Empty>
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => (
            <li key={r.id}>
              <Panel
                id={`p-${r.id}`}
                title={t(`type.${r.type}`)}
                aside={
                  <span className="flex flex-wrap items-center gap-2 text-sm">
                    <Pill>{t(`status.${r.status}`)}</Pill>
                    {r.overdue ? (
                      <Pill tone="danger">{t('overdue')}</Pill>
                    ) : (
                      r.dueAt && (
                        <span className="text-muted-foreground">
                          {t('due', { date: format.dateTime(r.dueAt, { dateStyle: 'medium' }) })}
                        </span>
                      )
                    )}
                  </span>
                }
              >
                <div className="grid gap-8 border-t border-border p-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
                  <div className="space-y-2 text-sm">
                    <p className="text-muted-foreground">{t('user', { id: r.userId.slice(0, 8) })}</p>
                    {r.note && <p className="whitespace-pre-wrap">{r.note}</p>}
                  </div>
                  <HandleRequest id={r.id} type={r.type} status={r.status} />
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
