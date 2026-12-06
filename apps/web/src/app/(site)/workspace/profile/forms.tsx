'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import { EmptyState } from '@/components/empty-state';

type Profile = {
  handle: string;
  headline: string | null;
  skills: string[];
  interests: string[];
  sdgInterests: number[];
  experience: 'NEW' | 'SOME' | 'EXPERIENCED' | null;
  availabilityHours: number | null;
  portfolioLinks: { label: string; url: string }[];
  publicFields: string[];
  publicAttribution: boolean;
};
const PUBLIC = ['name', 'headline', 'skills', 'interests', 'sdgInterests', 'portfolioLinks'] as const;
const field = 'w-full rounded-md border bg-background px-2 py-1';

export function ProfileForm({
  profile,
  skills,
  sdgs,
}: {
  profile: Profile | null;
  skills: { slug: string; name: string }[];
  sdgs: { id: number; title: string }[];
}) {
  const t = useTranslations('Profile');
  const { run, busy, error } = useAction();
  const [saved, setSaved] = useState(false);
  const [p, setP] = useState<Profile>(
    profile ?? {
      handle: '',
      headline: '',
      skills: [],
      interests: [],
      sdgInterests: [],
      experience: null,
      availabilityHours: null,
      portfolioLinks: [],
      publicFields: [],
      publicAttribution: false,
    },
  );
  const toggle = <K extends 'skills' | 'publicFields'>(k: K, v: string) =>
    setP({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] });
  return (
    <form
      aria-labelledby="pf-h"
      className="max-w-2xl space-y-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        void run(async () => {
          await api('/api/v1/me/contributor-profile', {
            method: 'PUT',
            body: { ...p, headline: p.headline || null },
          });
          setSaved(true);
        });
      }}
    >
      <h2 id="pf-h" className="text-lg font-semibold">
        {t('profile')}
      </h2>
      <label className="block space-y-1">
        <span className="font-medium">{t('handle')}</span>
        <input
          required
          minLength={3}
          maxLength={30}
          value={p.handle}
          onChange={(e) => setP({ ...p, handle: e.target.value })}
          className={field}
        />
        <span className="text-xs text-muted-foreground">{t('handleHelp')}</span>
      </label>
      <label className="block space-y-1">
        <span className="font-medium">{t('headline')}</span>
        <input
          maxLength={160}
          value={p.headline ?? ''}
          onChange={(e) => setP({ ...p, headline: e.target.value })}
          className={field}
        />
      </label>
      <fieldset className="space-y-1">
        <legend className="font-medium">{t('skills')}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {skills.map((k) => (
            <label key={k.slug} className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={p.skills.includes(k.slug)}
                onChange={() => toggle('skills', k.slug)}
              />
              {k.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1">
        <span className="font-medium">{t('interests')}</span>
        <input
          value={p.interests.join(', ')}
          onChange={(e) =>
            setP({
              ...p,
              interests: e.target.value
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean)
                .slice(0, 20),
            })
          }
          className={field}
        />
        <span className="text-xs text-muted-foreground">{t('interestsHelp')}</span>
      </label>
      <label className="block space-y-1">
        <span className="font-medium">{t('sdgInterests')}</span>
        <select
          multiple
          value={p.sdgInterests.map(String)}
          onChange={(e) =>
            setP({ ...p, sdgInterests: [...e.target.selectedOptions].map((o) => Number(o.value)) })
          }
          className={`${field} h-32`}
        >
          {sdgs.map((g) => (
            <option key={g.id} value={g.id}>
              {g.id}. {g.title}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-4">
        <label className="space-y-1">
          <span className="block font-medium">{t('experience')}</span>
          <select
            value={p.experience ?? ''}
            onChange={(e) => setP({ ...p, experience: (e.target.value || null) as Profile['experience'] })}
            className="rounded-md border bg-background px-2 py-1"
          >
            <option value="">—</option>
            {(['NEW', 'SOME', 'EXPERIENCED'] as const).map((x) => (
              <option key={x} value={x}>
                {t(`levels.${x}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="block font-medium">{t('availability')}</span>
          <input
            type="number"
            min={0}
            max={80}
            value={p.availabilityHours ?? ''}
            onChange={(e) =>
              setP({ ...p, availabilityHours: e.target.value === '' ? null : Number(e.target.value) })
            }
            className="w-24 rounded-md border bg-background px-2 py-1"
          />
        </label>
      </div>
      <fieldset className="space-y-2">
        <legend className="font-medium">{t('links')}</legend>
        {p.portfolioLinks.map((l, i) => (
          <div key={i} className="flex gap-2">
            <input
              aria-label={t('linkLabel')}
              value={l.label}
              maxLength={60}
              onChange={(e) =>
                setP({
                  ...p,
                  portfolioLinks: p.portfolioLinks.map((x, j) =>
                    j === i ? { ...x, label: e.target.value } : x,
                  ),
                })
              }
              className="w-40 rounded-md border bg-background px-2 py-1"
            />
            <input
              aria-label={t('linkUrl')}
              type="url"
              pattern="https://.*"
              value={l.url}
              onChange={(e) =>
                setP({
                  ...p,
                  portfolioLinks: p.portfolioLinks.map((x, j) =>
                    j === i ? { ...x, url: e.target.value } : x,
                  ),
                })
              }
              className={field}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setP({ ...p, portfolioLinks: p.portfolioLinks.filter((_, j) => j !== i) })}
            >
              {t('remove')}
            </Button>
          </div>
        ))}
        {p.portfolioLinks.length < 10 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setP({ ...p, portfolioLinks: [...p.portfolioLinks, { label: '', url: 'https://' }] })
            }
          >
            {t('addLink')}
          </Button>
        )}
      </fieldset>
      <fieldset className="space-y-1 rounded-md border p-3">
        <legend className="px-1 font-medium">{t('publicTitle')}</legend>
        <p className="text-xs text-muted-foreground">{t('publicHelp')}</p>
        {PUBLIC.map((f) => (
          <label key={f} className="mr-4 inline-flex items-center gap-1">
            <input
              type="checkbox"
              checked={p.publicFields.includes(f)}
              onChange={() => toggle('publicFields', f)}
            />
            {t(`fields.${f}`)}
          </label>
        ))}
        <label className="flex items-center gap-1 pt-2">
          <input
            type="checkbox"
            checked={p.publicAttribution}
            onChange={(e) => setP({ ...p, publicAttribution: e.target.checked })}
          />
          {t('publicAttribution')}
        </label>
      </fieldset>
      <FormError code={error} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          {t('save')}
        </Button>
        {saved && <span role="status">{t('saved')}</span>}
      </div>
    </form>
  );
}

export function Claim({ githubLinked, claimable }: { githubLinked: boolean; claimable: number }) {
  const t = useTranslations('Profile');
  const { run, busy, error } = useAction();
  if (!githubLinked) return <p className="text-sm text-muted-foreground">{t('linkGitHub')}</p>;
  if (!claimable) return null;
  return (
    <div className="space-y-1 text-sm">
      <p>{t('claimable', { n: claimable })}</p>
      <Button
        size="sm"
        disabled={busy}
        onClick={() => run(() => api('/api/v1/me/contributions/claim', { method: 'POST' }))}
      >
        {t('claim')}
      </Button>
      <FormError code={error} />
    </div>
  );
}

type Assignment = {
  id: string;
  status: string;
  taskId: string;
  title: string;
  project: string;
  taskState: string;
  prs: number;
};

function Submit({ taskId }: { taskId: string }) {
  const t = useTranslations('Profile');
  const { run, busy, error } = useAction();
  const [url, setUrl] = useState('');
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => api(`/api/v1/tasks/${taskId}/submit`, { method: 'POST', body: url ? { url } : {} }));
      }}
    >
      <input
        type="url"
        pattern="https://.*"
        placeholder={t('submissionUrl')}
        aria-label={t('submissionUrl')}
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className="w-64 rounded-md border bg-background px-2 py-1"
      />
      <Button size="sm" type="submit" disabled={busy}>
        {t('submit')}
      </Button>
      <FormError code={error} />
    </form>
  );
}

export function MyWork({ assignments }: { assignments: Assignment[] }) {
  const t = useTranslations('Profile');
  const { run, busy, error } = useAction();
  return (
    <section aria-labelledby="work-h" className="space-y-3 text-sm">
      <h2 id="work-h" className="text-lg font-semibold">
        {t('myWork')}
      </h2>
      {assignments.length === 0 ? (
        <p className="text-muted-foreground">
          {t('noWork')}{' '}
          <Link href="/tasks" className="underline">
            {t('findTasks')}
          </Link>
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {assignments.map((a) => (
            <li key={a.id} className="space-y-2 p-3">
              <p>
                <span className="font-medium">{a.title}</span> · {a.project}{' '}
                <span className="text-muted-foreground">
                  ({a.status === 'REQUESTED' ? t('awaiting') : t(`taskStates.${a.taskState}`)})
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {a.status === 'APPROVED' && a.taskState === 'ASSIGNED' && (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => run(() => api(`/api/v1/tasks/${a.taskId}/start`, { method: 'POST' }))}
                  >
                    {t('start')}
                  </Button>
                )}
                {a.status === 'APPROVED' &&
                  (a.taskState === 'IN_PROGRESS' || a.taskState === 'CHANGES_REQUESTED') && (
                    <Submit taskId={a.taskId} />
                  )}
                {a.prs > 0 && (
                  <span className="text-xs text-muted-foreground">{t('prsLinked', { n: a.prs })}</span>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => run(() => api(`/api/v1/assignments/${a.id}/withdraw`, { method: 'POST' }))}
                >
                  {t('withdraw')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <FormError code={error} />
    </section>
  );
}

type Item = {
  id: string;
  title: string;
  type: string;
  status: string;
  project: string;
  openCorrection: boolean;
};

function CorrectionForm({ item, onDone }: { item: Item; onDone: () => void }) {
  const t = useTranslations('Profile');
  const { run, busy, error } = useAction();
  const [reason, setReason] = useState('');
  const action = item.status === 'REVOKED' ? 'restore' : 'hide';
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await api(`/api/v1/contributions/${item.id}/corrections`, {
            method: 'POST',
            body: { reason, proposal: { action } },
          });
          onDone();
        });
      }}
    >
      <label className="block text-xs">
        {item.status === 'REVOKED' ? t('appealReason') : t('correctionReason')}
        <textarea
          required
          minLength={10}
          maxLength={2000}
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 w-full rounded-md border bg-background p-1"
        />
      </label>
      <FormError code={error} />
      <Button size="sm" type="submit" disabled={busy}>
        {item.status === 'REVOKED' ? t('appeal') : t('requestHide')}
      </Button>
    </form>
  );
}

export function Contributions({ items }: { items: Item[] }) {
  const t = useTranslations('Profile');
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section aria-labelledby="contrib-h" className="space-y-3 text-sm">
      <h2 id="contrib-h" className="text-lg font-semibold">
        {t('contributions')}
      </h2>
      {items.length === 0 ? (
        <EmptyState size="sm" seed={13} title={t('noContributions')} />
      ) : (
        <ul className="divide-y rounded-md border">
          {items.map((c) => (
            <li key={c.id} className="space-y-2 p-3">
              <div className="flex flex-wrap justify-between gap-2">
                <span>
                  <span className="font-medium">{c.title}</span> · {c.project}
                </span>
                <span className="text-muted-foreground">
                  {t(`contributionStatus.${c.status}`)}
                  {c.openCorrection && ` · ${t('correctionPending')}`}
                </span>
              </div>
              {!c.openCorrection &&
                (open === c.id ? (
                  <CorrectionForm item={c} onDone={() => setOpen(null)} />
                ) : (
                  <Button size="xs" variant="ghost" onClick={() => setOpen(c.id)}>
                    {c.status === 'REVOKED' ? t('appeal') : t('requestCorrection')}
                  </Button>
                ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
