'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

const TYPES = ['CODE', 'DOCS', 'DESIGN', 'TRANSLATION', 'RESEARCH', 'COMMUNITY', 'OTHER'] as const;

export function AcceptWork({ taskId }: { taskId: string }) {
  const t = useTranslations('Roadmap');
  const { run, busy, error } = useAction();
  const [type, setType] = useState<(typeof TYPES)[number]>('CODE');
  return (
    <div className="flex flex-wrap items-center gap-1">
      <select
        aria-label={t('contributionType')}
        value={type}
        onChange={(e) => setType(e.target.value as typeof type)}
        className="rounded-md border bg-background px-1 py-0.5 text-xs"
      >
        {TYPES.map((x) => (
          <option key={x} value={x}>
            {t(`types.${x}`)}
          </option>
        ))}
      </select>
      <Button
        size="xs"
        disabled={busy}
        onClick={() => run(() => api(`/api/v1/tasks/${taskId}/accept`, { method: 'POST', body: { type } }))}
      >
        {t('actions.acceptWork')}
      </Button>
      <FormError code={error} />
    </div>
  );
}

type Req = {
  id: string;
  status: string;
  message: string | null;
  who: string;
  handle: string | null;
  submissionUrl: string | null;
};

export function Requests({ items }: { items: Req[] }) {
  const t = useTranslations('Roadmap');
  const { run, busy, error } = useAction();
  return (
    <div className="mt-2 space-y-1 rounded-md bg-muted/40 p-2 text-xs">
      {items.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {a.handle ? (
              <a href={`/contributors/${a.handle}`} className="font-medium underline">
                {a.who}
              </a>
            ) : (
              <span className="font-medium">{a.who}</span>
            )}{' '}
            {a.status === 'APPROVED' ? t('assignee') : t('wantsIt')}
            {a.message && <> · “{a.message}”</>}
            {a.submissionUrl && (
              <>
                {' · '}
                <a href={a.submissionUrl} target="_blank" rel="noreferrer nofollow" className="underline">
                  {t('submission')}
                </a>
              </>
            )}
          </span>
          {a.status === 'REQUESTED' && (
            <span className="flex gap-1">
              <Button
                size="xs"
                disabled={busy}
                onClick={() =>
                  run(() =>
                    api(`/api/v1/assignments/${a.id}/decision`, { method: 'POST', body: { approve: true } }),
                  )
                }
              >
                {t('approve')}
              </Button>
              <Button
                size="xs"
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  run(() =>
                    api(`/api/v1/assignments/${a.id}/decision`, { method: 'POST', body: { approve: false } }),
                  )
                }
              >
                {t('decline')}
              </Button>
            </span>
          )}
        </div>
      ))}
      <FormError code={error} />
    </div>
  );
}

type Corr = { id: string; kind: string; reason: string; title: string; proposal: { action: string } };

function Decide({ id }: { id: string }) {
  const t = useTranslations('Roadmap');
  const { run, busy, error } = useAction();
  const [note, setNote] = useState('');
  const decide = (approve: boolean) =>
    run(() => api(`/api/v1/corrections/${id}/decision`, { method: 'POST', body: { approve, note } }));
  return (
    <div className="space-y-1">
      <input
        aria-label={t('decisionNote')}
        placeholder={t('decisionNote')}
        minLength={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="w-full rounded-md border bg-background px-2 py-1"
      />
      <div className="flex gap-1">
        <Button size="xs" disabled={busy || note.trim().length < 3} onClick={() => decide(true)}>
          {t('approve')}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={busy || note.trim().length < 3}
          onClick={() => decide(false)}
        >
          {t('decline')}
        </Button>
      </div>
      <FormError code={error} />
    </div>
  );
}

export function Corrections({ items }: { items: Corr[] }) {
  const t = useTranslations('Roadmap');
  return (
    <section aria-labelledby="corr-h" className="space-y-2 rounded-lg border p-3 text-sm">
      <h3 id="corr-h" className="font-semibold">
        {t('corrections')}
      </h3>
      <ul className="space-y-3">
        {items.map((c) => (
          <li key={c.id} className="space-y-1">
            <p>
              <span className="font-medium">{c.title}</span> · {t(`correctionKinds.${c.kind}`)} ·{' '}
              {t(`proposals.${c.proposal.action}`)}
            </p>
            <p className="text-muted-foreground">{c.reason}</p>
            <Decide id={c.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
