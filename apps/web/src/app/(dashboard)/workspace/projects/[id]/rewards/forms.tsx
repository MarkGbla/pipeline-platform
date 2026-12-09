'use client';

import { CURRENCIES, toMinor, type Currency } from '@pipeline/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

const input = 'w-full rounded-md border bg-background px-2 py-1';
const codes = Object.keys(CURRENCIES) as Currency[];

export function Budget({ projectId, currency }: { projectId: string; currency: string | null }) {
  const t = useTranslations('Rewards');
  const { run, busy, error } = useAction();
  const [cur, setCur] = useState<Currency>((currency as Currency) ?? 'USD');
  const [amount, setAmount] = useState('');
  const minor = toMinor(amount, cur);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (minor)
          void run(() =>
            api(`/api/v1/projects/${projectId}/rewards`, {
              method: 'PUT',
              body: { currency: cur, amountMinor: minor },
            }),
          );
      }}
    >
      <label>
        {t('currency')}
        <select value={cur} onChange={(e) => setCur(e.target.value as Currency)} className={input}>
          {codes.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        {t('budget')}
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={input}
        />
      </label>
      <Button size="sm" type="submit" disabled={busy || !minor}>
        {t('setBudget')}
      </Button>
      <FormError code={error} />
    </form>
  );
}

export function ProposeReward({
  tasks,
  milestones,
  sponsorship,
  sponsorCurrency,
}: {
  tasks: { id: string; title: string }[];
  milestones: { id: string; title: string; currency: string }[];
  sponsorship: boolean;
  sponsorCurrency: string | null;
}) {
  const t = useTranslations('Rewards');
  const { run, busy, error } = useAction();
  const [taskId, setTaskId] = useState(tasks[0]?.id ?? '');
  const [source, setSource] = useState<'AGREEMENT_RESERVE' | 'OWNER_SPONSORED'>(
    milestones.length ? 'AGREEMENT_RESERVE' : 'OWNER_SPONSORED',
  );
  const [milestoneId, setMilestoneId] = useState(milestones[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const currency = (
    source === 'OWNER_SPONSORED' ? sponsorCurrency : milestones.find((m) => m.id === milestoneId)?.currency
  ) as Currency | undefined;
  const minor = currency ? toMinor(amount, currency) : null;
  if (!tasks.length || (!milestones.length && !sponsorship)) return null;
  return (
    <form
      aria-label={t('propose')}
      className="space-y-2 rounded-md border p-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (minor && currency)
          void run(() =>
            api(`/api/v1/tasks/${taskId}/rewards`, {
              method: 'POST',
              body: {
                source,
                amountMinor: minor,
                currency,
                milestoneId: source === 'AGREEMENT_RESERVE' ? milestoneId : undefined,
              },
            }),
          );
      }}
    >
      <h3 className="font-semibold">{t('propose')}</h3>
      <label className="block">
        {t('task')}
        <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className={input}>
          {tasks.map((x) => (
            <option key={x.id} value={x.id}>
              {x.title}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="flex gap-4">
        <legend>{t('from')}</legend>
        {milestones.length > 0 && (
          <label>
            <input
              type="radio"
              checked={source === 'AGREEMENT_RESERVE'}
              onChange={() => setSource('AGREEMENT_RESERVE')}
            />{' '}
            {t('source.AGREEMENT_RESERVE')}
          </label>
        )}
        {sponsorship && (
          <label>
            <input
              type="radio"
              checked={source === 'OWNER_SPONSORED'}
              onChange={() => setSource('OWNER_SPONSORED')}
            />{' '}
            {t('source.OWNER_SPONSORED')}
          </label>
        )}
      </fieldset>
      {source === 'AGREEMENT_RESERVE' && (
        <label className="block">
          {t('milestone')}
          <select value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)} className={input}>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block">
        {t('amount', { currency: currency ?? '' })}
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={input}
        />
      </label>
      <Button size="sm" type="submit" disabled={busy || !minor}>
        {t('propose')}
      </Button>
      <FormError code={error} />
    </form>
  );
}

export function CommitmentActions({ id, state }: { id: string; state: string }) {
  const t = useTranslations('Rewards');
  const { run, busy, error } = useAction();
  const [text, setText] = useState('');
  const act = (body: object) => run(() => api(`/api/v1/rewards/${id}`, { method: 'POST', body }));
  if (state !== 'PROPOSED' && state !== 'COMMITTED') return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        aria-label={t('noteOrReason')}
        placeholder={t('noteOrReason')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="rounded border px-1"
      />
      {state === 'PROPOSED' && (
        <Button size="xs" disabled={busy} onClick={() => act({ action: 'commit' })}>
          {t('commit')}
        </Button>
      )}
      {state === 'COMMITTED' && (
        <Button
          size="xs"
          disabled={busy || !text.trim()}
          onClick={() => act({ action: 'record', note: text })}
        >
          {t('record')}
        </Button>
      )}
      <Button
        size="xs"
        variant="outline"
        disabled={busy || text.trim().length < 10}
        onClick={() => act({ action: 'cancel', reason: text })}
      >
        {t('cancel')}
      </Button>
      <FormError code={error} />
    </div>
  );
}
