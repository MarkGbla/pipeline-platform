import { auth } from '@/server/auth';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { SummaryDemo } from './summary-demo';

export const dynamic = 'force-dynamic';

export default async function DemoPage() {
  const session = await auth();
  if (!session) redirect('/api/auth/signin?callbackUrl=/demo');
  const t = await getTranslations('Demo');
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('description')}</p>
      <SummaryDemo />
    </main>
  );
}
