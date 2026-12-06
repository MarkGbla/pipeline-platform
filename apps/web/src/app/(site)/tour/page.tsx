import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/page-header';
import { Gallery } from './gallery';
import { ROLES, SHOTS } from './shots';

export const metadata: Metadata = { title: 'Product tour · Pipeline' };

export default async function TourPage() {
  const t = await getTranslations('Pages.tour');
  return (
    <main>
      <PageHeader title={t('title')} lede={t('lede')} pip={{ seed: 44, mood: 'happy' }} />
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <Gallery
          roles={ROLES.map((r) => ({ id: r, label: t(`roles.${r}`) }))}
          shots={SHOTS.map((s) => ({ ...s, title: t(`shots.${s.key}.t`), body: t(`shots.${s.key}.b`) }))}
          labels={{ demo: t('demo'), open: t('open'), close: t('close'), prev: t('prev'), next: t('next') }}
        />
      </div>
    </main>
  );
}
