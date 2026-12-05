'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

const input = 'w-full rounded-md border bg-background px-2 py-1.5 text-sm';

type Profile = {
  displayName: string | null;
  bio: string | null;
  timezone: string | null;
  showName: boolean;
  showBio: boolean;
} | null;

export function ProfileForm({ profile, fallbackName }: { profile: Profile; fallbackName: string | null }) {
  const t = useTranslations('Account');
  const { run, busy, error } = useAction();
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const body = {
          displayName: String(fd.get('displayName') || '') || null,
          bio: String(fd.get('bio') || '') || null,
          timezone: String(fd.get('timezone') || 'UTC'),
          showName: fd.get('showName') === 'on',
          showBio: fd.get('showBio') === 'on',
        };
        setSaved(!!(await run(() => api('/api/v1/me', { method: 'PATCH', body }).then(() => true))));
      }}
    >
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t('displayName')}</span>
        <input
          name="displayName"
          defaultValue={profile?.displayName ?? fallbackName ?? ''}
          maxLength={80}
          className={input}
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t('bio')}</span>
        <textarea name="bio" defaultValue={profile?.bio ?? ''} maxLength={1000} rows={3} className={input} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t('timezone')}</span>
        <input
          name="timezone"
          defaultValue={profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone}
          className={input}
        />
      </label>
      <fieldset className="space-y-1 text-sm">
        <legend className="font-medium">{t('visibility')}</legend>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="showName" defaultChecked={profile?.showName ?? true} /> {t('showName')}
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="showBio" defaultChecked={profile?.showBio ?? true} /> {t('showBio')}
        </label>
      </fieldset>
      <FormError code={error} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          {t('save')}
        </Button>
        {saved && (
          <span role="status" className="text-sm text-muted-foreground">
            {t('saved')}
          </span>
        )}
      </div>
    </form>
  );
}

export function SessionList({
  sessions,
}: {
  sessions: { id: string; current: boolean; userAgent: string | null; expires: string }[];
}) {
  const t = useTranslations('Account');
  const { run, busy, error } = useAction();
  return (
    <div className="space-y-3">
      <ul className="divide-y rounded-md border text-sm">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 p-3">
            <span>
              <span className="block">{s.userAgent ?? t('unknownDevice')}</span>
              <span className="text-xs text-muted-foreground">
                {s.current ? t('thisDevice') : t('expires', { date: s.expires })}
              </span>
            </span>
            {!s.current && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => run(() => api(`/api/v1/me/sessions/${s.id}`, { method: 'DELETE' }))}
              >
                {t('revoke')}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {sessions.length > 1 && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => run(() => api('/api/v1/me/sessions/revoke', { method: 'POST' }))}
        >
          {t('revokeOthers')}
        </Button>
      )}
      <FormError code={error} />
    </div>
  );
}

export function TotpSetup() {
  const t = useTranslations('Account');
  const { run, busy, error } = useAction();
  const [pending, setPending] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [code, setCode] = useState('');
  if (!pending)
    return (
      <div className="space-y-2">
        <p className="text-sm">{t('totpWhy')}</p>
        <Button
          disabled={busy}
          onClick={async () =>
            setPending(
              (await run(
                () => api<{ secret: string; otpauthUri: string }>('/api/v1/me/totp', { method: 'POST' }),
                { refresh: false },
              )) ?? null,
            )
          }
        >
          {t('totpStart')}
        </Button>
        <FormError code={error} />
      </div>
    );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => api('/api/v1/me/totp/confirm', { method: 'POST', body: { code } }));
      }}
    >
      <p className="text-sm">{t('totpAdd')}</p>
      <p className="rounded-md border bg-muted p-2 font-mono text-sm break-all">{pending.secret}</p>
      <a href={pending.otpauthUri} className="text-sm underline">
        {t('totpOpenApp')}
      </a>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t('totpCode')}</span>
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          className="w-32 rounded-md border bg-background px-2 py-1 font-mono tracking-widest"
        />
      </label>
      <FormError code={error} />
      <Button type="submit" disabled={busy || code.length !== 6}>
        {t('totpConfirm')}
      </Button>
    </form>
  );
}

export function DeletionRequest({ pending }: { pending: boolean }) {
  const t = useTranslations('Account');
  const { run, busy, error } = useAction();
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  if (pending) return <p className="text-sm">{t('deletionPending')}</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm">{t('deletionWhat')}</p>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t('deletionNote')}</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={2000}
          rows={2}
          className={input}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />{' '}
        {t('deletionConfirm')}
      </label>
      <FormError code={error} />
      <Button
        variant="destructive"
        disabled={busy || !confirm}
        onClick={() =>
          run(() => api('/api/v1/me/deletion-request', { method: 'POST', body: { note: note || undefined } }))
        }
      >
        {t('deletionSubmit')}
      </Button>
    </div>
  );
}

export function DataRequests({
  requests,
}: {
  requests: {
    id: string;
    type: string;
    status: string;
    createdAt: string;
    dueAt: string | null;
    resolution: string | null;
  }[];
}) {
  const t = useTranslations('Account');
  const { run, busy, error } = useAction();
  const [type, setType] = useState<'CORRECTION' | 'OBJECTION'>('CORRECTION');
  const [note, setNote] = useState('');
  return (
    <div className="space-y-3 text-sm">
      <p>
        <a href="/api/v1/me/export" download className="font-medium underline">
          {t('downloadData')}
        </a>{' '}
        <span className="text-muted-foreground">{t('downloadHelp')}</span>
      </p>
      <fieldset className="space-y-2">
        <legend className="font-medium">{t('requestTitle')}</legend>
        <label className="block">
          {t('requestType')}
          <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className={input}>
            <option value="CORRECTION">{t('requestTypes.CORRECTION')}</option>
            <option value="OBJECTION">{t('requestTypes.OBJECTION')}</option>
          </select>
        </label>
        <label className="block">
          {t('requestNote')}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            rows={2}
            className={input}
          />
        </label>
        <FormError code={error} />
        <Button
          size="sm"
          disabled={busy || !note.trim()}
          onClick={() => run(() => api('/api/v1/me/data-requests', { method: 'POST', body: { type, note } }))}
        >
          {t('requestSend')}
        </Button>
      </fieldset>
      {requests.length > 0 && (
        <ul className="space-y-1">
          {requests.map((r) => (
            <li key={r.id}>
              {t(`requestTypes.${r.type}`)} · {t(`requestStatus.${r.status}`)} · {r.createdAt.slice(0, 10)}
              {r.resolution && ` · ${r.resolution}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
