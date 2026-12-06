import { ArrowLeft, MailCheck, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { MARKS, signInProviders } from '@/components/brand/provider-marks';
import { Wordmark } from '@/components/brand/wordmark';
import { Button } from '@/components/ui/button';
import { currentActor } from '@/server/actor';
import { signIn, signOut } from '@/server/auth';
import { PRIVATE } from '@/lib/seo';

export const metadata = PRIVATE;

export const dynamic = 'force-dynamic';

// Only console paths: the admin sign-in never sends anyone elsewhere.
const safe = (u?: string) =>
  u && /^\/admin(\/|$|\?)/.test(u) && !u.startsWith('/admin/signin') ? u : '/admin';

/** The admin console's own sign-in, outside the console shell. Same accounts and providers as the main site. */
export default async function AdminSignIn({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; sent?: string; error?: string }>;
}) {
  const { callbackUrl, sent, error } = await searchParams;
  const redirectTo = safe(callbackUrl);
  const actor = await currentActor();
  if (actor.kind === 'user' && actor.platformRoles.length > 0) redirect(redirectTo);
  const t = await getTranslations('AdminSignIn');
  const ts = await getTranslations('SignIn');
  const tc = await getTranslations('AdminShell');
  const providers = signInProviders(ts);
  const site = process.env.APP_URL ?? '/';

  let body;
  if (actor.kind === 'user')
    body = (
      <div role="status">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldCheck aria-hidden className="size-6" />
        </span>
        <h1 className="mt-6 text-2xl font-medium">{t('notAdmin')}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t('notAdminHelp')}</p>
        <form
          className="mt-8"
          action={async () => {
            'use server';
            await signOut({ redirectTo: '/admin/signin' });
          }}
        >
          <Button type="submit" variant="outline" size="lg" className="h-11 w-full">
            {t('signOut')}
          </Button>
        </form>
      </div>
    );
  else if (sent)
    body = (
      <div role="status">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <MailCheck aria-hidden className="size-6" />
        </span>
        <h1 className="mt-6 text-2xl font-medium">{ts('sentTitle')}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{ts('sent')}</p>
        <Link
          href="/admin/signin"
          className="mt-8 inline-block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {ts('another')}
        </Link>
      </div>
    );
  else
    body = (
      <>
        <h1 className="text-2xl font-medium tracking-[-0.01em]">{t('title')}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t('lede')}</p>
        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-destructive/30 bg-destructive/[0.08] px-3.5 py-2.5 text-sm text-destructive"
          >
            {ts('error')}
          </p>
        )}
        {providers.length > 0 && (
          <div className="mt-7 space-y-2.5">
            {providers.map((p) => (
              <form
                key={p.id}
                action={async () => {
                  'use server';
                  await signIn(p.id, { redirectTo });
                }}
              >
                <Button type="submit" variant="outline" size="lg" className="h-11 w-full gap-2.5">
                  {MARKS[p.id]}
                  {p.label}
                </Button>
              </form>
            ))}
            <div className="flex items-center gap-3 pt-3.5 pb-1 text-xs text-muted-foreground" aria-hidden>
              <span className="h-px flex-1 bg-border" />
              {ts('or')}
              <span className="h-px flex-1 bg-border" />
            </div>
          </div>
        )}
        <form
          className={`space-y-3 ${providers.length ? 'mt-3' : 'mt-7'}`}
          action={async (fd: FormData) => {
            'use server';
            await signIn('email', { email: String(fd.get('email') ?? ''), redirectTo });
          }}
        >
          <label htmlFor="email" className="block text-sm font-medium">
            {ts('email')}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="field h-11 w-full"
          />
          <Button type="submit" size="lg" className="h-11 w-full">
            {ts('sendLink')}
          </Button>
        </form>
      </>
    );

  return (
    <div id="main" className="flex min-h-dvh flex-col bg-surface">
      <header className="flex h-16 items-center gap-2.5 px-6 sm:px-10">
        <Wordmark className="h-3.5 w-auto text-primary" />
        <span className="text-sm text-muted-foreground">{tc('console')}</span>
      </header>
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="animate-rise w-full max-w-[26rem] rounded-3xl border border-border bg-card p-8 shadow-[0_24px_80px_rgb(0_0_0/0.55)] sm:p-10">
          {body}
        </div>
      </main>
      <footer className="px-6 pb-8 text-center sm:px-10">
        <a
          href={site}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t('site')}
        </a>
      </footer>
    </div>
  );
}
