'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

export function Decide({ id, canVerify }: { id: string; canVerify: boolean }) {
  const t = useTranslations('OrgVerification');
  const { run, busy, error } = useAction();
  const [reason, setReason] = useState('');
  const send = (decision: string) =>
    run(() =>
      api(`/api/v1/admin/org-verifications/${id}/decision`, { method: 'POST', body: { decision, reason } }),
    );
  const off = busy || reason.trim().length < 10;
  return (
    <div className="space-y-1">
      <label className="block">
        {t('reason')}
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-md border bg-background p-1"
        />
      </label>
      <FormError code={error} />
      <div className="flex gap-2">
        <Button size="sm" disabled={off || !canVerify} onClick={() => send('VERIFIED')}>
          {t('verify')}
        </Button>
        <Button size="sm" variant="outline" disabled={off} onClick={() => send('INFO_REQUESTED')}>
          {t('askInfo')}
        </Button>
        <Button size="sm" variant="destructive" disabled={off} onClick={() => send('REJECTED')}>
          {t('reject')}
        </Button>
      </div>
    </div>
  );
}
