'use client';

import { useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

const MAX = 2000;

/** The comment box. Labels come from the server so the discussion adds nothing to every page's messages. */
export function CommentComposer({
  slug,
  labels,
}: {
  slug: string;
  labels: { label: string; placeholder: string; hint: string; left: string; post: string; posting: string };
}) {
  const { run, busy, error } = useAction();
  const [body, setBody] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const left = MAX - body.length;
  const ready = body.trim().length >= 2 && !busy;
  return (
    <form
      ref={form}
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ready) return;
        const ok = await run(() =>
          api('/api/v1/comments', { method: 'POST', body: { project: slug, body } }),
        );
        if (ok) setBody('');
      }}
    >
      <label htmlFor="comment-body" className="sr-only">
        {labels.label}
      </label>
      <div className="rounded-xl border border-border bg-background transition-colors focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20">
        <textarea
          id="comment-body"
          rows={3}
          maxLength={MAX}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.current?.requestSubmit();
          }}
          placeholder={labels.placeholder}
          aria-describedby="comment-hint"
          className="block min-h-24 w-full resize-y bg-transparent px-4 py-3 text-[15px] leading-relaxed placeholder:text-muted-foreground focus:outline-none"
        />
        <div className="flex items-center justify-between gap-3 border-t border-border py-2 pr-2 pl-4">
          <p id="comment-hint" className="text-xs text-muted-foreground" aria-live="polite">
            {left <= 200 ? labels.left.replace('#', String(left)) : labels.hint}
          </p>
          <Button type="submit" size="sm" disabled={!ready}>
            {busy ? labels.posting : labels.post}
          </Button>
        </div>
      </div>
      <FormError code={error} />
    </form>
  );
}
