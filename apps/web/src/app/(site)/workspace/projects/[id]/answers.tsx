'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import { useOptionLabel } from '@/lib/option-label';

type Q = {
  id: string;
  indicator: string | null;
  text: string;
  help?: string;
  required: boolean;
  answerType: string;
  options?: string[];
};

type Value = unknown;
const empty = (q: Q): Value =>
  q.answerType === 'multi_choice' || q.answerType === 'url_list'
    ? []
    : q.answerType === 'boolean'
      ? false
      : '';

/**
 * The owner's own answers for one indicator, shown inside that indicator. Edits stay local until one Save, which
 * names what it saves; leaving with unsaved edits asks first.
 */
export function IndicatorAnswers({
  projectId,
  indicator,
  questions,
  answers,
  canEdit,
}: {
  projectId: string;
  indicator: string;
  questions: Q[];
  answers: { questionId: string; value: unknown; verified: boolean }[];
  canEdit: boolean;
}) {
  const t = useTranslations('Dashboard');
  const { run, busy, error } = useAction();
  const saved = Object.fromEntries(answers.map((a) => [a.questionId, a]));
  const [values, setValues] = useState<Record<string, Value>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, saved[q.id]?.value ?? empty(q)])),
  );
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (!dirty.size) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = (id: string, v: Value) => {
    setValues((x) => ({ ...x, [id]: v }));
    setDirty((d) => new Set(d).add(id));
    setJustSaved(false);
  };
  const save = () =>
    run(async () => {
      for (const id of dirty) {
        await api(`/api/v1/projects/${projectId}/answers/${id}`, {
          method: 'PUT',
          body: { value: values[id] },
        });
        setDirty((d) => {
          const n = new Set(d);
          n.delete(id);
          return n;
        });
      }
      setJustSaved(true);
    });

  return (
    <form
      className="space-y-5"
      aria-labelledby={`ans-${indicator}-h`}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="space-y-1">
        <h3 id={`ans-${indicator}-h`} className="text-sm font-medium">
          {t('yourAnswers')}
        </h3>
        <p className="max-w-[70ch] text-xs text-muted-foreground">{t('yourAnswersHelp')}</p>
      </div>
      {questions.map((q) => (
        <Answer
          key={q.id}
          q={q}
          value={values[q.id]}
          onChange={(v) => set(q.id, v)}
          status={dirty.has(q.id) || !saved[q.id] ? null : saved[q.id]?.verified ? 'verified' : 'pending'}
          canEdit={canEdit}
        />
      ))}
      {canEdit && (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <Button type="submit" size="sm" disabled={busy || dirty.size === 0}>
            {busy ? t('saving') : t('saveIndicator', { n: indicator })}
          </Button>
          <span aria-live="polite" className="text-xs text-muted-foreground">
            {dirty.size > 0 ? t('unsaved', { n: dirty.size }) : justSaved ? t('savedAll') : ''}
          </span>
          <FormError code={error} />
        </div>
      )}
    </form>
  );
}

function Answer({
  q,
  value,
  onChange,
  status,
  canEdit,
}: {
  q: Q;
  value: Value;
  onChange: (v: Value) => void;
  status: 'verified' | 'pending' | null;
  canEdit: boolean;
}) {
  const t = useTranslations('Dashboard');
  const label = useOptionLabel();
  const setValue = onChange;
  const id = `q-${q.id}`;
  const field = 'field w-full [&:is(textarea)]:h-auto [&:is(textarea)]:py-2';
  const control = (() => {
    switch (q.answerType) {
      case 'long_text':
        return (
          <textarea
            id={id}
            rows={3}
            maxLength={10_000}
            value={String(value)}
            disabled={!canEdit}
            onChange={(e) => setValue(e.target.value)}
            className={field}
          />
        );
      case 'boolean':
        return (
          <input
            id={id}
            type="checkbox"
            checked={!!value}
            disabled={!canEdit}
            onChange={(e) => setValue(e.target.checked)}
          />
        );
      case 'single_choice':
        return (
          <select
            id={id}
            value={String(value)}
            disabled={!canEdit}
            onChange={(e) => setValue(e.target.value)}
            className={field}
          >
            <option value="">{t('choose')}</option>
            {q.options?.map((o) => (
              <option key={o} value={o}>
                {label(o)}
              </option>
            ))}
          </select>
        );
      case 'multi_choice':
        return (
          <div id={id} className="flex flex-wrap gap-3 text-sm">
            {q.options?.map((o) => (
              <label key={o} className="flex min-h-8 items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={(value as string[]).includes(o)}
                  onChange={(e) =>
                    setValue(
                      e.target.checked
                        ? [...(value as string[]), o]
                        : (value as string[]).filter((x) => x !== o),
                    )
                  }
                />
                {label(o)}
              </label>
            ))}
          </div>
        );
      case 'url_list':
        return (
          <textarea
            id={id}
            rows={2}
            value={(value as string[]).join('\n')}
            disabled={!canEdit}
            placeholder="https://…"
            onChange={(e) =>
              setValue(
                e.target.value
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean),
              )
            }
            className={field}
          />
        );
      default:
        return (
          <input
            id={id}
            value={String(value)}
            maxLength={10_000}
            disabled={!canEdit}
            onChange={(e) => setValue(e.target.value)}
            className={field}
          />
        );
    }
  })();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block max-w-[70ch] text-sm">
        {q.text}
        {q.required && <span className="text-muted-foreground"> · {t('required')}</span>}
      </label>
      {q.help && <p className="max-w-[70ch] text-xs text-muted-foreground">{q.help}</p>}
      {control}
      {status && (
        <p className="text-xs text-muted-foreground">
          {status === 'verified' ? t('verified') : t('awaitingVerification')}
        </p>
      )}
    </div>
  );
}
