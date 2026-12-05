'use client';

import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

type Repo = {
  id: string;
  fullName: string;
  isPrimary: boolean;
  connectionHealth: string;
  healthReason: string | null;
  lastSyncedAt: Date | string | null;
};

export function Repositories({
  projectId,
  repos,
  canManage,
}: {
  projectId: string;
  repos: Repo[];
  canManage: boolean;
}) {
  const t = useTranslations('Project');
  const { run, busy, error } = useAction();
  return (
    <div className="space-y-3">
      {repos.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('noRepos')}</p>
      ) : (
        <ul className="divide-y rounded-md border text-sm">
          {repos.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <span>
                <a
                  href={`https://github.com/${r.fullName}`}
                  className="font-medium underline"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {r.fullName}
                </a>
                {r.isPrimary && <span className="ml-2 text-xs text-muted-foreground">{t('primary')}</span>}
                <span className="block text-xs">
                  {r.connectionHealth === 'HEALTHY'
                    ? t('healthy')
                    : t('unhealthy', { reason: r.healthReason ?? '' })}
                </span>
              </span>
              {canManage && (
                <span className="flex gap-2">
                  {r.connectionHealth === 'HEALTHY' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          api(`/api/v1/projects/${projectId}/repositories/${r.id}/sync`, { method: 'POST' }),
                        )
                      }
                    >
                      {t('sync')}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        api(`/api/v1/projects/${projectId}/repositories/${r.id}`, { method: 'DELETE' }),
                      )
                    }
                  >
                    {t('unlink')}
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={async () => {
            const res = await run(
              () => api<{ url: string }>(`/api/v1/projects/${projectId}/github/install`),
              { refresh: false },
            );
            if (res) window.location.href = res.url;
          }}
        >
          {t('connectGitHub')}
        </Button>
      )}
      <FormError code={error} />
    </div>
  );
}
