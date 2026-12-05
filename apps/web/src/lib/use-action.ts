'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from './api';

/** Runs a client mutation: tracks busy and error code, refreshes server data on success. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run<T>(fn: () => Promise<T>, opts: { refresh?: boolean } = {}): Promise<T | undefined> {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      if (opts.refresh !== false) router.refresh();
      return r;
    } catch (e) {
      setError(e instanceof ApiError ? e.code : 'request.failed');
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, error, setError };
}
