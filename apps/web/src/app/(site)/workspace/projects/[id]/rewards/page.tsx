import { fromMinor, type Currency } from '@pipeline/contracts';
import { DomainError } from '@pipeline/domain';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { Budget, CommitmentActions, ProposeReward } from './forms';

export default async function RewardsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/projects/${id}/rewards`);
  const t = await getTranslations('Rewards');
  const s = getContainer().services;
  let data;
  try {
    data = await s.rewards.overview(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
  const [{ tasks }, proposals] = await Promise.all([
    s.tasks.list(actor, id),
    s.funding.listForProject(actor, id),
  ]);
  const milestones = (
    await Promise.all(
      proposals
        .filter((p) => p.state === 'ACTIVE')
        .map((p) => s.milestones.list(actor, p.id).catch(() => [])),
    )
  )
    .flat()
    .map((m) => ({ id: m.id, title: m.title, currency: m.currency }));
  const open = tasks
    .filter((x) => x.state !== 'CLOSED' && x.state !== 'ACCEPTED' && x.state !== 'PROPOSED')
    .map((x) => ({ id: x.id, title: x.title }));
  const titleOf = (taskId: string) => tasks.find((x) => x.id === taskId)?.title ?? taskId;
  const sp = data.sponsorship;
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <Link href={`/workspace/projects/${id}`} className="text-sm underline">
        {t('back')}
      </Link>
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="text-sm text-muted-foreground">{t('label')}</p>

      <section aria-labelledby="sp-h" className="space-y-2 rounded-md border p-4 text-sm">
        <h2 id="sp-h" className="font-semibold">
          {t('sponsorship')}
        </h2>
        {sp.enabled ? (
          <>
            <p>
              {sp.budgetMinor && sp.currency
                ? t('budgetUsed', {
                    used: fromMinor(sp.committedMinor, sp.currency as Currency),
                    budget: fromMinor(sp.budgetMinor, sp.currency as Currency),
                    currency: sp.currency,
                  })
                : t('noBudget')}
            </p>
            <Budget projectId={id} currency={sp.currency} />
          </>
        ) : (
          <p className="text-muted-foreground">{t('sponsorshipOff')}</p>
        )}
      </section>

      <ProposeReward
        tasks={open}
        milestones={milestones}
        sponsorship={sp.enabled}
        sponsorCurrency={sp.currency}
      />

      <section aria-labelledby="c-h" className="space-y-2">
        <h2 id="c-h" className="text-lg font-semibold">
          {t('commitments')}
        </h2>
        {data.commitments.length === 0 && <p className="text-sm text-muted-foreground">{t('none')}</p>}
        <ul className="space-y-2">
          {data.commitments.map((c) => (
            <li key={c.id} className="space-y-1 rounded-md border p-3 text-sm">
              <p className="font-medium">
                {titleOf(c.taskId)} · {fromMinor(c.amountMinor, c.currency as Currency)} {c.currency}
              </p>
              <p>
                {t(`state.${c.state}`)} · {t(`source.${c.source}`)}
                {c.note && ` · ${c.note}`}
              </p>
              <p className="text-xs text-muted-foreground">{c.label}</p>
              <CommitmentActions id={c.id} state={c.state} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
