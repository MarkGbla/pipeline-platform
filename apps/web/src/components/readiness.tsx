import { useTranslations } from 'next-intl';
import { CountUp, MeterFill } from './motion';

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
  const meter = (
    <div
      role="meter"
      aria-label={t('meter')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={readiness}
      className={`w-full overflow-hidden rounded-full bg-muted ${compact ? 'h-1' : 'h-2'}`}
    >
      <MeterFill value={readiness} />
    </div>
  );
  if (compact)
    return (
      <div>
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted-foreground">{t('count', { met: metCount, total: 9 })}</span>
          <span className="font-medium text-primary" data-num>
            {readiness}%
          </span>
        </div>
        <div className="mt-2">{meter}</div>
      </div>
    );
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-5xl font-semibold tracking-tight text-primary">
          <CountUp value={readiness} suffix="%" />
        </p>
        <p className="text-sm text-muted-foreground">{t('count', { met: metCount, total: 9 })}</p>
      </div>
      <div className="mt-4">{meter}</div>
      <p className="mt-2 text-xs text-muted-foreground">{t('label')}</p>
    </div>
  );
}
