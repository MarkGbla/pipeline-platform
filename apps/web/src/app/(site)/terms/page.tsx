import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/page-header';
import { staticMeta } from '@/lib/seo';

export const generateMetadata = () => staticMeta('terms', '/terms');

export default async function TermsPage() {
  const t = await getTranslations('Static.terms');
  const [lede = '', ...rest] = t('body').split('\n\n');
  return (
    <main>
      <PageHeader title={t('title')} lede={lede} note={t('note')} pip={{ seed: 88 }} />
      <div className="mx-auto max-w-3xl space-y-6 px-5 py-16 sm:px-8">
        {rest.map((para, i) => (
          <p key={i} className="leading-7 text-muted-foreground">
            {para}
          </p>
        ))}
      </div>
    </main>
  );
}
