'use client';

import { fromMinor, toMinor, type Currency } from '@pipeline/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

type Review = {
  recommendation: string;
  rationale: string;
  criteria: { criterion: string; met: string; note: string }[];
};
type M = {
  id: string;
  title: string;
  state: string;
  paymentStatus: string;
  allocationMinor: string;
  currency: string;
  acceptanceCriteria: string[];
  evidence: { id: string; note: string; links: string[]; aiReview: Review | null; createdAt: string }[];
  reviews: { decision: string; rationale: string; createdAt: string }[];
  disbursements: {
    id: string;
    amountMinor: string;
    paidOn: string;
    reference: string;
    state: string;
    responseNote: string | null;
  }[];
};
type You = { funder: string | null; funderApprover: boolean; owner: string | null; ownerApprover: boolean };
const input = 'w-full rounded-md border bg-background px-2 py-1';

export function Milestones({ milestones, you, active }: { milestones: M[]; you: You; active: boolean }) {
  const t = useTranslations('Milestones');
  return (
    <section aria-labelledby="ms-h" className="space-y-3">
      <h2 id="ms-h" className="text-lg font-semibold">
        {t('title')}
      </h2>
      <p className="text-xs text-muted-foreground">{t('help')}</p>
      <ol className="space-y-3">
        {milestones.map((m) => (
          <li key={m.id} className="space-y-2 rounded-md border p-3 text-sm">
            <p className="font-medium">
              {m.title} · {fromMinor(m.allocationMinor, m.currency as Currency)} {m.currency}
            </p>
            <p>
              {t(`state.${m.state}`)} · {t(`payment.${m.paymentStatus}`)}
            </p>
            <ul className="list-disc pl-5 text-muted-foreground">
              {m.acceptanceCriteria.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
            {m.evidence[0] && <Evidence e={m.evidence[0]} />}
            {m.reviews[0] && (
              <p className="text-xs">
                {t(`decision.${m.reviews[0].decision}`)}: {m.reviews[0].rationale}
              </p>
            )}
            {active && <Actions m={m} you={you} />}
            <Payments m={m} you={you} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Evidence({ e }: { e: M['evidence'][number] }) {
  const t = useTranslations('Milestones');
  return (
    <div className="space-y-1 rounded bg-muted/40 p-2">
      <p className="whitespace-pre-wrap">{e.note}</p>
      {e.links.map((l) => (
        <a
          key={l}
          href={l}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="block break-all text-xs underline"
        >
          {l}
        </a>
      ))}
      {e.aiReview && (
        <div className="space-y-1 border-t pt-1 text-xs">
          <p>
            <span className="rounded border px-1">{t('aiLabel')}</span>{' '}
            {t(`rec.${e.aiReview.recommendation}`)}: {e.aiReview.rationale}
          </p>
          <ul className="pl-4">
            {e.aiReview.criteria.map((c, i) => (
              <li key={i}>
                {t(`met.${c.met}`)} · {c.criterion} {c.note && `(${c.note})`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Actions({ m, you }: { m: M; you: You }) {
  const t = useTranslations('Milestones');
  const { run, busy, error } = useAction();
  const [note, setNote] = useState('');
  const [links, setLinks] = useState('');
  const [rationale, setRationale] = useState('');
  return (
    <div className="space-y-2">
      {you.owner && m.state === 'PLANNED' && (
        <Button
          size="sm"
          disabled={busy}
          onClick={() => run(() => api(`/api/v1/milestones/${m.id}/start`, { method: 'POST' }))}
        >
          {t('start')}
        </Button>
      )}
      {you.owner && (m.state === 'IN_PROGRESS' || m.state === 'CHANGES_REQUESTED') && (
        <form
          className="space-y-1"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() =>
              api(`/api/v1/milestones/${m.id}/evidence`, {
                method: 'POST',
                body: { note, links: links.split(/\s+/).filter(Boolean), contributionIds: [] },
              }),
            );
          }}
        >
          <label className="block">
            {t('evidenceNote')}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={input} />
          </label>
          <label className="block">
            {t('evidenceLinks')}
            <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={2} className={input} />
          </label>
          <Button size="sm" type="submit" disabled={busy}>
            {t('submit')}
          </Button>
        </form>
      )}
      {m.state === 'EVIDENCE_SUBMITTED' && <p className="text-xs text-muted-foreground">{t('preparing')}</p>}
      {you.funderApprover && m.state === 'UNDER_REVIEW' && (
        <div className="space-y-1">
          <label className="block">
            {t('rationale')}
            <textarea
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              rows={2}
              className={input}
            />
          </label>
          <div className="flex gap-2">
            {(['APPROVED', 'CHANGES_REQUESTED'] as const).map((decision) => (
              <Button
                key={decision}
                size="sm"
                variant={decision === 'APPROVED' ? 'default' : 'outline'}
                disabled={busy || rationale.trim().length < 10}
                onClick={() =>
                  run(() =>
                    api(`/api/v1/milestones/${m.id}/review`, {
                      method: 'POST',
                      body: { decision, rationale },
                    }),
                  )
                }
              >
                {t(`do.${decision}`)}
              </Button>
            ))}
          </div>
        </div>
      )}
      <FormError code={error} />
    </div>
  );
}

function Payments({ m, you }: { m: M; you: You }) {
  const t = useTranslations('Milestones');
  const { run, busy, error } = useAction();
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const minor = toMinor(amount, m.currency as Currency);
  return (
    <div className="space-y-1 border-t pt-2">
      <p className="text-xs font-medium">{t('payments')}</p>
      {m.disbursements.map((d) => (
        <div key={d.id} className="text-xs">
          {fromMinor(d.amountMinor, m.currency as Currency)} {m.currency} · {d.paidOn.slice(0, 10)} ·{' '}
          {d.reference} · {t(`payment.${d.state}`)}
          {d.responseNote && ` (${d.responseNote})`}
          {you.ownerApprover && d.state === 'RECORDED' && (
            <span className="ml-2 inline-flex items-center gap-1">
              <input
                aria-label={t('disputeNote')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('disputeNote')}
                className="rounded border px-1"
              />
              <Button
                size="xs"
                disabled={busy}
                onClick={() =>
                  run(() =>
                    api(`/api/v1/disbursements/${d.id}/response`, {
                      method: 'POST',
                      body: { confirm: true },
                    }),
                  )
                }
              >
                {t('confirm')}
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={busy || !note.trim()}
                onClick={() =>
                  run(() =>
                    api(`/api/v1/disbursements/${d.id}/response`, {
                      method: 'POST',
                      body: { confirm: false, note },
                    }),
                  )
                }
              >
                {t('dispute')}
              </Button>
            </span>
          )}
        </div>
      ))}
      {you.funder && (
        <form
          className="flex flex-wrap items-end gap-2 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            if (minor)
              void run(() =>
                api(`/api/v1/milestones/${m.id}/disbursements`, {
                  method: 'POST',
                  body: { amountMinor: minor, paidOn, reference },
                }),
              );
          }}
        >
          <label>
            {t('amount', { currency: m.currency })}
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={input}
            />
          </label>
          <label>
            {t('paidOn')}
            <input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={input} />
          </label>
          <label>
            {t('reference')}
            <input value={reference} onChange={(e) => setReference(e.target.value)} className={input} />
          </label>
          <Button size="xs" type="submit" disabled={busy || !minor || !paidOn || !reference.trim()}>
            {t('record')}
          </Button>
        </form>
      )}
      <FormError code={error} />
    </div>
  );
}
