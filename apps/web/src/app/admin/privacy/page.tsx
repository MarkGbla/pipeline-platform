import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../step-up';
import { HandleRequest } from './handle';

/** Data-subject requests, oldest due first (P4.3). */
export default async function PrivacyQueuePage() {
  const t = await getTranslations('PrivacyQueue');
  let rows;
  try {
    rows = await getContainer().services.privacy.queue(await currentActor());
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required') return <StepUp />;
    if (e instanceof DomainError && e.kind === 'FORBIDDEN') notFound();
    throw e;
  }
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">{t('queue', { n: rows.length })}</h1>
      <p className="text-sm text-muted-foreground">{t('help')}</p>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} className="space-y-1 rounded-md border p-3 text-sm">
            <p className="font-medium">
              {t(`type.${r.type}`)} · {t(`status.${r.status}`)} · {t('user', { id: r.userId.slice(0, 8) })}
            </p>
            <p className={r.overdue ? 'font-medium text-destructive' : 'text-muted-foreground'}>
              {r.overdue ? t('overdue') : t('due', { date: r.dueAt?.toISOString().slice(0, 10) ?? '—' })}
            </p>
            {r.note && <p className="whitespace-pre-wrap">{r.note}</p>}
            <HandleRequest id={r.id} type={r.type} status={r.status} />
          </li>
        ))}
      </ul>
    </main>
  );
}
