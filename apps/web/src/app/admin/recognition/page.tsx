import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../step-up';
import { VerifyRegistry } from './verify';

/** Owners who report DPG recognition. Open the registry entry by hand, then verify (P3.8). */
export default async function RecognitionPage() {
  const t = await getTranslations('Recognition');
  let rows;
  try {
    rows = await getContainer().services.externalApplication.queue(await currentActor());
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
          <li key={r.projectId} className="space-y-1 rounded-md border p-3 text-sm">
            <p className="font-medium">{r.project.name}</p>
            {r.registryUrl && (
              <a
                href={r.registryUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="block break-all underline"
              >
                {r.registryUrl}
              </a>
            )}
            <VerifyRegistry projectId={r.projectId} url={r.registryUrl ?? ''} />
          </li>
        ))}
      </ul>
    </main>
  );
}
