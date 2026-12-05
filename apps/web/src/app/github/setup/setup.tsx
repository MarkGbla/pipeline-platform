'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';

type Completed = {
  projectId: string;
  linkToken: string;
  repositories: { id: number; fullName: string; private: boolean }[];
};

export function GitHubSetup({
  installationId,
  code,
  state,
}: {
  installationId: string;
  code: string;
  state: string;
}) {
  const t = useTranslations('GitHubSetup');
  const router = useRouter();
  const [data, setData] = useState<Completed | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [primary, setPrimary] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // The OAuth code is single-use: exchange it exactly once.
    if (started.current) return;
    started.current = true;
    api<Completed>('/api/v1/github/install/complete', {
      method: 'POST',
      body: { installationId, code, state },
    })
      .then((d) => {
        setData(d);
        if (d.repositories.length === 1) {
          setPicked([d.repositories[0]!.id]);
          setPrimary(d.repositories[0]!.id);
        }
      })
      .catch((e) => setError(e instanceof ApiError ? e.code : 'request.failed'));
  }, [installationId, code, state]);

  if (error && !data) return <FormError code={error} />;
  if (!data)
    return (
      <p role="status" className="text-sm">
        {t('checking')}
      </p>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api(`/api/v1/projects/${data.projectId}/repositories`, {
            method: 'POST',
            body: { linkToken: data.linkToken, repoIds: picked, primaryRepoId: primary ?? picked[0] },
          });
          router.push(`/workspace/projects/${data.projectId}`);
        } catch (err) {
          setError(err instanceof ApiError ? err.code : 'request.failed');
          setBusy(false);
        }
      }}
    >
      <p className="text-sm">{t('pick')}</p>
      <fieldset className="space-y-2">
        <legend className="sr-only">{t('pick')}</legend>
        {data.repositories.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 rounded-md border p-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={picked.includes(r.id)}
                onChange={(e) =>
                  setPicked(e.target.checked ? [...picked, r.id] : picked.filter((x) => x !== r.id))
                }
              />
              {r.fullName}{' '}
              {r.private && <span className="text-xs text-muted-foreground">{t('private')}</span>}
            </label>
            <label className="flex items-center gap-1 text-xs">
              <input
                type="radio"
                name="primary"
                disabled={!picked.includes(r.id)}
                checked={primary === r.id}
                onChange={() => setPrimary(r.id)}
              />
              {t('primary')}
            </label>
          </div>
        ))}
      </fieldset>
      <FormError code={error} />
      <Button type="submit" disabled={busy || picked.length === 0}>
        {t('link')}
      </Button>
    </form>
  );
}
