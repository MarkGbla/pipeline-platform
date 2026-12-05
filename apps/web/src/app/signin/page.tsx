import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { currentActor } from '@/server/actor';
import { signIn } from '@/server/auth';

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
  const providers = [
    process.env.AUTH_GITHUB_ID && { id: 'github', label: t('github') },
    process.env.AUTH_GOOGLE_ID && { id: 'google', label: t('google') },
    process.env.AUTH_OIDC_ISSUER && {
      id: 'oidc',
      label: t('oidc', { name: process.env.AUTH_OIDC_NAME ?? 'SSO' }),
    },
  ].filter(Boolean) as { id: string; label: string }[];

  return (
    <main className="mx-auto max-w-sm space-y-6 px-6 py-12">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      {sent && (
        <p role="status" className="rounded-md border p-3 text-sm">
          {t('sent')}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t('error')}
        </p>
      )}
      {providers.map((p) => (
        <form
          key={p.id}
          action={async () => {
            'use server';
            await signIn(p.id, { redirectTo });
          }}
        >
          <Button type="submit" variant="outline" className="w-full">
            {p.label}
          </Button>
        </form>
      ))}
      <form
        className="space-y-2"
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
          className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
        />
        <Button type="submit" className="w-full">
          {t('sendLink')}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">{t('terms')}</p>
    </main>
  );
}
