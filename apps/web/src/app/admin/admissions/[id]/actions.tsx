'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { StepUp } from '../../step-up';

/** Runs an admin action; if the session needs step-up, asks for the code and retries once. */
function useAdminAction() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<(() => Promise<void>) | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      router.refresh();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'request.failed';
      if (code === 'auth.step_up_required') setPending(() => () => run(action));
      else setError(code);
    } finally {
      setBusy(false);
    }
  }
  const stepUp = pending && (
    <StepUp
      onDone={() => {
        const retry = pending;
        setPending(null);
        void retry();
      }}
    />
  );
  return { run, error, busy, stepUp };
}

const DECISIONS = ['APPROVE', 'REQUEST_CHANGES', 'REJECT', 'ESCALATE'] as const;

export function DecisionForm({ projectId }: { projectId: string }) {
  const t = useTranslations('Admin');
  const id = useId();
  const [decision, setDecision] = useState<(typeof DECISIONS)[number]>('APPROVE');
  const [rationale, setRationale] = useState('');
  const { run, error, busy, stepUp } = useAdminAction();
  const needsWhy = decision !== 'APPROVE';
  return (
    <section aria-labelledby={`${id}-h`} className="space-y-3 rounded-lg border p-4">
      <h2 id={`${id}-h`} className="text-lg font-semibold">
        {t('decide')}
      </h2>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() =>
            api(`/api/v1/admin/admissions/${projectId}`, {
              method: 'POST',
              body: { decision, rationale: rationale || undefined },
            }),
          );
        }}
      >
        <fieldset className="flex flex-wrap gap-4 text-sm">
          <legend className="sr-only">{t('decide')}</legend>
          {DECISIONS.map((d) => (
            <label key={d} className="flex items-center gap-1.5">
              <input
                type="radio"
                name="decision"
                value={d}
                checked={decision === d}
                onChange={() => setDecision(d)}
              />
              {t(`decision.${d}`)}
            </label>
          ))}
        </fieldset>
        <label htmlFor={`${id}-why`} className="block text-sm font-medium">
          {needsWhy ? t('rationaleRequired') : t('rationaleOptional')}
        </label>
        <textarea
          id={`${id}-why`}
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          required={needsWhy}
          minLength={needsWhy ? 10 : undefined}
          maxLength={4000}
          rows={4}
          className="w-full rounded-md border bg-background p-2 text-sm"
        />
        {decision === 'APPROVE' && <p className="text-xs text-muted-foreground">{t('approveNote')}</p>}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t('actionFailed', { code: error })}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {t('submitDecision')}
        </Button>
      </form>
      {stepUp}
    </section>
  );
}

export function ModerationForm({ projectId, state }: { projectId: string; state: 'APPROVED' | 'SUSPENDED' }) {
  const t = useTranslations('Admin');
  const id = useId();
  const [reason, setReason] = useState('');
  const { run, error, busy, stepUp } = useAdminAction();
  const act = (to: 'SUSPENDED' | 'APPROVED' | 'ARCHIVED') =>
    run(() =>
      api(`/api/v1/admin/projects/${projectId}/moderation`, { method: 'POST', body: { to, reason } }),
    );
  const ok = reason.trim().length >= 10 && !busy;
  return (
    <section aria-labelledby={`${id}-h`} className="space-y-3 rounded-lg border p-4">
      <h2 id={`${id}-h`} className="text-lg font-semibold">
        {t('moderation')}
      </h2>
      <label htmlFor={`${id}-why`} className="block text-sm font-medium">
        {t('moderationReason')}
      </label>
      <textarea
        id={`${id}-why`}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={2000}
        rows={3}
        className="w-full rounded-md border bg-background p-2 text-sm"
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t('actionFailed', { code: error })}
        </p>
      )}
      <div className="flex gap-2">
        {state === 'APPROVED' ? (
          <Button variant="destructive" disabled={!ok} onClick={() => void act('SUSPENDED')}>
            {t('suspend')}
          </Button>
        ) : (
          <Button disabled={!ok} onClick={() => void act('APPROVED')}>
            {t('reinstate')}
          </Button>
        )}
        <Button variant="outline" disabled={!ok} onClick={() => void act('ARCHIVED')}>
          {t('archive')}
        </Button>
      </div>
      {stepUp}
    </section>
  );
}
