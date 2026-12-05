'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import { area, label } from '../classes';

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
    <div className="space-y-3">
      <label className={label}>
        {t('reason')}
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          className={`${area} mt-2 font-normal`}
        />
      </label>
      <FormError code={error} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={off || !canVerify} onClick={() => send('VERIFIED')}>
          {t('verify')}
        </Button>
        <Button variant="outline" disabled={off} onClick={() => send('INFO_REQUESTED')}>
          {t('askInfo')}
        </Button>
        <Button variant="destructive" disabled={off} onClick={() => send('REJECTED')}>
          {t('reject')}
        </Button>
      </div>
    </div>
  );
}
