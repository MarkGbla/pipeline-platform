import { auth } from '@/server/auth';
import { redirect } from 'next/navigation';
import { SummaryDemo } from './summary-demo';

export const dynamic = 'force-dynamic';

export default async function DemoPage() {
  const session = await auth();
  if (!session) redirect('/api/auth/signin?callbackUrl=/demo');
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Job flow demo</h1>
      <p className="mt-2 text-sm text-neutral-500">
        Web → outbox → worker → Mastra structured workflow → human review → result, polled from the job API.
      </p>
      <SummaryDemo />
    </main>
  );
}
