'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

type Team = {
  members: { userId: string; role: string; name: string | null; email: string | null }[];
  invitations: { id: string; email: string; role: string }[];
  canManage: boolean;
};

export function Members({
  projectId,
  team,
  myRole,
}: {
  projectId: string;
  team: Team;
  myRole: string | null;
}) {
  const t = useTranslations('Project');
  const { run, busy, error } = useAction();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('COLLABORATOR');
  const [sent, setSent] = useState(false);
  const owner = myRole === 'OWNER';
  return (
    <section aria-labelledby="members-h" className="space-y-3">
      <h2 id="members-h" className="text-lg font-semibold">
        {t('members')}
      </h2>
      <ul className="divide-y rounded-md border text-sm">
        {team.members.map((m) => (
          <li key={m.userId} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <span>
              {m.name} <span className="text-muted-foreground">{m.email}</span>
            </span>
            {owner && m.role !== 'OWNER' ? (
              <span className="flex gap-2">
                <select
                  aria-label={t('roleFor', { name: m.name ?? '' })}
                  value={m.role}
                  disabled={busy}
                  onChange={(e) =>
                    run(() =>
                      api(`/api/v1/projects/${projectId}/members/${m.userId}`, {
                        method: 'PATCH',
                        body: { role: e.target.value },
                      }),
                    )
                  }
                  className="rounded-md border bg-background px-1 py-0.5"
                >
                  {['OWNER', 'MAINTAINER', 'COLLABORATOR'].map((r) => (
                    <option key={r} value={r}>
                      {t(`roles.${r}`)}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    run(() => api(`/api/v1/projects/${projectId}/members/${m.userId}`, { method: 'DELETE' }))
                  }
                >
                  {t('remove')}
                </Button>
              </span>
            ) : (
              <span className="text-muted-foreground">{t(`roles.${m.role}`)}</span>
            )}
          </li>
        ))}
      </ul>
      {team.canManage && (
        <>
          {team.invitations.length > 0 && (
            <ul className="space-y-1 text-sm">
              {team.invitations.map((i) => (
                <li key={i.id} className="flex items-center gap-3">
                  {t('invited', { email: i.email, role: t(`roles.${i.role}`) })}
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        api(`/api/v1/projects/${projectId}/invitations/${i.id}`, { method: 'DELETE' }),
                      )
                    }
                  >
                    {t('revoke')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              setSent(
                !!(await run(() =>
                  api(`/api/v1/projects/${projectId}/invitations`, {
                    method: 'POST',
                    body: { email, role },
                  }).then(() => true),
                )),
              );
              setEmail('');
            }}
          >
            <label className="space-y-1 text-sm">
              <span className="block font-medium">{t('inviteEmail')}</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-md border bg-background px-2 py-1"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="block font-medium">{t('role')}</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="rounded-md border bg-background px-2 py-1"
              >
                {['MAINTAINER', 'COLLABORATOR'].map((r) => (
                  <option key={r} value={r}>
                    {t(`roles.${r}`)}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" disabled={busy}>
              {t('invite')}
            </Button>
            {sent && (
              <span role="status" className="text-sm text-muted-foreground">
                {t('inviteSent')}
              </span>
            )}
          </form>
        </>
      )}
      <FormError code={error} />
    </section>
  );
}
