'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

/** Shown on a public project page to members of verified funder organizations. */
export function FundingInterest({ slug, orgs }: { slug: string; orgs: { id: string; name: string }[] }) {
  const t = useTranslations('Funding');
  const router = useRouter();
  const { run, busy, error } = useAction();
  const [org, setOrg] = useState(orgs[0]!.id);
  const [notes, setNotes] = useState('');
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">{t('interest')}</summary>
      <form
        className="mt-2 space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await run(
            () =>
              api<{ id: string }>('/api/v1/funding', {
                method: 'POST',
                body: { funderOrgId: org, projectSlug: slug, notes },
              }),
            {
              refresh: false,
            },
          );
          if (r) router.push(`/workspace/funding/${r.id}`);
        }}
      >
        {orgs.length > 1 && (
          <label className="block">
            {t('asOrg')}
            <select
              value={org}
              onChange={(e) => setOrg(e.target.value)}
              className="ml-2 rounded-md border bg-background px-1"
            >
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block">
          {t('notesLabel')}
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={4000}
            className="mt-1 w-full rounded-md border bg-background p-1"
          />
        </label>
        <p className="text-xs text-muted-foreground">{t('notPayment')}</p>
        <FormError code={error} />
        <Button size="sm" type="submit" disabled={busy}>
          {t('sendInterest')}
        </Button>
      </form>
    </details>
  );
}
