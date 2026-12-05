import { CircleCheck, CircleDashed, CircleHelp, CircleMinus, CircleX, UserCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';

const ICONS = {
  MET: CircleCheck,
  PARTIAL: CircleMinus,
  NOT_MET: CircleX,
  HUMAN_VERIFICATION_REQUIRED: UserCheck,
  NOT_ASSESSED: CircleDashed,
  NOT_APPLICABLE: CircleHelp,
} as const;
const TONE: Record<keyof typeof ICONS, string> = {
  MET: 'text-emerald-700 dark:text-emerald-400',
  PARTIAL: 'text-amber-700 dark:text-amber-400',
  NOT_MET: 'text-destructive',
  HUMAN_VERIFICATION_REQUIRED: 'text-sky-700 dark:text-sky-400',
  NOT_ASSESSED: 'text-muted-foreground',
  NOT_APPLICABLE: 'text-muted-foreground',
};

/** Assessment status as icon + text, never colour alone. */
export function StatusBadge({ status }: { status: keyof typeof ICONS }) {
  const t = useTranslations('Status');
  const Icon = ICONS[status];
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-medium ${TONE[status]}`}>
      <Icon aria-hidden className="size-4" />
      {t(status)}
    </span>
  );
}
