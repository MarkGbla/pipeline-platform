'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';

type Draft = {
  id: string;
  revision: number;
  name: string;
  summary: string | null;
  problem: string | null;
  intendedUsers: string | null;
  category: string | null;
  maturity: string | null;
  license: string | null;
  links: Record<string, string>;
  sdgs: { sdgId: number; rationale: string | null }[];
};
type Fields = Omit<Draft, 'id' | 'revision'>;

const STEPS = ['basics', 'purpose', 'repository', 'attestation', 'review'] as const;
const CATEGORIES = ['OPEN_SOFTWARE', 'OPEN_CONTENT', 'OPEN_DATA', 'OPEN_AI_MODEL'];
const MATURITY = ['IDEA', 'PROTOTYPE', 'PILOT', 'PRODUCTION', 'SCALING'];
const input = 'w-full rounded-md border bg-background px-2 py-1.5 text-sm';

/** Onboarding wizard: basics → purpose and SDGs → repository → attestation → review and submit. Autosaves. */
export function Wizard(props: {
  project: Draft;
  sdgOptions: { id: number; label: string }[];
  attested: boolean;
  attestation: { version: string; text: string };
  isOwner: boolean;
  repositories: ReactNode;
}) {
  const t = useTranslations('Wizard');
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Fields>(() => {
    const { id: _i, revision: _r, ...f } = props.project;
    return f;
  });
  const revision = useRef(props.project.revision);
  const dirty = useRef<Partial<Fields>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function save() {
    const patch = dirty.current;
    if (!Object.keys(patch).length) return true;
    dirty.current = {};
    setSaveState('saving');
    try {
      const res = await api<{ revision: number }>(`/api/v1/projects/${props.project.id}`, {
        method: 'PATCH',
        body: {
          revision: revision.current,
          ...patch,
          ...(patch.links
            ? { links: Object.fromEntries(Object.entries(patch.links).filter(([, v]) => v)) }
            : {}),
        },
      });
      revision.current = res.revision;
      setSaveState('saved');
      setError(null);
      return true;
    } catch (e) {
      dirty.current = { ...patch, ...dirty.current };
      setSaveState('error');
      setError(e instanceof ApiError ? e.code : 'request.failed');
      return false;
    }
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  function set<K extends keyof Fields>(k: K, v: Fields[K]) {
    setForm((f) => ({ ...f, [k]: v }));
    dirty.current = { ...dirty.current, [k]: v };
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 800);
  }
  const text = (k: 'summary' | 'problem' | 'intendedUsers' | 'license', v: string) =>
    set(k, v.trim() === '' ? null : v);

  const missing = [
    !form.summary && 'summary',
    !form.problem && 'problem',
    !form.category && 'category',
    form.sdgs.length === 0 && 'sdgs',
    !props.attested && 'attestation',
  ].filter(Boolean) as string[];

  const go = async (n: number) => {
    clearTimeout(timer.current);
    if (await save()) setStep(n);
  };

  return (
    <section aria-labelledby="wizard-h" className="space-y-6">
      <h2 id="wizard-h" className="sr-only">
        {t('title')}
      </h2>
      <ol className="flex flex-wrap gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-current={i === step ? 'step' : undefined}
              className="rounded-md border px-2 py-1 aria-[current=step]:bg-muted aria-[current=step]:font-medium"
            >
              {i + 1}. {t(`steps.${s}`)}
            </button>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {saveState === 'saving' ? t('saving') : saveState === 'saved' ? t('saved') : ''}
      </p>
      <FormError code={error} />

      {STEPS[step] === 'basics' && (
        <div className="space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t('name')}</span>
            <input
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              minLength={2}
              maxLength={120}
              className={input}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t('summary')}</span>
            <textarea
              value={form.summary ?? ''}
              onChange={(e) => text('summary', e.target.value)}
              maxLength={500}
              rows={2}
              className={input}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t('category')}</span>
              <select
                value={form.category ?? ''}
                onChange={(e) => set('category', e.target.value || null)}
                className={input}
              >
                <option value="">—</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`categories.${c}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t('maturity')}</span>
              <select
                value={form.maturity ?? ''}
                onChange={(e) => set('maturity', e.target.value || null)}
                className={input}
              >
                <option value="">—</option>
                {MATURITY.map((c) => (
                  <option key={c} value={c}>
                    {t(`maturities.${c}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t('license')}</span>
              <input
                value={form.license ?? ''}
                onChange={(e) => text('license', e.target.value)}
                placeholder="MIT, Apache-2.0…"
                maxLength={100}
                className={input}
              />
            </label>
          </div>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-1 text-sm font-medium">{t('links')}</legend>
            {(['website', 'source', 'docs', 'demo'] as const).map((k) => (
              <label key={k} className="block space-y-1 text-sm">
                <span>{t(`linkLabels.${k}`)}</span>
                <input
                  type="url"
                  value={form.links[k] ?? ''}
                  onChange={(e) => set('links', { ...form.links, [k]: e.target.value })}
                  placeholder="https://"
                  className={input}
                />
              </label>
            ))}
          </fieldset>
        </div>
      )}

      {STEPS[step] === 'purpose' && (
        <div className="space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t('problem')}</span>
            <textarea
              value={form.problem ?? ''}
              onChange={(e) => text('problem', e.target.value)}
              maxLength={4000}
              rows={5}
              className={input}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t('intendedUsers')}</span>
            <textarea
              value={form.intendedUsers ?? ''}
              onChange={(e) => text('intendedUsers', e.target.value)}
              maxLength={2000}
              rows={3}
              className={input}
            />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t('sdgs')}</legend>
            <p className="text-xs text-muted-foreground">{t('sdgsHelp')}</p>
            <div className="grid gap-1 sm:grid-cols-2">
              {props.sdgOptions.map((o) => {
                const on = form.sdgs.some((s) => s.sdgId === o.id);
                return (
                  <label key={o.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && form.sdgs.length >= 5}
                      onChange={() =>
                        set(
                          'sdgs',
                          on
                            ? form.sdgs.filter((s) => s.sdgId !== o.id)
                            : [...form.sdgs, { sdgId: o.id, rationale: null }],
                        )
                      }
                    />
                    {o.label}
                  </label>
                );
              })}
            </div>
            {form.sdgs.map((s) => (
              <label key={s.sdgId} className="block space-y-1 text-sm">
                <span>
                  {t('sdgRationale', {
                    sdg: props.sdgOptions.find((o) => o.id === s.sdgId)?.label ?? s.sdgId,
                  })}
                </span>
                <textarea
                  value={s.rationale ?? ''}
                  onChange={(e) =>
                    set(
                      'sdgs',
                      form.sdgs.map((x) =>
                        x.sdgId === s.sdgId ? { ...x, rationale: e.target.value || null } : x,
                      ),
                    )
                  }
                  maxLength={1000}
                  rows={2}
                  className={input}
                />
              </label>
            ))}
          </fieldset>
        </div>
      )}

      {STEPS[step] === 'repository' && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{t('repositoryHelp')}</p>
          {props.repositories}
        </div>
      )}

      {STEPS[step] === 'attestation' && (
        <Attestation
          projectId={props.project.id}
          attested={props.attested}
          attestation={props.attestation}
          isOwner={props.isOwner}
        />
      )}

      {STEPS[step] === 'review' && (
        <div className="space-y-3">
          {missing.length ? (
            <div>
              <p className="text-sm font-medium">{t('missingTitle')}</p>
              <ul className="mt-1 list-disc pl-5 text-sm">
                {missing.map((m) => (
                  <li key={m}>{t(`missing.${m}`)}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm">{t('ready')}</p>
          )}
          <Button
            disabled={missing.length > 0 || !props.isOwner}
            onClick={async () => {
              if (!(await save())) return;
              try {
                await api(`/api/v1/projects/${props.project.id}/submit`, { method: 'POST' });
                router.refresh();
              } catch (e) {
                setError(e instanceof ApiError ? e.code : 'request.failed');
              }
            }}
          >
            {t('submit')}
          </Button>
          {!props.isOwner && <p className="text-xs text-muted-foreground">{t('ownerSubmits')}</p>}
        </div>
      )}

      <div className="flex gap-2">
        {step > 0 && (
          <Button variant="outline" onClick={() => go(step - 1)}>
            {t('back')}
          </Button>
        )}
        {step < STEPS.length - 1 && <Button onClick={() => go(step + 1)}>{t('next')}</Button>}
      </div>
    </section>
  );
}

function Attestation({
  projectId,
  attested,
  attestation,
  isOwner,
}: {
  projectId: string;
  attested: boolean;
  attestation: { version: string; text: string };
  isOwner: boolean;
}) {
  const t = useTranslations('Wizard');
  const router = useRouter();
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <blockquote className="rounded-md border bg-muted/40 p-3 text-sm whitespace-pre-wrap">
        {attestation.text}
      </blockquote>
      {attested ? (
        <p role="status" className="text-sm font-medium">
          {t('attested')}
        </p>
      ) : isOwner ? (
        <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />{' '}
            {t('agree')}
          </label>
          <FormError code={error} />
          <Button
            disabled={!agree}
            onClick={async () => {
              try {
                await api(`/api/v1/projects/${projectId}/attestation`, {
                  method: 'POST',
                  body: { textVersion: attestation.version },
                });
                router.refresh();
              } catch (e) {
                setError(e instanceof ApiError ? e.code : 'request.failed');
              }
            }}
          >
            {t('attest')}
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t('ownerAttests')}</p>
      )}
    </div>
  );
}
