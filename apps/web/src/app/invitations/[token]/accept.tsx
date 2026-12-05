'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

export function AcceptInvitation({ token }: { token: string }) {
  const t = useTranslations('Invitation');
  const router = useRouter();
  const { run, busy, error } = useAction();
  return (
    <div className="space-y-3">
      <Button
        disabled={busy}
        onClick={async () => {
          const r = await run(
            () =>
              api<{ kind: 'project' | 'organization'; projectId?: string; orgId?: string }>(
                '/api/v1/invitations/accept',
                { method: 'POST', body: { token } },
              ),
            { refresh: false },
          );
          if (r)
            router.push(
              r.kind === 'project' ? `/workspace/projects/${r.projectId}` : `/workspace/orgs/${r.orgId}`,
            );
        }}
      >
        {t('accept')}
      </Button>
      <FormError code={error} />
    </div>
  );
}
