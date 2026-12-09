import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { currentActor } from '@/server/actor';
import { signOut } from '@/server/auth';
import { getContainer } from '@/server/container';
import { DataRequests, DeletionRequest, ProfileForm, SessionList, TotpSetup } from './forms';

export const dynamic = 'force-dynamic';

export default async function Account() {
  const actor = await currentActor();
  if (actor.kind !== 'user') redirect('/signin?callbackUrl=/account');
  const t = await getTranslations('Account');
  const format = await getFormatter();
  const s = getContainer().services.identity;
  const [me, sessions, dataRequests] = await Promise.all([
    s.getMe(actor),
    s.listSessions(actor),
    getContainer().services.privacy.myRequests(actor),
  ]);
  return (
    <main className="max-w-2xl space-y-10">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-medium tracking-[-0.02em] sm:text-4xl">{t('title')}</h1>
        <form
          action={async () => {
            'use server';
            await signOut({ redirectTo: '/' });
          }}
        >
          <Button type="submit" variant="outline">
            {t('signOut')}
          </Button>
        </form>
      </header>

      <section aria-labelledby="profile-h" className="space-y-3">
        <h2 id="profile-h" className="text-lg font-semibold">
          {t('profile')}
        </h2>
        <p className="text-sm text-muted-foreground">{me.email}</p>
        <p className="text-sm text-muted-foreground">
          {t.rich('publicMoved', {
            link: (chunks) => (
              <Link href="/workspace/profile" className="text-foreground underline underline-offset-4">
                {chunks}
              </Link>
            ),
          })}
        </p>
        <ProfileForm profile={me.profile} />
      </section>

      <section aria-labelledby="accounts-h" className="space-y-2">
        <h2 id="accounts-h" className="text-lg font-semibold">
          {t('linked')}
        </h2>
        <ul className="text-sm">
          {me.accounts.map((a) => (
            <li key={a.id}>
              {({ github: 'GitHub', google: 'Google', email: 'Email' } as Record<string, string>)[
                a.provider
              ] ?? a.provider}
            </li>
          ))}
          {me.accounts.length === 0 && <li className="text-muted-foreground">{t('emailOnly')}</li>}
        </ul>
        <p className="text-xs text-muted-foreground">{t('linkedHelp')}</p>
      </section>

      <section aria-labelledby="sessions-h" className="space-y-3">
        <h2 id="sessions-h" className="text-lg font-semibold">
          {t('sessions')}
        </h2>
        <SessionList
          sessions={sessions.map((x) => ({
            id: x.id,
            current: x.current,
            userAgent: x.userAgent ?? null,
            expires: format.dateTime(x.expires, { dateStyle: 'medium' }),
          }))}
        />
      </section>

      {me.platformRoles.length > 0 && (
        <section aria-labelledby="totp-h" className="space-y-3">
          <h2 id="totp-h" className="text-lg font-semibold">
            {t('totp')}
          </h2>
          {me.totpEnrolled ? <p className="text-sm">{t('totpOn')}</p> : <TotpSetup />}
        </section>
      )}

      <section aria-labelledby="data-h" className="space-y-3">
        <h2 id="data-h" className="text-lg font-semibold">
          {t('yourData')}
        </h2>
        <DataRequests requests={JSON.parse(JSON.stringify(dataRequests))} />
      </section>

      <section aria-labelledby="delete-h" className="space-y-3">
        <h2 id="delete-h" className="text-lg font-semibold">
          {t('deletion')}
        </h2>
        <DeletionRequest pending={me.status === 'PENDING_DELETION'} />
      </section>
    </main>
  );
}
