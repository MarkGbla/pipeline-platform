import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ProjectCard } from '@/components/project-card';
import { buttonVariants } from '@/components/ui/button';
import { getContainer } from '@/server/container';

// Reads the database on every request (CDN caching is on the public API); never prerendered at build time.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const t = await getTranslations('Home');
  const latest = await getContainer().services.publicDiscovery.list({});
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <section className="max-w-2xl">
        <h1 className="text-4xl font-semibold tracking-tight">{t('headline')}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{t('lede')}</p>
        <div className="mt-6 flex gap-3">
          <Link href="/explore" className={buttonVariants()}>
            {t('explore')}
          </Link>
          <Link href="/workspace/projects/new" className={buttonVariants({ variant: 'outline' })}>
            {t('register')}
          </Link>
        </div>
      </section>
      <section aria-labelledby="how" className="mt-14 grid gap-6 sm:grid-cols-3">
        <h2 id="how" className="sr-only">
          {t('howTitle')}
        </h2>
        {(['step1', 'step2', 'step3'] as const).map((k) => (
          <div key={k}>
            <h3 className="font-semibold">{t(`${k}.title`)}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t(`${k}.body`)}</p>
          </div>
        ))}
      </section>
      {latest.items.length > 0 && (
        <section aria-labelledby="latest" className="mt-14">
          <h2 id="latest" className="text-xl font-semibold">
            {t('latest')}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latest.items.slice(0, 6).map((p) => (
              <ProjectCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
