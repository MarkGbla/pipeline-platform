'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

type V = {
  id: string;
  state: string;
  legalName: string;
  emailVerifiedAt: string | null;
  decisionReason: string | null;
  createdAt: string;
};

export function Verification({
  orgId,
  history,
  website,
}: {
  orgId: string;
  history: V[];
  website: string | null;
}) {
  const t = useTranslations('OrgVerification');
  const { run, busy, error } = useAction();
  const [f, setF] = useState({
    legalName: '',
    registrationCountry: '',
    registrationNumber: '',
    website: website ?? '',
    officialEmail: '',
    documents: '',
    contactName: '',
  });
  const [sent, setSent] = useState(false);
  const field = (k: keyof typeof f, type = 'text') => (
    <label className="block text-sm">
      {t(`fields.${k}`)}
      {k === 'documents' ? (
        <textarea
          value={f[k]}
          onChange={(e) => setF({ ...f, [k]: e.target.value })}
          rows={2}
          className="mt-1 w-full rounded-md border bg-background p-1"
        />
      ) : (
        <input
          type={type}
          value={f[k]}
          onChange={(e) => setF({ ...f, [k]: e.target.value })}
          className="mt-1 w-full rounded-md border bg-background px-2 py-1"
        />
      )}
    </label>
  );
  const latest = history[0];
  return (
    <section aria-labelledby="verify-h" className="space-y-3 rounded-md border p-4">
      <h2 id="verify-h" className="text-lg font-semibold">
        {t('title')}
      </h2>
      <p className="text-sm text-muted-foreground">{t('why')}</p>
      {latest && (
        <p className="text-sm">
          {t(`state.${latest.state}`)}
          {latest.state === 'PENDING' && !latest.emailVerifiedAt && (
            <span className="block text-muted-foreground">{t('checkEmail')}</span>
          )}
          {latest.decisionReason && (
            <span className="block text-muted-foreground">{latest.decisionReason}</span>
          )}
        </p>
      )}
      {sent ? (
        <p className="text-sm">{t('sent')}</p>
      ) : (
        <form
          className="grid gap-2 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const body = {
              ...f,
              registrationNumber: f.registrationNumber || undefined,
              documents: f.documents.split(/\s+/).filter(Boolean),
            };
            if (await run(() => api(`/api/v1/orgs/${orgId}/verification`, { method: 'POST', body })))
              setSent(true);
          }}
        >
          {field('legalName')}
          {field('registrationCountry')}
          {field('registrationNumber')}
          {field('website', 'url')}
          {field('officialEmail', 'email')}
          {field('contactName')}
          <div className="sm:col-span-2">{field('documents')}</div>
          <div className="space-y-1 sm:col-span-2">
            <FormError code={error} />
            <Button type="submit" disabled={busy}>
              {latest ? t('resubmit') : t('submit')}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
