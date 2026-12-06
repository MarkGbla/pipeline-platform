import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { GitHubSetup } from './setup';
import { PRIVATE } from '@/lib/seo';

export const metadata = PRIVATE;

export const dynamic = 'force-dynamic';

/** GitHub redirects here after installing the App (Setup URL). */
export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  if ((await currentActor()).kind !== 'user')
    redirect(
      `/signin?callbackUrl=${encodeURIComponent(`/github/setup?${new URLSearchParams(sp as Record<string, string>)}`)}`,
    );
  const t = await getTranslations('GitHubSetup');
  return (
    <main className="mx-auto max-w-xl space-y-4 px-6 py-10">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      {sp.installation_id && sp.code && sp.state ? (
        <GitHubSetup installationId={sp.installation_id} code={sp.code} state={sp.state} />
      ) : (
        <p role="alert" className="text-sm">
          {t('missing')}
        </p>
      )}
    </main>
  );
}
