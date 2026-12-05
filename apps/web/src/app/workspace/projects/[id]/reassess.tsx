'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

/** Reassess with cooldown, then poll the run until it finishes. */
export function Reassess({
  projectId,
  cooldownUntil,
  running,
}: {
  projectId: string;
  cooldownUntil: string | null;
  running: boolean;
}) {
  const t = useTranslations('Dashboard');
  const router = useRouter();
  const { run, busy, error } = useAction();
  const [runId, setRunId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(running ? 'RUNNING' : null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    if (!runId) return;
    const i = setInterval(async () => {
      const r = await api<{ status: string }>(`/api/v1/projects/${projectId}/assessments/${runId}`).catch(
        () => null,
      );
      if (!r) return;
      setStatus(r.status);
      if (r.status === 'COMPLETED' || r.status === 'FAILED') {
        clearInterval(i);
        router.refresh();
      }
    }, 3000);
    return () => clearInterval(i);
  }, [runId, projectId, router]);

  const waitMin = cooldownUntil ? Math.ceil((new Date(cooldownUntil).getTime() - now) / 60_000) : 0;
  const pending = status === 'QUEUED' || status === 'RUNNING';
  return (
    <div className="space-y-2">
      <Button
        disabled={busy || pending || waitMin > 0}
        onClick={async () => {
          const r = await run(
            () =>
              api<{ runId: string; status: string }>(`/api/v1/projects/${projectId}/assessments`, {
                method: 'POST',
              }),
            { refresh: false },
          );
          if (r) {
            setRunId(r.runId);
            setStatus(r.status);
          }
        }}
      >
        {t('reassess')}
      </Button>
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {pending
          ? t('running')
          : waitMin > 0
            ? t('cooldown', { minutes: waitMin })
            : status === 'FAILED'
              ? t('lastFailed')
              : ''}
      </p>
      <FormError code={error} />
    </div>
  );
}
