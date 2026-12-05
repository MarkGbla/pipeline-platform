import { getTranslations } from 'next-intl/server';

export default async function GuidelinesPage() {
  const t = await getTranslations('Static.guidelines');
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-6 py-10">
      <h1 className="text-3xl font-semibold">{t('title')}</h1>
      {t('body')
        .split('\n\n')
        .map((para, i) => (
          <p key={i} className="text-sm leading-6">
            {para}
          </p>
        ))}
      <p className="text-xs text-muted-foreground">{t.has('note') ? t('note') : null}</p>
    </main>
  );
}
