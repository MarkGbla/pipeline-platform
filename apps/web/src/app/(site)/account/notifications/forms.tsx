'use client';

import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

type Pref = { type: string; essential: boolean; inApp: boolean; email: string };
const FREQ = ['IMMEDIATE', 'DAILY', 'WEEKLY', 'NEVER'] as const;

export function Preferences({ types }: { types: Pref[] }) {
  const t = useTranslations('NotificationSettings');
  const { run, busy, error } = useAction();
  const set = (type: string, body: object) =>
    run(() => api('/api/v1/me/notification-preferences', { method: 'PUT', body: { type, ...body } }));
  return (
    <div className="space-y-2">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b">
            <th className="py-2">{t('type')}</th>
            <th>{t('inApp')}</th>
            <th>{t('email')}</th>
          </tr>
        </thead>
        <tbody>
          {types.map((p) => (
            <tr key={p.type} className="border-b">
              <td className="py-2">
                {t(`types.${p.type.replace('.', '_')}`)}
                {p.essential && <span className="block text-xs text-muted-foreground">{t('essential')}</span>}
              </td>
              <td>
                <input
                  type="checkbox"
                  aria-label={t('inAppFor', { type: t(`types.${p.type.replace('.', '_')}`) })}
                  checked={p.inApp}
                  disabled={p.essential || busy}
                  onChange={(e) => set(p.type, { inApp: e.target.checked })}
                />
              </td>
              <td>
                <select
                  aria-label={t('emailFor', { type: t(`types.${p.type.replace('.', '_')}`) })}
                  value={p.email}
                  disabled={p.essential || busy}
                  onChange={(e) => set(p.type, { email: e.target.value })}
                  className="rounded-md border bg-background px-1 py-0.5"
                >
                  {FREQ.map((f) => (
                    <option key={f} value={f}>
                      {t(`freq.${f}`)}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <FormError code={error} />
    </div>
  );
}

export function ResumeEmail({ reason }: { reason: string }) {
  const t = useTranslations('NotificationSettings');
  const { run, busy } = useAction();
  return (
    <div role="alert" className="space-y-2 rounded-md border border-destructive p-3 text-sm">
      <p>{t('suppressed', { reason: reason.toLowerCase() })}</p>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => run(() => api('/api/v1/me/notification-preferences/resume-email', { method: 'POST' }))}
      >
        {t('resume')}
      </Button>
    </div>
  );
}
