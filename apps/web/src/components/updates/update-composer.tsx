'use client';

import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

const TITLE_MAX = 120;
const BODY_MAX = 2000;

/** The team's "post an update" form, folded away until asked for. Labels come from the server. */
export function UpdateComposer({
  slug,
  labels,
}: {
  slug: string;
  labels: {
    open: string;
    title: string;
    titlePlaceholder: string;
    body: string;
    bodyPlaceholder: string;
    hint: string;
    post: string;
    posting: string;
    cancel: string;
  };
}) {
  const { run, busy, error } = useAction();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const ready = title.trim().length >= 3 && body.trim().length >= 2 && !busy;
  if (!open)
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {labels.open}
      </Button>
    );
  const field =
    'block w-full rounded-lg border border-border bg-background px-3 text-[15px] placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none';
  return (
    <form
      className="w-full space-y-3 rounded-xl border border-border bg-[#0b0b0b] p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ready) return;
        const ok = await run(() =>
          api('/api/v1/project-updates', { method: 'POST', body: { project: slug, title, body } }),
        );
        if (ok) {
          setTitle('');
          setBody('');
          setOpen(false);
        }
      }}
    >
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium">{labels.title}</span>
        <input
          autoFocus
          maxLength={TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={labels.titlePlaceholder}
          className={`${field} h-10`}
        />
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium">{labels.body}</span>
        <textarea
          rows={4}
          maxLength={BODY_MAX}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={labels.bodyPlaceholder}
          className={`${field} min-h-28 resize-y py-2.5 leading-relaxed`}
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{labels.hint}</p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
            {labels.cancel}
          </Button>
          <Button type="submit" size="sm" disabled={!ready}>
            {busy ? labels.posting : labels.post}
          </Button>
        </div>
      </div>
      <FormError code={error} />
    </form>
  );
}
