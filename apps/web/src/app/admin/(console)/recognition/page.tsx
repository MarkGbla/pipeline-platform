import { ExternalLink } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AdminPage, Empty, guarded, Panel, Pill, STEP_UP, StepUpPage } from '../ui';
import { VerifyRegistry } from './verify';

/** Owners who report DPG recognition. Open the registry entry by hand, then verify (P3.8). */
export default async function RecognitionPage() {
  const t = await getTranslations('Recognition');
  const tp = await getTranslations('AdminPages');
  const title = (await getTranslations('AdminShell'))('recognition');
  const rows = await guarded(async () =>
    getContainer().services.externalApplication.queue(await currentActor()),
  );
  if (rows === STEP_UP) return <StepUpPage title={title} lede={t('help')} />;

  return (
    <AdminPage
      title={title}
      lede={t('help')}
      meta={<Pill tone={rows.length ? 'lime' : 'neutral'}>{tp('waiting', { n: rows.length })}</Pill>}
    >
      {rows.length === 0 ? (
        <Empty>{tp('recognitionEmpty')}</Empty>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {rows.map((r) => (
            <li key={r.projectId}>
              <Panel id={`r-${r.projectId}`} title={r.project.name} className="h-full">
                <div className="space-y-5 border-t border-border p-6">
                  <div>
                    <p className="text-xs text-muted-foreground">{tp('registry')}</p>
                    {r.registryUrl ? (
                      <a
                        href={r.registryUrl}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="mt-1 inline-flex items-center gap-1 text-sm break-all text-primary hover:underline"
                      >
                        {r.registryUrl}
                        <ExternalLink aria-hidden className="size-3 shrink-0" />
                      </a>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">{tp('noRegistry')}</p>
                    )}
                  </div>
                  <VerifyRegistry projectId={r.projectId} url={r.registryUrl ?? ''} />
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
