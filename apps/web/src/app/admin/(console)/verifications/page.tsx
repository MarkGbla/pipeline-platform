import { CircleCheck, CircleDashed, ExternalLink } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AdminPage, Empty, Facts, guarded, Panel, Pill, STEP_UP, StepUpPage } from '../ui';
import { Decide } from './decide';

export default async function VerificationsPage() {
  const t = await getTranslations('OrgVerification');
  const tp = await getTranslations('AdminPages');
  const title = (await getTranslations('AdminShell'))('verifications');
  const format = await getFormatter();
  const rows = await guarded(async () => getContainer().services.orgVerification.queue(await currentActor()));
  if (rows === STEP_UP) return <StepUpPage title={title} lede={tp('verificationsLede')} />;

  return (
    <AdminPage
      title={title}
      lede={tp('verificationsLede')}
      meta={<Pill tone={rows.length ? 'lime' : 'neutral'}>{tp('waiting', { n: rows.length })}</Pill>}
    >
      {rows.length === 0 ? (
        <Empty>{tp('verificationsEmpty')}</Empty>
      ) : (
        <ul className="space-y-4">
          {rows.map((v) => (
            <li key={v.id}>
              <Panel
                id={`v-${v.id}`}
                title={v.org.name}
                aside={
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Pill>{v.org.type}</Pill>
                    {tp('submitted', { date: format.dateTime(v.createdAt, { dateStyle: 'medium' }) })}
                  </span>
                }
              >
                <div className="grid gap-8 border-t border-border p-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                  <Facts
                    items={[
                      [t('fields.legalName'), v.legalName],
                      [
                        t('fields.registrationCountry'),
                        [v.registrationCountry, v.registrationNumber].filter(Boolean).join(' '),
                      ],
                      [t('fields.website'), v.website],
                      [
                        t('fields.officialEmail'),
                        <span key="e" className="flex flex-wrap items-center gap-2">
                          {v.officialEmail}
                          {v.emailVerifiedAt ? (
                            <Pill tone="lime">
                              <CircleCheck aria-hidden className="size-3" />
                              {t('emailConfirmed')}
                            </Pill>
                          ) : (
                            <Pill tone="amber">
                              <CircleDashed aria-hidden className="size-3" />
                              {t('emailUnconfirmed')}
                            </Pill>
                          )}
                        </span>,
                      ],
                      [t('fields.contactName'), v.contactName],
                      [
                        t('fields.documents'),
                        v.documents.length > 0 && (
                          <span key="d" className="flex flex-col gap-1">
                            {v.documents.map((d) => (
                              <a
                                key={d}
                                href={d}
                                rel="noopener noreferrer nofollow"
                                target="_blank"
                                className="inline-flex items-center gap-1 break-all text-primary hover:underline"
                              >
                                {d}
                                <ExternalLink aria-hidden className="size-3 shrink-0" />
                              </a>
                            ))}
                          </span>
                        ),
                      ],
                    ]}
                  />
                  <Decide id={v.id} canVerify={!!v.emailVerifiedAt} />
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
