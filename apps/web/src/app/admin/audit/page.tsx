import { AuditQuery } from '@pipeline/contracts';
import { DomainError } from '@pipeline/domain';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { StepUp } from '../step-up';

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const t = await getTranslations('Audit');
  const format = await getFormatter();
  const raw = await searchParams;
  const parsed = AuditQuery.safeParse(Object.fromEntries(Object.entries(raw).filter(([, v]) => v)));
  const f = parsed.success ? parsed.data : {};
  let rows;
  try {
    rows = await getContainer().services.audit.list(await currentActor(), { ...f, limit: 100 });
  } catch (e) {
    if (e instanceof DomainError && e.code === 'auth.step_up_required') return <StepUp />;
    if (e instanceof DomainError && e.kind === 'FORBIDDEN') notFound();
    throw e;
  }
  const field = 'rounded-md border bg-background px-2 py-1 text-sm';
  const last = rows.at(-1);
  return (
    <main>
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <form className="mt-4 flex flex-wrap items-end gap-3">
        {(['action', 'targetType', 'targetId', 'actorUserId'] as const).map((k) => (
          <label key={k} className="flex flex-col gap-1 text-sm">
            {t(`filters.${k}`)}
            <input name={k} defaultValue={raw[k] ?? ''} className={field} />
          </label>
        ))}
        <Button type="submit">{t('apply')}</Button>
      </form>
      <table className="mt-6 w-full text-left text-sm">
        <thead className="border-b text-muted-foreground">
          <tr>
            <th className="py-2 font-medium">{t('when')}</th>
            <th className="font-medium">{t('actor')}</th>
            <th className="font-medium">{t('action')}</th>
            <th className="font-medium">{t('target')}</th>
            <th className="font-medium">{t('reason')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b align-top">
              <td className="py-2 whitespace-nowrap">
                {format.dateTime(r.createdAt, { dateStyle: 'short', timeStyle: 'medium' })}
              </td>
              <td className="font-mono text-xs">
                {r.actorKind}:{r.actorUserId ?? r.agentName ?? '—'}
              </td>
              <td className="font-mono text-xs">{r.action}</td>
              <td className="font-mono text-xs">
                {r.targetType}:{r.targetId}
              </td>
              <td className="text-xs">{r.reason ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {last && rows.length === 100 && (
        <Link
          className="mt-4 inline-block text-sm underline"
          href={`?${new URLSearchParams({ ...raw, before: last.createdAt.toISOString() })}`}
        >
          {t('older')}
        </Link>
      )}
    </main>
  );
}
