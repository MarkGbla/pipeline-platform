'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';

type Job = { id: string; status: string; attempts: number; result: unknown; error: string | null };

export function SummaryDemo() {
  const t = useTranslations('Demo');
  const textId = useId();
  const [text, setText] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    const poll = async () => {
      const res = await fetch(`/api/v1/jobs/${jobId}`);
      if (!cancelled && res.ok) setJob(await res.json());
    };
    void poll();
    const timer = setInterval(poll, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [jobId]);

  async function submit() {
    setError(null);
    setJob(null);
    const res = await fetch('/api/v1/demo/summaries', { method: 'POST', body: JSON.stringify({ text }) });
    const body = await res.json();
    if (!res.ok) return setError(body.error?.message ?? t('requestFailed'));
    setJobId(body.jobId);
  }

  async function review(approved: boolean) {
    const res = await fetch(`/api/v1/jobs/${jobId}/review`, {
      method: 'POST',
      body: JSON.stringify({ approved }),
    });
    if (!res.ok) setError((await res.json()).error?.message ?? t('reviewFailed'));
  }

  return (
    <div className="mt-6 grid gap-4">
      <div className="grid gap-1 text-sm">
        <label htmlFor={textId}>{t('textLabel')}</label>
        <textarea
          id={textId}
          className="min-h-32 rounded-lg border border-input bg-background p-2"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <Button className="w-fit" disabled={!text.trim()} onClick={submit}>
        {t('submit')}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {job && (
        <section aria-live="polite" className="rounded-lg border p-3 text-sm">
          <p>{t('status', { status: job.status, attempts: job.attempts })}</p>
          {job.status === 'WAITING_FOR_INPUT' && (
            <div className="mt-2 flex gap-2">
              <Button variant="outline" onClick={() => review(true)}>
                {t('approve')}
              </Button>
              <Button variant="outline" onClick={() => review(false)}>
                {t('reject')}
              </Button>
            </div>
          )}
          {job.error && <p className="mt-2 text-destructive">{job.error}</p>}
          <pre className="mt-2 overflow-auto text-xs whitespace-pre-wrap">
            {JSON.stringify(job.result, null, 2)}
          </pre>
        </section>
      )}
    </div>
  );
}
