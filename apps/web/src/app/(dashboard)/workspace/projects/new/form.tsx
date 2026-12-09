'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Pip } from '@/components/brand/pip';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

export function NewProjectForm({ orgs }: { orgs: { id: string; name: string }[] }) {
  const t = useTranslations('Workspace');
  const router = useRouter();
  const { run, busy, error } = useAction();
  const [editing, setEditing] = useState(false);
  const [created, setCreated] = useState(false);
  const mood = created ? 'success' : busy ? 'building' : editing || error ? 'focused' : 'idea';
  return (
    <form
      className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6"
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
        if (p) {
          setCreated(true);
          router.push(`/workspace/projects/${p.id}`);
        }
      }}
    >
      <div className="flex items-start gap-3">
        <label className="min-w-0 flex-1 space-y-1.5 text-sm">
          <span className="block font-medium">{t('projectName')}</span>
          <span className="block text-xs text-muted-foreground">{t('projectNameHelp')}</span>
          <input
            className="field w-full"
            name="name"
            required
            minLength={2}
            maxLength={120}
            autoComplete="off"
            autoFocus
            onFocus={() => setEditing(true)}
            onBlur={() => setEditing(false)}
          />
        </label>
        <Pip mood={mood} animate className="size-16 shrink-0 sm:size-20" />
      </div>
      {orgs.length > 0 && (
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">{t('owner')}</span>
          <span className="block text-xs text-muted-foreground">{t('ownerHelp')}</span>
          <select className="field w-full" name="ownerOrgId">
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
      <Button type="submit" disabled={busy || created}>
        {busy ? t('creating') : t('createDraft')}
      </Button>
    </form>
  );
}
