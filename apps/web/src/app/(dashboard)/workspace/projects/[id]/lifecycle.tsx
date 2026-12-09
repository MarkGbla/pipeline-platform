'use client';

import { RotateCcw, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

/**
 * Owner-only: delete a never-submitted draft, archive anything else, or restore an archive. Deleting or archiving
 * first spells out what will happen, then asks for the project name, so it cannot happen by a stray click.
 */
export function Lifecycle({
  projectId,
  projectName,
  state,
  archivedByAdmin,
  deletable,
}: {
  projectId: string;
  projectName: string;
  state: string;
  archivedByAdmin: boolean;
  deletable: boolean;
}) {
  const t = useTranslations('Project');
  const router = useRouter();
  const { run, busy, error } = useAction();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const ids = useId();

  if (state === 'ARCHIVED')
    return (
      <section role="status" className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-semibold">{t('archivedTitle')}</h2>
        <p className="max-w-[70ch] text-sm text-muted-foreground">
          {t(archivedByAdmin ? 'archivedByAdmin' : 'archivedHelp')}
        </p>
        {!archivedByAdmin && (
          <Button
            disabled={busy}
            onClick={() => run(() => api(`/api/v1/projects/${projectId}/restore`, { method: 'POST' }))}
          >
            <RotateCcw aria-hidden data-icon="inline-start" className="size-4" />
            {t('restore')}
          </Button>
        )}
        <FormError code={error} />
      </section>
    );

  // Mid-screening projects cannot be archived (the state machine refuses it).
  if (state === 'SUBMITTED' || state === 'SCREENING') return null;

  const kind = deletable ? 'delete' : 'archive';
  // Same rule as GitHub: the exact name, ignoring stray spaces at the ends.
  const matches = typed.trim() === projectName.trim();
  const cancel = () => {
    setConfirming(false);
    setTyped('');
    // Put keyboard focus back on the button that opened the panel, not the top of the page.
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const act = () =>
    deletable
      ? run(() => api(`/api/v1/projects/${projectId}`, { method: 'DELETE' }), { refresh: false }).then(
          (r) => {
            if (!r) return;
            // The sidebar lives in the workspace layout, which a push alone keeps cached.
            router.push('/workspace');
            router.refresh();
          },
        )
      : run(() => api(`/api/v1/projects/${projectId}/archive`, { method: 'POST' }));

  return (
    <section aria-labelledby={`${ids}-h`} className="space-y-3 rounded-2xl border border-destructive/30 p-5">
      <h2 id={`${ids}-h`} className="font-semibold">
        {t(`${kind}Title`)}
      </h2>
      <p className="max-w-[70ch] text-sm text-muted-foreground">{t(`${kind}Lede`)}</p>

      {!confirming ? (
        <Button ref={trigger} variant="destructive" onClick={() => setConfirming(true)}>
          {t(kind)}
        </Button>
      ) : (
        <form
          className="space-y-4 pt-1"
          aria-describedby={`${ids}-warn`}
          onKeyDown={(e) => e.key === 'Escape' && cancel()}
          onSubmit={(e) => {
            e.preventDefault();
            if (matches && !busy) void act();
          }}
        >
          <div
            id={`${ids}-warn`}
            className={`space-y-2 rounded-xl border p-4 text-sm ${
              deletable
                ? 'border-destructive/40 bg-destructive/[0.06]'
                : 'border-amber-300/30 bg-amber-300/[0.05]'
            }`}
          >
            <p
              className={`flex items-center gap-2 font-medium ${deletable ? 'text-destructive' : 'text-amber-300'}`}
            >
              <TriangleAlert aria-hidden className="size-4 shrink-0" />
              {t(`${kind}WarnTitle`)}
            </p>
            <ul className="max-w-[65ch] list-disc space-y-1 pl-10 text-foreground/90">
              {(['a', 'b', 'c'] as const).map((k) => (
                <li key={k}>{t(`${kind}What.${k}`)}</li>
              ))}
            </ul>
          </div>

          <label className="block max-w-md space-y-1.5 text-sm">
            <span className="block font-medium">
              {t.rich('typeToConfirm', {
                name: () => (
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8125rem] select-all">
                    {projectName}
                  </span>
                ),
              })}
            </span>
            <input
              className="field w-full"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={typed !== '' && !matches ? true : undefined}
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="destructive" disabled={!matches || busy}>
              {busy ? t(`${kind}Working`) : t(`${kind}Confirm`)}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={cancel}>
              {t('cancel')}
            </Button>
          </div>
          <FormError code={error} />
        </form>
      )}
    </section>
  );
}
