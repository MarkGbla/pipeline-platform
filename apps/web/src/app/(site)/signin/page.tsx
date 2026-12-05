import { Check, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Wordmark } from '@/components/brand/wordmark';
import { Button } from '@/components/ui/button';
import { currentActor } from '@/server/actor';
import { signIn } from '@/server/auth';

export const dynamic = 'force-dynamic';

// Only same-site paths: never redirect to another origin after sign-in.
const safe = (u?: string) => (u && u.startsWith('/') && !u.startsWith('//') ? u : '/workspace');

// Official marks, drawn inline (no third-party requests on the sign-in page).
const MARKS: Record<string, React.ReactNode> = {
  github: (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4.5 fill-current">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  ),
  google: (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4.5">
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.5 5.5 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.17 3.57-8.81Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.92l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95h-4v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.29 14.28a7.2 7.2 0 0 1 0-4.56v-3.1h-4a12 12 0 0 0 0 10.76l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.43-3.43A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.29 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  ),
};

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; sent?: string; error?: string }>;
}) {
  const { callbackUrl, sent, error } = await searchParams;
  const redirectTo = safe(callbackUrl);
  if ((await currentActor()).kind === 'user') redirect(redirectTo);
  const t = await getTranslations('SignIn');
  const providers = [
    process.env.AUTH_GITHUB_ID && { id: 'github', label: t('github') },
    process.env.AUTH_GOOGLE_ID && { id: 'google', label: t('google') },
    process.env.AUTH_OIDC_ISSUER && {
      id: 'oidc',
      label: t('oidc', { name: process.env.AUTH_OIDC_NAME ?? 'SSO' }),
    },
  ].filter(Boolean) as { id: string; label: string }[];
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
