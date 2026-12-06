import { useTranslations } from 'next-intl';

/** Answer options are stored as codes (`collected_stored`); people see the sentence from messages.Options. */
export function useOptionLabel() {
  const t = useTranslations('Options');
  return (code: string) => (t.has(code) ? t(code) : code.replace(/_/g, ' '));
}
