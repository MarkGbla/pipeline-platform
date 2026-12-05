import { DomainError } from '@pipeline/domain';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { Chat } from './chat';

export default async function AssistantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}/assistant`);
  const t = await getTranslations('Assistant');
  let data;
  try {
    data = await getContainer().services.assistant.thread(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-4 px-6 py-10">
      <Link href={`/workspace/projects/${id}`} className="text-sm underline">
        {t('back')}
      </Link>
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="text-sm text-muted-foreground">{t('disclaimer')}</p>
      <Chat projectId={id} messages={JSON.parse(JSON.stringify(data.messages))} />
    </main>
  );
}
