import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../step-up';
import { Decide } from './decide';

export default async function VerificationsPage() {
  const t = await getTranslations('OrgVerification');
  const format = await getFormatter();
  let rows;
  try {
    rows = await getContainer().services.orgVerification.queue(await currentActor());
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required') return <StepUp />;
    if (e instanceof DomainError && e.kind === 'FORBIDDEN') notFound();
    throw e;
  }
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">{t('queue', { n: rows.length })}</h1>
      <ul className="space-y-3">
        {rows.map((v) => (
          <li key={v.id} className="space-y-1 rounded-md border p-3 text-sm">
            <p className="font-medium">
              {v.org.name} ({v.org.type}) · {format.dateTime(v.createdAt, { dateStyle: 'medium' })}
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3">
              <dt>{t('fields.legalName')}</dt>
              <dd>{v.legalName}</dd>
              <dt>{t('fields.registrationCountry')}</dt>
              <dd>
                {v.registrationCountry} {v.registrationNumber}
              </dd>
              <dt>{t('fields.website')}</dt>
              <dd>{v.website}</dd>
              <dt>{t('fields.officialEmail')}</dt>
              <dd>
                {v.officialEmail} · {v.emailVerifiedAt ? t('emailConfirmed') : t('emailUnconfirmed')}
              </dd>
              <dt>{t('fields.contactName')}</dt>
              <dd>{v.contactName}</dd>
              <dt>{t('fields.documents')}</dt>
              <dd>
                {v.documents.map((d) => (
                  <a
                    key={d}
                    href={d}
                    rel="noopener noreferrer nofollow"
                    target="_blank"
                    className="block break-all underline"
                  >
                    {d}
                  </a>
                ))}
              </dd>
            </dl>
            <Decide id={v.id} canVerify={!!v.emailVerifiedAt} />
          </li>
        ))}
      </ul>
    </main>
  );
}
