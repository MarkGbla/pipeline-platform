'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

/** Maintainer actions per state (the server enforces the state machine). */
const ACTIONS: Record<string, { to: string; key: string; variant?: 'outline' | 'ghost' }[]> = {
  PROPOSED: [
    // Same weight as the others: suggestions are the owner's call, not a default to click through.
    { to: 'OPEN', key: 'accept', variant: 'outline' },
    { to: 'DEFERRED', key: 'defer', variant: 'outline' },
    { to: 'CLOSED', key: 'reject', variant: 'ghost' },
  ],
  OPEN: [
    { to: 'IN_PROGRESS', key: 'start', variant: 'outline' },
    { to: 'DEFERRED', key: 'defer', variant: 'outline' },
    { to: 'CLOSED', key: 'close', variant: 'ghost' },
  ],
  ASSIGNED: [{ to: 'IN_PROGRESS', key: 'start', variant: 'outline' }],
  IN_PROGRESS: [{ to: 'IN_REVIEW', key: 'review', variant: 'outline' }],
  // Accepting work goes through <AcceptWork> (it records the contribution type).
  IN_REVIEW: [{ to: 'CHANGES_REQUESTED', key: 'requestChanges', variant: 'outline' }],
  CHANGES_REQUESTED: [{ to: 'IN_REVIEW', key: 'review', variant: 'outline' }],
  DEFERRED: [{ to: 'OPEN', key: 'reopen', variant: 'outline' }],
  CLOSED: [{ to: 'OPEN', key: 'reopen', variant: 'outline' }],
  ACCEPTED: [],
};

export function TaskActions({
  taskId,
  taskTitle,
  state,
}: {
  taskId: string;
  taskTitle: string;
  state: string;
}) {
  const t = useTranslations('Roadmap.actions');
  const { run, busy, error } = useAction();
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap gap-1">
        {(ACTIONS[state] ?? []).map((a) => (
          <Button
            key={a.to}
            size="sm"
            variant={a.variant ?? 'default'}
            aria-label={`${t(a.key)}: ${taskTitle}`}
            disabled={busy}
            onClick={() =>
              run(() => api(`/api/v1/tasks/${taskId}/transition`, { method: 'POST', body: { to: a.to } }))
            }
          >
            {t(a.key)}
          </Button>
        ))}
      </div>
      <FormError code={error} />
    </div>
  );
}

export function NewTask({ projectId, rules }: { projectId: string; rules: { id: string; label: string }[] }) {
  const t = useTranslations('Roadmap');
  const id = useId();
  const { run, busy, error } = useAction();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ruleId, setRuleId] = useState('');
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        {t('newTask')}
      </Button>
    );
  return (
    <form
      className="max-w-xl space-y-2 rounded-lg border p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        void run(
          async () => {
            await api(`/api/v1/projects/${projectId}/tasks`, {
              method: 'POST',
              body: { title, description, ruleIds: ruleId ? [ruleId] : [] },
            });
            setOpen(false);
            setTitle('');
            setDescription('');
          },
          { refresh: true },
        );
      }}
    >
      <label htmlFor={`${id}-t`} className="block font-medium">
        {t('taskTitle')}
      </label>
      <input
        id={`${id}-t`}
        required
        minLength={3}
        maxLength={140}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full rounded-md border bg-background px-2 py-1"
      />
      <label htmlFor={`${id}-d`} className="block font-medium">
        {t('taskDescription')}
      </label>
      <textarea
        id={`${id}-d`}
        rows={3}
        maxLength={4000}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="w-full rounded-md border bg-background px-2 py-1"
      />
      <label htmlFor={`${id}-r`} className="block font-medium">
        {t('linkedRule')}
      </label>
      <select
        id={`${id}-r`}
        value={ruleId}
        onChange={(e) => setRuleId(e.target.value)}
        className="rounded-md border bg-background px-2 py-1"
      >
        <option value="">{t('none')}</option>
        {rules.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </select>
      <FormError code={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {t('create')}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}

export function PublishIssue({ taskId }: { taskId: string }) {
  const t = useTranslations('Roadmap');
  const { run, busy, error } = useAction();
  const [queued, setQueued] = useState(false);
  if (queued) return <span className="text-xs text-muted-foreground">{t('publishing')}</span>;
  return (
    <span className="flex flex-col items-end">
      <Button
        size="xs"
        variant="outline"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await api(`/api/v1/tasks/${taskId}/publish-issue`, { method: 'POST' });
            setQueued(true);
          })
        }
      >
        {t('publishIssue')}
      </Button>
      <FormError code={error} />
    </span>
  );
}

/** Owner opt-in to publishing tasks as GitHub issues (the app must also have issues: write). */
export function IssuePublishing({ projectId, enabled }: { projectId: string; enabled: boolean }) {
  const t = useTranslations('Roadmap');
  const { run, busy, error } = useAction();
  return (
    <div className="max-w-sm space-y-1 text-sm">
      <label className="flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={enabled}
          disabled={busy}
          onChange={(e) =>
            run(() =>
              api(`/api/v1/projects/${projectId}/settings/issue-publishing`, {
                method: 'PUT',
                body: { enabled: e.target.checked },
              }),
            )
          }
        />
        {t('issuePublishing')}
      </label>
      <p className="text-xs text-muted-foreground">{t('issuePublishingHelp')}</p>
      <FormError code={error} />
    </div>
  );
}
