import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { currentActor } from '@/server/actor';
import { AcceptInvitation } from './accept';
import { PRIVATE } from '@/lib/seo';

export const metadata = PRIVATE;

export const dynamic = 'force-dynamic';

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if ((await currentActor()).kind !== 'user')
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/invitations/${token}`)}`);
  const t = await getTranslations('Invitation');
  return (
    <main className="mx-auto max-w-md space-y-4 px-6 py-12">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="text-sm text-muted-foreground">{t('help')}</p>
      <AcceptInvitation token={token} />
    </main>
  );
}
