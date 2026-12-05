import { fromMinor, type Currency } from '@pipeline/contracts';
import { DomainError } from '@pipeline/domain';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { VersionDiff } from './diff';
import { Decisions, Editor } from './forms';
import { Milestones } from './milestones';

export default async function FundingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/funding/${id}`);
  const t = await getTranslations('Funding');
  const format = await getFormatter();
  let f;
  try {
    f = await getContainer().services.funding.get(actor, id);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'funding.not_found') notFound();
    throw e;
  }
  const latest = f.agreements[0];
  const milestones = ['ACTIVE', 'COMPLETED'].includes(f.state)
    ? await getContainer().services.milestones.list(actor, id)
    : [];
  const open = ['INTEREST', 'PROPOSED', 'NEGOTIATING', 'AGREED', 'ACTIVE'].includes(f.state);
  const amount = (minor: string, c: string) => `${fromMinor(minor, c as Currency)} ${c}`;
  return (
    <main id="main" className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">{t(`state.${f.state}`)}</p>
        <h1 className="text-2xl font-semibold">
          {f.funderOrg.name} →{' '}
          <Link href={`/projects/${f.project.slug}`} className="underline">
            {f.project.name}
          </Link>
        </h1>
        <p role="note" className="rounded-md border border-amber-500/50 bg-amber-500/10 p-2 text-sm">
          {t('notPayment')}
        </p>
        {f.notes && <p className="whitespace-pre-wrap text-sm">{f.notes}</p>}
        {f.cancelReason && <p className="text-sm">{t('cancelled', { reason: f.cancelReason })}</p>}
      </header>

      {milestones.length > 0 && f.you && (
        <Milestones
          milestones={JSON.parse(JSON.stringify(milestones))}
          you={f.you}
          active={f.state === 'ACTIVE'}
        />
      )}

      {f.agreements.slice(0, -1).map((a, i) => (
        <VersionDiff key={`d${a.id}`} prev={f.agreements[i + 1]!} next={a} />
      ))}

      {f.agreements.map((a) => (
        <section key={a.id} aria-labelledby={`v${a.version}`} className="space-y-2 rounded-md border p-4">
          <h2 id={`v${a.version}`} className="font-semibold">
            {t('version', { v: a.version })}
            {a.id === f.activeAgreementId && (
              <span className="ml-2 rounded border px-1.5 text-xs">{t('active')}</span>
            )}
            {a === latest && a.id !== f.activeAgreementId && (
              <span className="ml-2 rounded border px-1.5 text-xs">{t('latest')}</span>
            )}
          </h2>
          <p className="text-xs text-muted-foreground">
            {format.dateTime(new Date(a.createdAt), { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
            {t('hash')} <code>{a.contentHash.slice(0, 12)}</code>
          </p>
          <p className="text-sm font-medium">{t('total', { amount: amount(a.totalMinor, a.currency) })}</p>
          <p className="whitespace-pre-wrap text-sm">{a.terms}</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {a.milestones.map((m, i) => (
              <li key={i}>
                <span className="font-medium">{m.title}</span> · {amount(m.allocationMinor, a.currency)}
                {m.public && <span className="text-xs text-muted-foreground"> · {t('publicMilestone')}</span>}
                <ul className="list-disc pl-5 text-muted-foreground">
                  {m.acceptanceCriteria.map((c, j) => (
                    <li key={j}>{c}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="text-xs">
            {t('approvals')}:{' '}
            {a.approvals.length ? a.approvals.map((x) => t(`party.${x.party}`)).join(', ') : t('none')}
          </p>
        </section>
      ))}

      {open && f.you && (
        <>
          <Decisions
            id={id}
            you={f.you}
            latest={
              latest
                ? {
                    version: latest.version,
                    contentHash: latest.contentHash,
                    approvals: latest.approvals.map((a) => a.party),
                  }
                : null
            }
            canActivate={!!latest && latest.approvals.length === 2 && latest.id !== f.activeAgreementId}
          />
          {(f.state === 'INTEREST' ? !!f.you.funder : true) && (
            <Editor
              id={id}
              mode={f.state === 'INTEREST' ? 'propose' : 'revise'}
              initial={
                latest
                  ? {
                      terms: latest.terms,
                      currency: latest.currency,
                      totalMinor: latest.totalMinor,
                      milestones: latest.milestones.map((m) => ({ ...m })),
                    }
                  : null
              }
            />
          )}
        </>
      )}
    </main>
  );
}
