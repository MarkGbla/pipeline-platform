'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

export function RequestTask({ taskId }: { taskId: string }) {
  const t = useTranslations('Tasks');
  const { run, busy, error } = useAction();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState('');
  if (done) return <p className="text-xs text-muted-foreground">{t('requested')}</p>;
  if (!open)
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        {t('request')}
      </Button>
    );
  return (
    <form
      className="w-full space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await api(`/api/v1/tasks/${taskId}/assignments`, {
            method: 'POST',
            body: { message: message || undefined },
          });
          setDone(true);
        });
      }}
    >
      <label className="block text-xs">
        {t('message')}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={1000}
          rows={2}
          className="mt-1 w-full rounded-md border bg-background p-1"
        />
      </label>
      <FormError code={error} />
      <Button size="sm" type="submit" disabled={busy}>
        {t('send')}
      </Button>
    </form>
  );
}
