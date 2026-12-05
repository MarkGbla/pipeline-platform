import { useTranslations } from 'next-intl';

/** Readiness is Pipeline's internal assessment and is always labelled so; it is never DPG recognition. */
export function Readiness({
  metCount,
  readiness,
  compact = false,
}: {
  metCount: number;
  readiness: number;
  compact?: boolean;
}) {
  const t = useTranslations('Readiness');
  return (
    <div>
      <p className={compact ? 'text-sm font-medium' : 'text-2xl font-semibold'}>
        {t('count', { met: metCount, total: 9 })}{' '}
        <span className="text-muted-foreground">· {readiness}%</span>
      </p>
      <div
        role="meter"
        aria-label={t('meter')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={readiness}
        className="mt-1 h-1.5 w-full max-w-60 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full bg-primary" style={{ width: `${readiness}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{t('label')}</p>
    </div>
  );
}
