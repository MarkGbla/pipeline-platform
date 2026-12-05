import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { currentActor } from '@/server/actor';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  if ((await currentActor()).kind !== 'user') redirect('/signin?callbackUrl=/workspace');
  return <div className="mx-auto max-w-5xl px-6 py-8">{children}</div>;
}
