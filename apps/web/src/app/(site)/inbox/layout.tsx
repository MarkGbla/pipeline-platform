import type { ReactNode } from 'react';
import { WorkspaceShell } from '@/components/workspace-shell';

export const dynamic = 'force-dynamic';

export default function InboxLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell from="/inbox">{children}</WorkspaceShell>;
}
