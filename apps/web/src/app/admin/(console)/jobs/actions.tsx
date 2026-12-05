'use client';

import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

export function JobActions({ id }: { id: string }) {
  const t = useTranslations('Jobs');
  const { run, busy, error } = useAction();
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        disabled={busy}
        onClick={() => run(() => api(`/api/v1/admin/jobs/${id}/retry`, { method: 'POST' }))}
      >
        {t('retry')}
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => run(() => api(`/api/v1/admin/jobs/${id}/discard`, { method: 'POST' }))}
      >
        {t('discard')}
      </Button>
      <FormError code={error} />
    </div>
  );
}
