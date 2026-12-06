'use client';

import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

/** Remove, then confirm in place: no dialog for a small, recoverable-by-moderators action. */
export function RemoveComment({
  id,
  labels,
}: {
  id: string;
  labels: { remove: string; confirm: string; yes: string; cancel: string };
}) {
  const { run, busy, error } = useAction();
  const [asking, setAsking] = useState(false);
  const link =
    'cursor-pointer text-muted-foreground hover:text-foreground hover:underline disabled:opacity-50';
  if (!asking)
    return (
      <button type="button" className={link} onClick={() => setAsking(true)}>
        {labels.remove}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span className="text-foreground">{labels.confirm}</span>
      <button
        type="button"
        disabled={busy}
        className="cursor-pointer font-medium text-destructive hover:underline disabled:opacity-50"
        onClick={() => run(() => api(`/api/v1/comments/${id}`, { method: 'DELETE' }))}
      >
        {labels.yes}
      </button>
      <button type="button" className={link} onClick={() => setAsking(false)}>
        {labels.cancel}
      </button>
      <FormError code={error} />
    </span>
  );
}
