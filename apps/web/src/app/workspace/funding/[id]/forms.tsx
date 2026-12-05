'use client';

import { CURRENCIES, fromMinor, toMinor, type Currency } from '@pipeline/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

type M = {
  title: string;
  allocationMinor: string;
  deliverables: string[];
  acceptanceCriteria: string[];
  public?: boolean;
};
type Row = { title: string; amount: string; deliverables: string; criteria: string; public: boolean };
const lines = (s: string) =>
  s
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

export function Editor({
  id,
  mode,
  initial,
}: {
  id: string;
  mode: 'propose' | 'revise';
  initial: { terms: string; currency: string; totalMinor: string; milestones: M[] } | null;
}) {
  const t = useTranslations('Funding');
  const { run, busy, error, setError } = useAction();
  const cur0 = (initial?.currency ?? 'USD') as Currency;
  const [currency, setCurrency] = useState<Currency>(cur0);
  const [terms, setTerms] = useState(initial?.terms ?? '');
  const [total, setTotal] = useState(initial ? fromMinor(initial.totalMinor, cur0) : '');
  const [rows, setRows] = useState<Row[]>(
    initial?.milestones.map((m) => ({
      title: m.title,
      amount: fromMinor(m.allocationMinor, cur0),
      deliverables: m.deliverables.join('\n'),
      criteria: m.acceptanceCriteria.join('\n'),
      public: !!m.public,
    })) ?? [{ title: '', amount: '', deliverables: '', criteria: '', public: false }],
  );
  const totalMinor = toMinor(total, currency);
  const allocated = rows.reduce<bigint | null>((acc, r) => {
    const m = toMinor(r.amount, currency);
    return acc === null || m === null ? null : acc + BigInt(m);
  }, 0n);
  const balanced = totalMinor !== null && allocated !== null && BigInt(totalMinor) === allocated;
  const [drafting, setDrafting] = useState(false);
  const [aiDraft, setAiDraft] = useState<string | null>(null);
  /** Ask for a draft, poll until it's ready, then load it into the rows for editing. */
  async function draftMilestones() {
    if (!totalMinor) return setError('funding.total_positive');
    setDrafting(true);
    const started = await run(
      () =>
        api<{ draftId: string }>(`/api/v1/funding/${id}/draft`, {
          method: 'POST',
          body: { currency, totalMinor },
        }),
      {
        refresh: false,
      },
    );
    for (let i = 0; started && i < 60; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const d = await api<{ id: string; status: string; source: string; milestones: M[] | null } | null>(
        `/api/v1/funding/${id}/draft`,
      ).catch(() => null);
      if (d?.id === started.draftId && d.status === 'DONE' && d.milestones) {
        setRows(
          d.milestones.map((m) => ({
            title: m.title,
            amount: fromMinor(m.allocationMinor, currency),
            deliverables: m.deliverables.join('\n'),
            criteria: m.acceptanceCriteria.join('\n'),
            public: false,
          })),
        );
        setAiDraft(d.source);
        break;
      }
    }
    setDrafting(false);
  }
  const set = (i: number, patch: Partial<Row>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const input = 'w-full rounded-md border bg-background px-2 py-1';
  return (
    <form
      aria-labelledby="editor-h"
      className="space-y-3 rounded-md border p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!balanced || !totalMinor) return setError('funding.allocations_mismatch');
        void run(() =>
          api(`/api/v1/funding/${id}/${mode}`, {
            method: 'POST',
            body: {
              terms,
              currency,
              totalMinor,
              milestones: rows.map((r) => ({
                title: r.title,
                allocationMinor: toMinor(r.amount, currency),
                deliverables: lines(r.deliverables),
                acceptanceCriteria: lines(r.criteria),
                public: r.public,
              })),
            },
          }),
        );
      }}
    >
      <h2 id="editor-h" className="font-semibold">
        {t(mode === 'propose' ? 'proposeTitle' : 'reviseTitle')}
      </h2>
      <p className="text-xs text-muted-foreground">{t('reviseHelp')}</p>
      <div className="grid gap-2 sm:grid-cols-[8rem_1fr]">
        <label className="text-sm">
          {t('currency')}
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as Currency)}
            className={input}
          >
            {Object.keys(CURRENCIES).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          {t('totalLabel')}
          <input
            inputMode="decimal"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            className={input}
          />
        </label>
      </div>
      <label className="block text-sm">
        {t('terms')}
        <textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={4} className={input} />
      </label>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">{t('milestones')}</legend>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={drafting || !totalMinor}
            onClick={() => void draftMilestones()}
          >
            {drafting ? t('drafting') : t('draft')}
          </Button>
          {aiDraft && (
            <span className="rounded border px-1.5 text-xs">
              {t(aiDraft === 'AI' ? 'draftAi' : 'draftStandard')}
            </span>
          )}
        </div>
        {rows.map((r, i) => (
          <div key={i} className="grid gap-2 rounded-md border p-2 sm:grid-cols-2">
            <label className="text-sm">
              {t('mTitle')}
              <input value={r.title} onChange={(e) => set(i, { title: e.target.value })} className={input} />
            </label>
            <label className="text-sm">
              {t('mAmount', { currency })}
              <input
                inputMode="decimal"
                value={r.amount}
                onChange={(e) => set(i, { amount: e.target.value })}
                className={input}
              />
            </label>
            <label className="text-sm">
              {t('mDeliverables')}
              <textarea
                value={r.deliverables}
                onChange={(e) => set(i, { deliverables: e.target.value })}
                rows={2}
                className={input}
              />
            </label>
            <label className="text-sm">
              {t('mCriteria')}
              <textarea
                value={r.criteria}
                onChange={(e) => set(i, { criteria: e.target.value })}
                rows={2}
                className={input}
              />
            </label>
            <label className="text-sm">
              <input
                type="checkbox"
                checked={r.public}
                onChange={(e) => set(i, { public: e.target.checked })}
              />{' '}
              {t('mPublic')}
            </label>
            {rows.length > 1 && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setRows(rows.filter((_, j) => j !== i))}
              >
                {t('remove')}
              </Button>
            )}
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            setRows([...rows, { title: '', amount: '', deliverables: '', criteria: '', public: false }])
          }
        >
          {t('addMilestone')}
        </Button>
      </fieldset>
      <p aria-live="polite" className={`text-sm ${balanced ? '' : 'text-destructive'}`}>
        {allocated === null || totalMinor === null
          ? t('badAmount')
          : t('allocated', {
              allocated: fromMinor(allocated.toString(), currency),
              total: fromMinor(totalMinor, currency),
              currency,
            })}
      </p>
      <FormError code={error} />
      <Button type="submit" disabled={busy || !balanced}>
        {t(mode === 'propose' ? 'propose' : 'saveVersion')}
      </Button>
    </form>
  );
}

export function Decisions({
  id,
  you,
  latest,
  canActivate,
}: {
  id: string;
  you: { funderApprover: boolean; ownerApprover: boolean };
  latest: { version: number; contentHash: string; approvals: string[] } | null;
  canActivate: boolean;
}) {
  const t = useTranslations('Funding');
  const { run, busy, error } = useAction();
  const [reason, setReason] = useState('');
  const approve = (party: 'FUNDER' | 'OWNER') =>
    run(() =>
      api(`/api/v1/funding/${id}/approve`, {
        method: 'POST',
        body: { party, version: latest!.version, contentHash: latest!.contentHash },
      }),
    );
  return (
    <section aria-labelledby="decide-h" className="space-y-2 rounded-md border p-4">
      <h2 id="decide-h" className="font-semibold">
        {t('decisions')}
      </h2>
      <div className="flex flex-wrap gap-2">
        {latest && you.funderApprover && !latest.approvals.includes('FUNDER') && (
          <Button size="sm" disabled={busy} onClick={() => approve('FUNDER')}>
            {t('approveAs', { party: t('party.FUNDER'), v: latest.version })}
          </Button>
        )}
        {latest && you.ownerApprover && !latest.approvals.includes('OWNER') && (
          <Button size="sm" disabled={busy} onClick={() => approve('OWNER')}>
            {t('approveAs', { party: t('party.OWNER'), v: latest.version })}
          </Button>
        )}
        {canActivate && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => run(() => api(`/api/v1/funding/${id}/activate`, { method: 'POST' }))}
          >
            {t('activate')}
          </Button>
        )}
      </div>
      <label className="block text-sm">
        {t('cancelReason')}
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full rounded-md border bg-background px-2 py-1"
        />
      </label>
      <Button
        size="sm"
        variant="destructive"
        disabled={busy || reason.trim().length < 10}
        onClick={() => run(() => api(`/api/v1/funding/${id}/cancel`, { method: 'POST', body: { reason } }))}
      >
        {t('cancel')}
      </Button>
      <FormError code={error} />
    </section>
  );
}
