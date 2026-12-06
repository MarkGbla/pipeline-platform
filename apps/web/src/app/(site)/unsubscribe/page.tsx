import { getTranslations } from 'next-intl/server';
import { getContainer } from '@/server/container';
import { PRIVATE } from '@/lib/seo';

export const metadata = PRIVATE;

export const dynamic = 'force-dynamic';

/** Email body link: confirm with a button (a GET never changes anything, so link scanners can't unsubscribe you). */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; done?: string }>;
}) {
  const { token, done } = await searchParams;
  const t = await getTranslations('Unsubscribe');
  async function confirm() {
    'use server';
    if (token)
      await getContainer()
        .services.notifications.unsubscribe(token)
        .catch(() => undefined);
    const { redirect } = await import('next/navigation');
    redirect('/unsubscribe?done=1');
  }
  return (
    <main id="main" className="mx-auto max-w-md space-y-4 px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      {done ? (
        <p>{t('done')}</p>
      ) : token ? (
        <form action={confirm}>
          <p className="mb-4 text-sm text-muted-foreground">{t('help')}</p>
          <button type="submit" className="rounded-md border px-4 py-2 font-medium hover:bg-muted">
            {t('confirm')}
          </button>
        </form>
      ) : (
        <p>{t('invalid')}</p>
      )}
      <p className="text-sm">
        <a href="/account/notifications" className="underline">
          {t('manage')}
        </a>
      </p>
    </main>
  );
}
