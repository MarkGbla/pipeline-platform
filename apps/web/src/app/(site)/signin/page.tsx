import { Check, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { MARKS, signInProviders } from '@/components/brand/provider-marks';
import { Wordmark } from '@/components/brand/wordmark';
import { Button } from '@/components/ui/button';
import { currentActor } from '@/server/actor';
import { signIn } from '@/server/auth';
import { PRIVATE, staticMeta } from '@/lib/seo';

// Sign-in has a name in the tab but stays out of search results.
export const generateMetadata = async () => ({ ...(await staticMeta('signin', '/signin')), ...PRIVATE });

export const dynamic = 'force-dynamic';

// Only same-site paths: never redirect to another origin after sign-in.
const safe = (u?: string) => (u && u.startsWith('/') && !u.startsWith('//') ? u : '/workspace');

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; sent?: string; error?: string }>;
}) {
  const { callbackUrl, sent, error } = await searchParams;
  const redirectTo = safe(callbackUrl);
  if ((await currentActor()).kind === 'user') redirect(redirectTo);
  const t = await getTranslations('SignIn');
  const providers = signInProviders(t);
  const Title = sent ? 'p' : 'h1';
  const link = (href: string) => (c: React.ReactNode) => (
    <Link href={href} className="underline hover:text-foreground">
      {c}
    </Link>
  );

  return (
    <main className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_28rem] lg:gap-20">
      <div className="animate-rise hidden lg:block">
        <Wordmark className="h-4 w-auto text-primary" />
        {/* One h1 per state: on large screens the form's own title is hidden, and the sent state titles itself. */}
        <Title className="mt-10 text-5xl leading-[1.05] font-medium tracking-[-0.03em]">{t('title')}</Title>
        <p className="mt-5 max-w-[44ch] text-lg text-muted-foreground">{t('lede')}</p>
        <ul className="mt-10 space-y-4">
          {(['register', 'tasks', 'fund'] as const).map((k) => (
            <li key={k} className="flex gap-3">
              <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Check aria-hidden className="size-3.5" />
              </span>
              {t(`perks.${k}`)}
            </li>
          ))}
        </ul>
      </div>

      <div className="animate-rise rounded-3xl border border-border bg-card p-7 [animation-delay:100ms] sm:p-9">
        {sent ? (
          <div role="status" className="text-center">
            <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
              <MailCheck aria-hidden className="size-7" />
            </span>
            <h1 className="mt-6 text-2xl font-medium">{t('sentTitle')}</h1>
            <p className="mt-3 text-muted-foreground">{t('sent')}</p>
            <Link
              href={`/signin${callbackUrl ? `?callbackUrl=${encodeURIComponent(redirectTo)}` : ''}`}
              className="mt-8 inline-block text-sm text-muted-foreground underline hover:text-foreground"
            >
              {t('another')}
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-medium lg:hidden">{t('title')}</h1>
            <p className="mt-2 text-sm text-muted-foreground lg:mt-0">{t('newHere')}</p>
            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-destructive/30 bg-destructive/[0.08] px-3.5 py-2.5 text-sm text-destructive"
              >
                {t('error')}
              </p>
            )}
            {providers.length > 0 && (
              <div className="mt-6 space-y-2.5">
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
              </div>
            )}
            {providers.length > 0 && (
              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
                <span className="h-px flex-1 bg-border" />
                {t('or')}
                <span className="h-px flex-1 bg-border" />
              </div>
            )}
            <form
              className={`space-y-3 ${providers.length ? '' : 'mt-6'}`}
              action={async (fd: FormData) => {
                'use server';
                await signIn('email', { email: String(fd.get('email') ?? ''), redirectTo });
              }}
            >
              <label htmlFor="email" className="block text-sm font-medium">
                {t('email')}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.org"
                className="field h-11 w-full"
              />
              <Button type="submit" size="lg" className="h-11 w-full">
                {t('sendLink')}
              </Button>
            </form>
            <p className="mt-6 text-xs leading-5 text-muted-foreground">
              {t.rich('terms', { terms: link('/terms'), guidelines: link('/guidelines') })}{' '}
              {t.rich('privacy', { privacy: link('/privacy') })}
            </p>
          </>
        )}
      </div>
    </main>
  );
}
