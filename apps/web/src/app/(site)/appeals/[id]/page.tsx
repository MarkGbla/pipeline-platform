import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AppealForm } from './form';
import { PRIVATE } from '@/lib/seo';

export const metadata = PRIVATE;

export default async function AppealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/appeals/${id}`);
  const t = await getTranslations('Appeal');
  let a;
  try {
    a = await getContainer().services.moderation.action(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'moderation.not_found') notFound();
    throw e;
  }
  return (
    <main id="main" className="mx-auto max-w-2xl space-y-4 px-6 py-10">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p>{t(`action.${a.action}`)}</p>
      <p className="rounded-md border p-3 text-sm">
        <span className="font-medium">{t('reason')}: </span>
        {a.reason}
      </p>
      {a.reversedAt ? (
        <p>{t('reversed')}</p>
      ) : a.appeal ? (
        <p>
          {t(`status.${a.appeal.status}`)}
          {a.appeal.note && <span className="block text-sm text-muted-foreground">{a.appeal.note}</span>}
        </p>
      ) : (
        <AppealForm actionId={id} />
      )}
      <p className="text-sm">
        <a href="/guidelines" className="underline">
          {t('policy')}
        </a>
      </p>
    </main>
  );
}
