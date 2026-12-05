'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

export function MarkRead({ id }: { id: string }) {
  const t = useTranslations('Inbox');
  const { run, busy } = useAction();
  return (
    <Button
      size="xs"
      variant="ghost"
      disabled={busy}
      onClick={() => run(() => api('/api/v1/me/notifications/read', { method: 'POST', body: { ids: [id] } }))}
    >
      {t('markRead')}
    </Button>
  );
}

export function MarkAllRead() {
  const t = useTranslations('Inbox');
  const { run, busy } = useAction();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={() => run(() => api('/api/v1/me/notifications/read', { method: 'POST', body: { all: true } }))}
    >
      {t('markAll')}
    </Button>
  );
}
