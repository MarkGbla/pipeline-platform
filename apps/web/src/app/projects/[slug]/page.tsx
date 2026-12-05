import { CURRENT_STANDARD } from '@pipeline/dpg-standard';
import { DomainError } from '@pipeline/domain';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ActivityFeed } from '@/components/activity-feed';
import { FundingInterest } from '@/components/funding-interest';
import { currentActor } from '@/server/actor';
import { Readiness } from '@/components/readiness';
import { Report } from '@/components/report';
import { StatusBadge } from '@/components/status';
import { getContainer } from '@/server/container';

// Reads the database on every request (CDN caching is on the public API); never prerendered at build time.
export const dynamic = 'force-dynamic';

async function load(slug: string) {
  try {
    return await getContainer().services.publicDiscovery.getBySlug(slug);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'project.not_found') notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  return { title: `${p.name} · Pipeline`, description: p.summary ?? undefined };
}

export default async function ProjectProfile({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load((await params).slug);
  const t = await getTranslations('Public');
  const format = await getFormatter();
  const links = Object.entries((p.links ?? {}) as Record<string, string>).filter(([, v]) =>
    /^https?:\/\//.test(v),
  );
  const tm = await getTranslations('Milestones');
  const publicMilestones = await getContainer().services.milestones.publicMilestones(p.slug);
  const recognition = await getContainer().services.externalApplication.recognition(p.slug);
  const actor = await currentActor();
  const funderOrgs =
    actor.kind === 'user'
      ? (await getContainer().services.organizations.listMine(actor))
          .filter(
            (m) => m.org.type === 'FUNDER' && m.org.verificationStatus === 'VERIFIED' && m.role !== 'MEMBER',
          )
          .map((m) => ({ id: m.org.id, name: m.org.name }))
      : [];
  const name = (id: string) => CURRENT_STANDARD.indicators.find((i) => i.id === id)?.name ?? id;
  return (
    <main className="mx-auto max-w-4xl space-y-10 px-6 py-8">
      <header>
        <p className="text-sm text-muted-foreground">{t('acceptedLabel')}</p>
        <h1 className="mt-1 text-3xl font-semibold">{p.name}</h1>
        <Report targetType="PROJECT" targetId={p.slug} />
        {funderOrgs.length > 0 && <FundingInterest slug={p.slug} orgs={funderOrgs} />}
        {p.summary && <p className="mt-2 text-lg text-muted-foreground">{p.summary}</p>}
        <p className="mt-2 text-sm">
          {p.ownerOrg && <>{t('by', { org: p.ownerOrg.name })} · </>}
          {p.category && t(`categories.${p.category}`)}
          {p.license && <> · {p.license}</>}
        </p>
      </header>

      <section aria-labelledby="readiness-h" className="rounded-lg border p-5">
        <h2 id="readiness-h" className="text-lg font-semibold">
          {t('readinessTitle')}
        </h2>
        {p.assessment ? (
          <>
            <div className="mt-3">
              <Readiness metCount={p.assessment.metCount} readiness={p.assessment.readiness} />
            </div>
            {p.assessment.assessedAt && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t('assessedOn', {
                  date: format.dateTime(p.assessment.assessedAt, { dateStyle: 'medium' }),
                  version: p.assessment.standardVersion,
                })}
              </p>
            )}
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {p.assessment.indicators
                .filter((i) => !['9a', '9b', '9c'].includes(i.indicator))
                .map((i) => (
                  <li
                    key={i.indicator}
                    className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                  >
                    <span className="text-sm">
                      {i.indicator}. {name(i.indicator)}
                    </span>
                    <StatusBadge status={i.status} />
                  </li>
                ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t('notAssessed')}</p>
        )}
      </section>

      {/* Official DPG Registry status is a separate field, shown only once verified (P3.8). */}
      {p.dpgRegistryStatus && (
        <section aria-labelledby="registry-h">
          <h2 id="registry-h" className="text-lg font-semibold">
            {t('registryTitle')}
          </h2>
          <p className="mt-1 text-sm">{String(p.dpgRegistryStatus)}</p>
        </section>
      )}

      <section aria-labelledby="about-h" className="space-y-4">
        <h2 id="about-h" className="text-lg font-semibold">
          {t('aboutProject')}
        </h2>
        {p.problem && (
          <div>
            <h3 className="text-sm font-medium">{t('problem')}</h3>
            <p className="mt-1 text-sm whitespace-pre-wrap">{p.problem}</p>
          </div>
        )}
        {p.intendedUsers && (
          <div>
            <h3 className="text-sm font-medium">{t('intendedUsers')}</h3>
            <p className="mt-1 text-sm whitespace-pre-wrap">{p.intendedUsers}</p>
          </div>
        )}
        <div>
          <h3 className="text-sm font-medium">{t('sdgs')}</h3>
          <ul className="mt-1 text-sm">
            {p.sdgs.map((s) => (
              <li key={s.id}>
                {s.code} · {s.title}
              </li>
            ))}
          </ul>
        </div>
        {links.length > 0 && (
          <ul className="flex flex-wrap gap-4 text-sm">
            {links.map(([k, v]) => (
              <li key={k}>
                <a href={v} rel="noopener noreferrer nofollow" target="_blank" className="underline">
                  {t(`links.${k}`)}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
      {recognition && (
        <p role="status" className="rounded-md border p-3 text-sm">
          {t('recognized')}{' '}
          <a href={recognition.url} target="_blank" rel="noopener noreferrer" className="underline">
            {t('registryEntry')}
          </a>
        </p>
      )}
      {publicMilestones.length > 0 && (
        <section aria-labelledby="ms-h" className="space-y-2">
          <h2 id="ms-h" className="text-lg font-semibold">
            {t('fundedMilestones')}
          </h2>
          <ul className="space-y-1 text-sm">
            {publicMilestones.map((m) => (
              <li key={m.id}>
                {m.title} · {tm(`state.${m.state}`)}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{t('fundedNote')}</p>
        </section>
      )}
      <ActivityFeed feed={await getContainer().services.activity.publicFeed(p.slug)} />
    </main>
  );
}
