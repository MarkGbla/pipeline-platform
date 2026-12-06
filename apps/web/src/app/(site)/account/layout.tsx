import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { WorkspaceShell } from '@/components/workspace-shell';
import { hostsFromEnv } from '@/server/hosts';

export const dynamic = 'force-dynamic';

/** Settings live in the workspace sidebar. On the admin host there is no workspace, so the page stands alone. */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const admin = hostsFromEnv().admin;
  if (admin && (await headers()).get('host')?.toLowerCase() === admin) return children;
  return <WorkspaceShell from="/account">{children}</WorkspaceShell>;
}
