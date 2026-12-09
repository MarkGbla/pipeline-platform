import type { ReactNode } from 'react';
import { WorkspaceShell } from '@/components/workspace-shell';
import { getTranslations } from 'next-intl/server';
import { PRIVATE } from '@/lib/seo';

export async function generateMetadata() {
  const t = await getTranslations('Meta.private');
  return { ...PRIVATE, title: t('workspace') };
}

export const dynamic = 'force-dynamic';

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
