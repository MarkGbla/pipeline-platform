'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

export function HandleRequest({ id, type, status }: { id: string; type: string; status: string }) {
  const t = useTranslations('PrivacyQueue');
  const { run, busy, error } = useAction();
  const [resolution, setResolution] = useState('');
  const send = (to: 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED') =>
    run(() =>
      api(`/api/v1/admin/data-requests/${id}`, {
        method: 'POST',
        body: { status: to, resolution: resolution || undefined },
      }),
    );
  const ok = resolution.trim().length >= 10;
  return (
    <div className="space-y-1">
      {type === 'DELETION' && <p className="text-xs">{t('deletionWarning')}</p>}
      <label className="block">
        {t('resolution')}
        <textarea
          value={resolution}
          onChange={(e) => setResolution(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-md border bg-background p-1"
        />
      </label>
      <FormError code={error} />
      <div className="flex gap-2">
        {status === 'OPEN' && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => send('IN_PROGRESS')}>
            {t('start')}
          </Button>
        )}
        <Button
          size="sm"
          variant={type === 'DELETION' ? 'destructive' : 'default'}
          disabled={busy || !ok}
          onClick={() => send('COMPLETED')}
        >
          {t(type === 'DELETION' ? 'completeDeletion' : 'complete')}
        </Button>
        <Button size="sm" variant="outline" disabled={busy || !ok} onClick={() => send('REJECTED')}>
          {t('reject')}
        </Button>
      </div>
    </div>
  );
}
