import { getContainer } from '@/server/container';
import { ANONYMOUS } from '@pipeline/domain';

export const dynamic = 'force-dynamic';

export default async function Home() {
  // RSC reads go through services too (IMPLEMENTATION_PLAN.md §3.3 rule 8).
  const sdgs = await getContainer().services.sdgs.list(ANONYMOUS);
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Pipeline</h1>
      <p className="mt-2 text-sm text-neutral-500">
        Reference slice: {sdgs.length} SDGs loaded through service → repository.
      </p>
      <ol className="mt-6 grid gap-1 text-sm">
        {sdgs.map((s) => (
          <li key={s.id}>
            <span className="font-mono text-neutral-500">{s.code}</span> {s.title}
          </li>
        ))}
      </ol>
    </main>
  );
}
