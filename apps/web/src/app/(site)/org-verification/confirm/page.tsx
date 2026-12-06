import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { getContainer } from '@/server/container';
import { PRIVATE } from '@/lib/seo';

export const metadata = PRIVATE;

export const dynamic = 'force-dynamic';

/** Emailed link. Confirming is a button (POST), so mail scanners opening the link change nothing. */
export default async function ConfirmOrgEmail({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; r?: string }>;
}) {
  const { token, r } = await searchParams;
  const t = await getTranslations('OrgVerification');
  async function confirm() {
    'use server';
    const ok = token
      ? await getContainer()
          .services.orgVerification.confirmEmail(token)
          .then(
            () => true,
            () => false,
          )
      : false;
    redirect(`/org-verification/confirm?r=${ok ? 'ok' : 'bad'}`);
  }
  return (
    <main id="main" className="mx-auto max-w-md space-y-4 px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold">{t('confirmTitle')}</h1>
      {r === 'ok' ? (
        <p>{t('confirmed')}</p>
      ) : r === 'bad' || !token ? (
        <p>{t('badToken')}</p>
      ) : (
        <form action={confirm}>
          <button type="submit" className="rounded-md border px-4 py-2 font-medium hover:bg-muted">
            {t('confirm')}
          </button>
        </form>
      )}
    </main>
  );
}
