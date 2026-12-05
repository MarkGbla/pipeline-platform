'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

const TYPES = ['NGO', 'GOVERNMENT', 'COMPANY', 'ACADEMIC', 'FUNDER', 'OTHER'];
const field = 'w-full rounded-md border bg-background px-2 py-1.5 text-sm';

export default function NewOrg() {
  const t = useTranslations('Orgs');
  const router = useRouter();
  const { run, busy, error } = useAction();
  return (
    <main className="max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold">{t('new')}</h1>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const website = String(fd.get('website') || '');
          const description = String(fd.get('description') || '');
          const org = await run(
            () =>
              api<{ id: string }>('/api/v1/orgs', {
                method: 'POST',
                body: {
                  name: String(fd.get('name')),
                  type: String(fd.get('type')),
                  ...(website ? { website } : {}),
                  ...(description ? { description } : {}),
                },
              }),
            { refresh: false },
          );
          if (org) router.push(`/workspace/orgs/${org.id}`);
        }}
      >
        <label className="block space-y-1 text-sm">
          <span className="font-medium">{t('name')}</span>
          <input name="name" required minLength={2} maxLength={120} className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">{t('type')}</span>
          <select name="type" required className={field}>
            {TYPES.map((x) => (
              <option key={x} value={x}>
                {t(`types.${x}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">{t('website')}</span>
          <input name="website" type="url" placeholder="https://" className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">{t('description')}</span>
          <textarea name="description" rows={3} maxLength={2000} className={field} />
        </label>
        <FormError code={error} />
        <Button type="submit" disabled={busy}>
          {t('create')}
        </Button>
      </form>
    </main>
  );
}
