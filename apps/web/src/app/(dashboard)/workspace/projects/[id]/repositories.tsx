'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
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

/** Linked repositories. Connecting is offered only when nothing is linked or a link broke. */
export function Repositories({
  projectId,
  repos,
  canManage,
  locked = false,
}: {
  projectId: string;
  repos: Repo[];
  canManage: boolean;
  /** In review: the reviewer is judging these repositories, so they stay linked until the decision. */
  locked?: boolean;
}) {
  const t = useTranslations('Project');
  const { run, busy, error } = useAction();
  const [confirming, setConfirming] = useState<string | null>(null);
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const broken = repos.some((r) => r.connectionHealth !== 'HEALTHY');
  const cancel = (id: string) => {
    setConfirming(null);
    requestAnimationFrame(() => triggers.current.get(id)?.focus());
  };
  const connect = async () => {
    const res = await run(() => api<{ url: string }>(`/api/v1/projects/${projectId}/github/install`), {
      refresh: false,
    });
    if (res) window.location.href = res.url;
  };

  return (
    <div className="space-y-3">
      {repos.length === 0 ? (
        <p className="max-w-[70ch] text-sm text-muted-foreground">{t('noRepos')}</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border text-sm">
          {repos.map((r) => (
            <li key={r.id} className="space-y-4 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  <a
                    href={`https://github.com/${r.fullName}`}
                    className="font-medium underline-offset-4 hover:underline"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {r.fullName}
                  </a>
                  {r.isPrimary && <span className="ml-2 text-xs text-muted-foreground">{t('primary')}</span>}
                  <span
                    className={`block text-xs ${r.connectionHealth === 'HEALTHY' ? 'text-muted-foreground' : 'text-amber-300'}`}
                  >
                    {r.connectionHealth === 'HEALTHY'
                      ? t('healthy')
                      : t('unhealthy', { reason: r.healthReason ?? '' })}
                  </span>
                </span>
                {canManage && confirming !== r.id && (
                  <span className="flex gap-2">
                    {r.connectionHealth === 'HEALTHY' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        aria-label={`${t('sync')}: ${r.fullName}`}
                        onClick={() =>
                          run(() =>
                            api(`/api/v1/projects/${projectId}/repositories/${r.id}/sync`, {
                              method: 'POST',
                            }),
                          )
                        }
                      >
                        {t('sync')}
                      </Button>
                    )}
                    {!locked && (
                      <Button
                        ref={(el) => {
                          if (el) triggers.current.set(r.id, el);
                        }}
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        aria-label={`${t('unlink')}: ${r.fullName}`}
                        onClick={() => setConfirming(r.id)}
                      >
                        {t('unlink')}
                      </Button>
                    )}
                  </span>
                )}
              </div>

              {confirming === r.id && (
                <div
                  role="group"
                  aria-labelledby={`unlink-${r.id}`}
                  onKeyDown={(e) => e.key === 'Escape' && cancel(r.id)}
                  className="space-y-3 rounded-xl border border-amber-300/30 bg-amber-300/[0.05] p-4"
                >
                  <p id={`unlink-${r.id}`} className="flex items-center gap-2 font-medium text-amber-300">
                    <TriangleAlert aria-hidden className="size-4 shrink-0" />
                    {t('unlinkWarnTitle', { repo: r.fullName })}
                  </p>
                  <ul className="max-w-[65ch] list-disc space-y-1 pl-10 text-foreground/90">
                    {(['a', 'b', 'c'] as const).map((k) => (
                      <li key={k}>{t(`unlinkWhat.${k}`)}</li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={async () => {
                        // 204 has no body, so report success explicitly; on failure the panel stays open.
                        const ok = await run(async () => {
                          await api(`/api/v1/projects/${projectId}/repositories/${r.id}`, {
                            method: 'DELETE',
                          });
                          return true;
                        });
                        if (ok) setConfirming(null);
                      }}
                    >
                      {busy ? t('unlinking') : t('unlinkConfirm')}
                    </Button>
                    {/* Focus starts on the safe choice, so a habitual Enter does not disconnect. */}
                    <Button
                      size="sm"
                      variant="outline"
                      autoFocus
                      disabled={busy}
                      onClick={() => cancel(r.id)}
                    >
                      {t('cancel')}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage && locked && repos.length > 0 && (
        <p className="max-w-[70ch] text-xs text-muted-foreground">{t('unlinkLocked')}</p>
      )}
      {canManage && (repos.length === 0 || broken) && (
        <Button variant="outline" disabled={busy} onClick={connect}>
          {repos.length === 0 ? t('connectGitHub') : t('reconnectGitHub')}
        </Button>
      )}
      <FormError code={error} />
    </div>
  );
}
