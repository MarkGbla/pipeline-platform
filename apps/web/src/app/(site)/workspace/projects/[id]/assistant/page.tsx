import { DomainError } from '@pipeline/domain';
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
    <div className="max-w-3xl space-y-4">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold">{t('title')}</h2>
        <p className="max-w-[70ch] text-sm text-muted-foreground">{t('disclaimer')}</p>
      </header>
      <Chat projectId={id} messages={JSON.parse(JSON.stringify(data.messages))} />
    </div>
  );
}
