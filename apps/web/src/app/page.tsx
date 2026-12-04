import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ANONYMOUS } from '@pipeline/domain';
import { buttonVariants } from '@/components/ui/button';
import { getContainer } from '@/server/container';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const t = await getTranslations('Home');
  // RSC reads go through services too (IMPLEMENTATION_PLAN.md §3.3 rule 8).
  const sdgs = await getContainer().services.sdgs.list(ANONYMOUS);
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('summary', { count: sdgs.length })}</p>
      <Link href="/demo" className={buttonVariants({ variant: 'outline', className: 'mt-4' })}>
        {t('tryDemo')}
      </Link>
      <ol className="mt-6 grid gap-1 text-sm">
        {sdgs.map((s) => (
          <li key={s.id}>
            <span className="font-mono text-muted-foreground">{s.code}</span> {s.title}
          </li>
        ))}
      </ol>
    </main>
  );
}
