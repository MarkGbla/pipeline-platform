import { DomainError } from '@pipeline/domain';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { getContainer } from '@/server/container';
import { Report } from '@/components/report';
import { EmptyState } from '@/components/empty-state';

export const dynamic = 'force-dynamic';

async function load(handle: string) {
  try {
    return await getContainer().services.contributors.publicPortfolio(handle);
  } catch (e) {
    if (e instanceof DomainError && e.kind === 'NOT_FOUND') notFound();
    throw e;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const p = await load((await params).handle);
  return { title: `${p.name ?? p.handle} · Pipeline contributor` };
}

export default async function ContributorPage({ params }: { params: Promise<{ handle: string }> }) {
  const p = await load((await params).handle);
  const t = await getTranslations('Contributor');
  const format = await getFormatter();
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-8 px-6 py-10">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold">{p.name ?? `@${p.handle}`}</h1>
        {p.name && <p className="text-muted-foreground">@{p.handle}</p>}
        {p.headline && <p>{p.headline}</p>}
        <Report targetType="CONTRIBUTOR" targetId={p.handle} />
      </header>
      {(p.skills.length > 0 || p.interests.length > 0 || p.sdgInterests.length > 0) && (
        <section className="space-y-2 text-sm">
          {p.skills.length > 0 && <p>{t('skills', { list: p.skills.join(', ') })}</p>}
          {p.interests.length > 0 && <p>{t('interests', { list: p.interests.join(', ') })}</p>}
          {p.sdgInterests.length > 0 && <p>{t('sdgs', { list: p.sdgInterests.join(', ') })}</p>}
        </section>
      )}
      {p.portfolioLinks.length > 0 && (
        <ul className="flex flex-wrap gap-3 text-sm">
          {p.portfolioLinks.map((l) => (
            <li key={l.url}>
              <a href={l.url} rel="noreferrer nofollow" target="_blank" className="underline">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      <section aria-labelledby="work-h" className="space-y-3">
        <h2 id="work-h" className="text-lg font-semibold">
          {t('verified')}
        </h2>
        <p className="text-xs text-muted-foreground">{t('verifiedHelp')}</p>
        {p.contributions.length === 0 ? (
          <EmptyState size="sm" seed={19} title={t('none')} />
        ) : (
          <ul className="divide-y rounded-md border text-sm">
            {p.contributions.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-2 p-3">
                <span>
                  <span className="font-medium">{c.title}</span> ·{' '}
                  <Link href={`/projects/${c.project.slug}`} className="hover:underline">
                    {c.project.name}
                  </Link>
                </span>
                <span className="text-muted-foreground">
                  {t(`types.${c.type}`)} · {format.dateTime(c.verifiedAt, { dateStyle: 'medium' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
