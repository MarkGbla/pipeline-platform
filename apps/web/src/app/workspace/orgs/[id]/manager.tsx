'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

const ROLES = ['OWNER', 'ADMIN', 'MEMBER', 'FUNDING_APPROVER'];
const field = 'rounded-md border bg-background px-2 py-1 text-sm';

export function OrgManager(props: {
  org: { id: string; name: string; website: string | null; description: string | null; revision: number };
  members: { userId: string; role: string; name: string | null; email: string | null }[];
  invitations: { id: string; email: string; role: string }[];
  myRole: string | null;
  myUserId: string;
}) {
  const t = useTranslations('Orgs');
  const router = useRouter();
  const { run, busy, error } = useAction();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('MEMBER');
  const owner = props.myRole === 'OWNER';
  const manage = owner || props.myRole === 'ADMIN';
  const base = `/api/v1/orgs/${props.org.id}`;

  return (
    <div className="space-y-8">
      {manage && (
        <section aria-labelledby="settings-h" className="space-y-3">
          <h2 id="settings-h" className="text-lg font-semibold">
            {t('settings')}
          </h2>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              void run(() =>
                api(base, {
                  method: 'PATCH',
                  body: {
                    revision: props.org.revision,
                    name: String(fd.get('name')),
                    website: String(fd.get('website') || '') || null,
                    description: String(fd.get('description') || '') || null,
                  },
                }),
              );
            }}
          >
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t('name')}</span>
              <input
                name="name"
                defaultValue={props.org.name}
                required
                minLength={2}
                maxLength={120}
                className={`${field} w-full`}
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t('website')}</span>
              <input
                name="website"
                type="url"
                defaultValue={props.org.website ?? ''}
                className={`${field} w-full`}
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t('description')}</span>
              <textarea
                name="description"
                defaultValue={props.org.description ?? ''}
                rows={3}
                maxLength={2000}
                className={`${field} w-full`}
              />
            </label>
            <Button type="submit" disabled={busy}>
              {t('save')}
            </Button>
          </form>
        </section>
      )}

      <section aria-labelledby="members-h" className="space-y-3">
        <h2 id="members-h" className="text-lg font-semibold">
          {t('members')}
        </h2>
        <ul className="divide-y rounded-md border text-sm">
          {props.members.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <span>
                {m.name} <span className="text-muted-foreground">{m.email}</span>
              </span>
              <span className="flex items-center gap-2">
                {manage && m.userId !== props.myUserId && (m.role !== 'OWNER' || owner) ? (
                  <select
                    aria-label={t('roleFor', { name: m.name ?? '' })}
                    value={m.role}
                    disabled={busy}
                    onChange={(e) =>
                      run(() =>
                        api(`${base}/members/${m.userId}`, {
                          method: 'PATCH',
                          body: { role: e.target.value },
                        }),
                      )
                    }
                    className={field}
                  >
                    {ROLES.filter((r) => owner || r !== 'OWNER').map((r) => (
                      <option key={r} value={r}>
                        {t(`roles.${r}`)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-muted-foreground">{t(`roles.${m.role}`)}</span>
                )}
                {owner && m.userId !== props.myUserId && (
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        api(`${base}/ownership-transfer`, { method: 'POST', body: { toUserId: m.userId } }),
                      )
                    }
                  >
                    {t('transfer')}
                  </Button>
                )}
                {(manage || m.userId === props.myUserId) && (
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={busy}
                    onClick={async () => {
                      await run(() => api(`${base}/members/${m.userId}`, { method: 'DELETE' }), {
                        refresh: m.userId !== props.myUserId,
                      });
                      if (m.userId === props.myUserId) router.push('/workspace');
                    }}
                  >
                    {m.userId === props.myUserId ? t('leave') : t('remove')}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
        {manage && (
          <>
            {props.invitations.length > 0 && (
              <ul className="space-y-1 text-sm">
                {props.invitations.map((i) => (
                  <li key={i.id} className="flex items-center gap-3">
                    {t('invited', {
                      email: i.email,
                      role: i.role === 'OWNER_TRANSFER' ? t('transferPending') : t(`roles.${i.role}`),
                    })}
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => run(() => api(`${base}/invitations/${i.id}`, { method: 'DELETE' }))}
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
                await run(() => api(`${base}/invitations`, { method: 'POST', body: { email, role } }));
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
                  className={field}
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="block font-medium">{t('role')}</span>
                <select value={role} onChange={(e) => setRole(e.target.value)} className={field}>
                  {ROLES.filter((r) => owner || r !== 'OWNER').map((r) => (
                    <option key={r} value={r}>
                      {t(`roles.${r}`)}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" disabled={busy}>
                {t('invite')}
              </Button>
            </form>
          </>
        )}
        <FormError code={error} />
      </section>
    </div>
  );
}
