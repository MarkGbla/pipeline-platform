import { useTranslations } from 'next-intl';

/** Shows an API error code as a readable message (falls back to the code). */
export function FormError({ code }: { code: string | null }) {
  const t = useTranslations('Errors');
  if (!code) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {t.has(code.replace(/\./g, '_')) ? t(code.replace(/\./g, '_')) : t('generic', { code })}
    </p>
  );
}
