'use client';

import { useEffect, useState } from 'react';

type Job = { id: string; status: string; attempts: number; result: unknown; error: string | null };

export function SummaryDemo() {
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
    const t = setInterval(poll, 1000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [jobId]);

  async function submit() {
    setError(null);
    setJob(null);
    const res = await fetch('/api/v1/demo/summaries', { method: 'POST', body: JSON.stringify({ text }) });
    const body = await res.json();
    if (!res.ok) return setError(body.error?.message ?? 'Request failed');
    setJobId(body.jobId);
  }

  async function review(approved: boolean) {
    const res = await fetch(`/api/v1/jobs/${jobId}/review`, {
      method: 'POST',
      body: JSON.stringify({ approved }),
    });
    if (!res.ok) setError((await res.json()).error?.message ?? 'Review failed');
  }

  return (
    <div className="mt-6 grid gap-4">
      <label className="grid gap-1 text-sm">
        Text to summarize
        <textarea
          className="min-h-32 rounded border p-2"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button
        className="w-fit rounded bg-black px-3 py-1.5 text-sm text-white disabled:opacity-50"
        disabled={!text.trim()}
        onClick={submit}
      >
        Summarize
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {job && (
        <section aria-live="polite" className="rounded border p-3 text-sm">
          <p>
            Status: <strong>{job.status}</strong> · attempts {job.attempts}
          </p>
          {job.status === 'WAITING_FOR_INPUT' && (
            <div className="mt-2 flex gap-2">
              <button className="rounded border px-2 py-1" onClick={() => review(true)}>
                Approve draft
              </button>
              <button className="rounded border px-2 py-1" onClick={() => review(false)}>
                Reject draft
              </button>
            </div>
          )}
          {job.error && <p className="mt-2 text-red-600">{job.error}</p>}
          <pre className="mt-2 overflow-auto whitespace-pre-wrap text-xs">
            {JSON.stringify(job.result, null, 2)}
          </pre>
        </section>
      )}
    </div>
  );
}
