import { DomainError } from '@pipeline/domain';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { QuestionCard, Refresh } from './question';

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}/application`);
  const t = await getTranslations('Application');
  let data;
  try {
    data = await getContainer().services.application.get(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  const { check } = data;
  const asked = data.questions.filter((q) => q.asked);
  const textOf = new Map(data.questions.map((q) => [q.id, q.text]));
  const kinds = ['missing_required', 'invalid', 'suggestion_pending', 'unconfirmed'] as const;
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <Link href={`/workspace/projects/${id}`} className="text-sm underline">
        {t('back')}
      </Link>
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="text-sm text-muted-foreground">{t('intro', { version: data.formVersion })}</p>

      <section aria-labelledby="chk-h" className="space-y-2 rounded-md border p-4 text-sm">
        <h2 id="chk-h" className="font-semibold">
          {t('checklist')}
        </h2>
        <p>{t('required', { done: check.requiredAnswered, total: check.requiredTotal })}</p>
        <p>{t('confirmed', { done: check.confirmed, total: check.asked })}</p>
        <p role="status" className="font-medium">
          {check.complete ? t('complete') : t('incomplete')}
        </p>
        {kinds.map((k) => {
          const list = check.issues.filter((i) => i.kind === k);
          return list.length ? (
            <details key={k}>
              <summary className="cursor-pointer">{t(`issue.${k}`, { n: list.length })}</summary>
              <ul className="list-disc pl-5">
                {list.map((i) => (
                  <li key={i.questionId}>
                    <a href={`#q-${i.questionId}`} className="underline">
                      {textOf.get(i.questionId)}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          ) : null;
        })}
        <Refresh projectId={id} />
      </section>

      <ol className="space-y-4">
        {asked.map((q) => (
          <QuestionCard key={q.id} projectId={id} q={JSON.parse(JSON.stringify(q))} />
        ))}
      </ol>
    </main>
  );
}
