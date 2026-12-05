'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

export function NewProjectForm({ orgs }: { orgs: { id: string; name: string }[] }) {
  const t = useTranslations('Workspace');
  const router = useRouter();
  const { run, busy, error } = useAction();
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const org = String(fd.get('ownerOrgId') || '');
        const p = await run(
          () =>
            api<{ id: string }>('/api/v1/projects', {
              method: 'POST',
              body: { name: String(fd.get('name')), ...(org ? { ownerOrgId: org } : {}) },
            }),
          { refresh: false },
        );
        if (p) router.push(`/workspace/projects/${p.id}`);
      }}
    >
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t('projectName')}</span>
        <input
          name="name"
          required
          minLength={2}
          maxLength={120}
          className="w-full rounded-md border bg-background px-2 py-1.5"
        />
      </label>
      {orgs.length > 0 && (
        <label className="block space-y-1 text-sm">
          <span className="font-medium">{t('owner')}</span>
          <select name="ownerOrgId" className="w-full rounded-md border bg-background px-2 py-1.5">
            <option value="">{t('ownerMe')}</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <FormError code={error} />
      <Button type="submit" disabled={busy}>
        {t('createDraft')}
      </Button>
    </form>
  );
}
