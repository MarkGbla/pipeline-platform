import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { currentActor } from '@/server/actor';

export const dynamic = 'force-dynamic';

/** Only platform admins and moderators see the admin area; everyone else gets a 404. Services still enforce RBAC. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await currentActor();
  if (actor.kind !== 'user') redirect('/signin?callbackUrl=/admin/admissions');
  if (actor.platformRoles.length === 0) notFound();
  const t = await getTranslations('Admin');
  return (
    <div className="mx-auto max-w-5xl p-6">
      <nav aria-label={t('nav')} className="mb-6 flex gap-4 border-b pb-3 text-sm">
        <Link href="/admin/admissions" className="font-medium hover:underline">
          {t('admissions')}
        </Link>
        <Link href="/admin/verifications" className="font-medium hover:underline">
          {t('verifications')}
        </Link>
        <Link href="/admin/recognition" className="font-medium hover:underline">
          {t('recognition')}
        </Link>
        <Link href="/admin/privacy" className="font-medium hover:underline">
          {t('privacy')}
        </Link>
        <Link href="/admin/moderation" className="font-medium hover:underline">
          {t('moderation')}
        </Link>
        <Link href="/admin/jobs" className="font-medium hover:underline">
          {t('jobs')}
        </Link>
        <Link href="/admin/audit" className="font-medium hover:underline">
          {t('audit')}
        </Link>
      </nav>
      {children}
    </div>
  );
}
