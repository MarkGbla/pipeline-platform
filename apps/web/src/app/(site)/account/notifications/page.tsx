import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { Preferences, ResumeEmail } from './forms';

export default async function NotificationSettingsPage() {
  const actor = await requireUser('/account/notifications');
  const t = await getTranslations('NotificationSettings');
  const prefs = await getContainer().services.notifications.preferences(actor);
  return (
    <main id="main" className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-medium tracking-[-0.02em] sm:text-4xl">{t('title')}</h1>
      {prefs.suppressed && <ResumeEmail reason={prefs.suppressed.reason} />}
      <Preferences types={prefs.types} />
    </main>
  );
}
