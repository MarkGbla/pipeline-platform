import { getTranslations } from 'next-intl/server';
import { LegalPage } from '@/components/legal-page';
import { staticMeta } from '@/lib/seo';

export const generateMetadata = () => staticMeta('cookies', '/cookies');

export default async function CookiesPage() {
  const t = await getTranslations('Pages');
  const rows = t.raw('cookies.rows') as Record<string, { n: string; p: string; l: string }>;
  const sections = t.raw('cookies.sections') as Record<string, { t: string; b: string }>;
  return (
    <LegalPage
      seed={77}
      title={t('cookies.title')}
      lede={t('cookies.lede')}
      note={t('draft')}
      table={{
        caption: t('cookies.title'),
        head: [t('cookies.name'), t('cookies.purpose'), t('cookies.lasts')],
        rows: Object.values(rows).map((r) => [r.n, r.p, r.l]),
        footnote: t('cookies.secureNote'),
      }}
      sections={Object.values(sections)}
    />
  );
}
