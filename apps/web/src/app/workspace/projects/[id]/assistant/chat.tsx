'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';

type Answer = {
  facts?: { text: string; refs: string[] }[];
  recommendations?: string[];
  proposedTasks?: { title: string; description: string; ruleId?: string }[];
};
type Msg = {
  id: string;
  role: 'USER' | 'ASSISTANT';
  status: 'PENDING' | 'DONE' | 'FAILED';
  content: Answer & { text?: string };
};

export function Chat({ projectId, messages }: { projectId: string; messages: Msg[] }) {
  const t = useTranslations('Assistant');
  const router = useRouter();
  const [text, setText] = useState('');
  const { run, busy, error } = useAction();
  const pending = messages.some((m) => m.status === 'PENDING');

  // Poll while a reply is being written.
  useEffect(() => {
    if (!pending) return;
    const id = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(id);
  }, [pending, router]);

  return (
    <div className="space-y-4">
      <ol className="space-y-3" aria-live="polite">
        {messages.map((m) =>
          m.role === 'USER' ? (
            <li key={m.id} className="ml-auto max-w-[85%] rounded-md bg-muted p-3 text-sm">
              <span className="sr-only">{t('you')}: </span>
              {m.content.text}
            </li>
          ) : (
            <li key={m.id} className="space-y-2 rounded-md border p-3 text-sm">
              <span className="rounded border px-1.5 py-0.5 text-xs">{t('aiLabel')}</span>
              {m.status === 'PENDING' && <p className="text-muted-foreground">{t('thinking')}</p>}
              {m.status === 'FAILED' && <p className="text-destructive">{t('failed')}</p>}
              {m.status === 'DONE' && <AnswerView projectId={projectId} messageId={m.id} a={m.content} />}
            </li>
          ),
        )}
      </ol>
      <form
        className="space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(() =>
            api(`/api/v1/projects/${projectId}/assistant`, { method: 'POST', body: { text } }),
          );
          if (ok) setText('');
        }}
      >
        <label htmlFor="q" className="text-sm font-medium">
          {t('ask')}
        </label>
        <textarea
          id="q"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          rows={3}
          className="w-full rounded-md border bg-background p-2 text-sm"
          placeholder={t('placeholder')}
        />
        <FormError code={error} />
        <Button type="submit" disabled={busy || pending || text.trim().length < 3}>
          {t('send')}
        </Button>
      </form>
    </div>
  );
}

function AnswerView({ projectId, messageId, a }: { projectId: string; messageId: string; a: Answer }) {
  const t = useTranslations('Assistant');
  const { run, busy, error } = useAction();
  const [added, setAdded] = useState<number[]>([]);
  return (
    <div className="space-y-2">
      {!!a.facts?.length && (
        <ul className="list-disc space-y-1 pl-5">
          {a.facts.map((f, i) => (
            <li key={i}>
              {f.text}{' '}
              {f.refs.length ? (
                <span className="text-xs text-muted-foreground">({f.refs.join(', ')})</span>
              ) : (
                <span className="text-xs text-muted-foreground">({t('noRef')})</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!!a.recommendations?.length && (
        <>
          <h2 className="font-medium">{t('recommendations')}</h2>
          <ul className="list-disc space-y-1 pl-5">
            {a.recommendations.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </>
      )}
      {!!a.proposedTasks?.length && (
        <>
          <h2 className="font-medium">{t('proposedTasks')}</h2>
          <ul className="space-y-2">
            {a.proposedTasks.map((p, i) => (
              <li key={i} className="rounded border p-2">
                <p className="font-medium">{p.title}</p>
                <p className="text-muted-foreground">{p.description}</p>
                {added.includes(i) ? (
                  <Link href={`/workspace/projects/${projectId}/roadmap`} className="text-xs underline">
                    {t('added')}
                  </Link>
                ) : (
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busy}
                    onClick={async () => {
                      const ok = await run(
                        () =>
                          api(`/api/v1/projects/${projectId}/assistant/${messageId}/tasks`, {
                            method: 'POST',
                            body: { index: i },
                          }),
                        { refresh: false },
                      );
                      if (ok) setAdded((x) => [...x, i]);
                    }}
                  >
                    {t('addTask')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <FormError code={error} />
    </div>
  );
}
