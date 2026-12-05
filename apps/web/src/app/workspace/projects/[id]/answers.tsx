'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

type Q = {
  id: string;
  indicator: string | null;
  text: string;
  help?: string;
  required: boolean;
  answerType: string;
  options?: string[];
};

/** Attestation questions from the DPG Standard catalog, saved one at a time. */
export function Answers({
  projectId,
  questions,
  answers,
  canEdit,
}: {
  projectId: string;
  questions: Q[];
  answers: { questionId: string; value: unknown; verified: boolean }[];
  canEdit: boolean;
}) {
  const t = useTranslations('Dashboard');
  const groups = [...new Set(questions.map((q) => q.indicator ?? ''))];
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <fieldset key={g} className="space-y-5 rounded-2xl border border-border bg-card p-5">
          <legend className="rounded-full border border-primary/30 bg-background px-2.5 py-0.5 text-xs font-medium text-primary">
            {g ? t('indicatorN', { n: g }) : t('general')}
          </legend>
          {questions
            .filter((q) => (q.indicator ?? '') === g)
            .map((q) => (
              <Answer
                key={q.id}
                projectId={projectId}
                q={q}
                initial={answers.find((a) => a.questionId === q.id)}
                canEdit={canEdit}
              />
            ))}
        </fieldset>
      ))}
    </div>
  );
}

function Answer({
  projectId,
  q,
  initial,
  canEdit,
}: {
  projectId: string;
  q: Q;
  initial?: { value: unknown; verified: boolean };
  canEdit: boolean;
}) {
  const t = useTranslations('Dashboard');
  const { run, busy, error } = useAction();
  const [value, setValue] = useState<unknown>(
    initial?.value ??
      (q.answerType === 'multi_choice' || q.answerType === 'url_list'
        ? []
        : q.answerType === 'boolean'
          ? false
          : ''),
  );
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
            <option value="">—</option>
            {q.options?.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        );
      case 'multi_choice':
        return (
          <div id={id} className="flex flex-wrap gap-3 text-sm">
            {q.options?.map((o) => (
              <label key={o} className="flex items-center gap-1">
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
                {o}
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
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm">
        {q.text}
        {q.required && <span aria-hidden> *</span>}
      </label>
      {q.help && <p className="text-xs text-muted-foreground">{q.help}</p>}
      {control}
      <div className="flex items-center gap-3">
        {canEdit && (
          <Button
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() =>
              run(() =>
                api(`/api/v1/projects/${projectId}/answers/${q.id}`, { method: 'PUT', body: { value } }),
              )
            }
          >
            {t('saveAnswer')}
          </Button>
        )}
        {initial && (
          <span className="text-xs text-muted-foreground">
            {initial.verified ? t('verified') : t('awaitingVerification')}
          </span>
        )}
      </div>
      <FormError code={error} />
    </div>
  );
}
