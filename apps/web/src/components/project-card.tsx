import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Readiness } from './readiness';

type Card = {
  slug: string;
  name: string;
  summary: string | null;
  category: string | null;
  sdgs: { id: number; code: string; title: string }[];
  assessment: { readiness: number; metCount: number } | null;
};

export function ProjectCard({ p }: { p: Card }) {
  const t = useTranslations('Public');
  return (
    <article className="flex flex-col gap-2 rounded-lg border p-4">
      <h3 className="font-semibold">
        <Link href={`/projects/${p.slug}`} className="hover:underline">
          {p.name}
        </Link>
      </h3>
      {p.summary && <p className="line-clamp-3 text-sm text-muted-foreground">{p.summary}</p>}
      <p className="text-xs">{p.sdgs.map((s) => s.code).join(' · ')}</p>
      <div className="mt-auto pt-2">
        {p.assessment ? (
          <Readiness compact {...p.assessment} />
        ) : (
          <p className="text-xs text-muted-foreground">{t('notAssessed')}</p>
        )}
      </div>
    </article>
  );
}
