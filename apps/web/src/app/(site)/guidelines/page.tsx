import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/page-header';
import { staticMeta } from '@/lib/seo';

export const generateMetadata = () => staticMeta('guidelines', '/guidelines');

export default async function GuidelinesPage() {
  const t = await getTranslations('Static.guidelines');
  const [lede = '', ...rest] = t('body').split('\n\n');
  return (
    <main>
      <PageHeader title={t('title')} lede={lede} note={t('note')} pip={{ seed: 81 }} />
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
