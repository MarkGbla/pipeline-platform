import { ArrowUpRight, Images } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Readiness } from './readiness';
import { SdgTile } from './sdg-tile';

type Card = {
  slug: string;
  name: string;
  summary: string | null;
  category: string | null;
  sdgs: { id: number; code: string; title: string }[];
  assessment: { readiness: number; metCount: number } | null;
  showcase?: { count: number; cover: { id: string; kind: string } | null };
};

export function ProjectCard({ p }: { p: Card }) {
  const t = useTranslations('Public');
  const cover = p.showcase?.cover;
  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-border bg-card p-6 transition-colors duration-300 hover:border-[#3a3a3a] hover:bg-[#171717]">
      {cover && (
        <div className="relative -mx-6 -mt-6 mb-5 aspect-[16/9] overflow-hidden rounded-t-2xl border-b border-border bg-[#0b0b0b]">
          {/* eslint-disable-next-line @next/next/no-img-element -- re-encoded and sized by our own route */}
          <img
            src={`/api/v1/public/media/${cover.id}?size=thumb`}
            alt=""
            loading="lazy"
            decoding="async"
            className={`h-full w-full transition-transform duration-700 ease-(--ease-out-expo) group-hover:scale-[1.03] ${
              cover.kind === 'MOBILE' ? 'object-contain py-3' : 'object-cover object-top'
            }`}
          />
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-xs backdrop-blur-sm">
            <Images aria-hidden className="size-3.5" />
            {t('images', { n: p.showcase!.count })}
          </span>
        </div>
      )}
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-lg font-medium tracking-tight">
          {/* The whole card is the link target; the heading carries the accessible name. */}
          <Link href={`/projects/${p.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
            {p.name}
          </Link>
        </h3>
        <ArrowUpRight
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-[transform,color] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
        />
      </div>
      {p.category && <p className="mt-1 text-xs text-muted-foreground">{t(`categories.${p.category}`)}</p>}
      {p.summary && <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{p.summary}</p>}
      {p.sdgs.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={t('sdgs')}>
          {p.sdgs.map((s) => (
            <li key={s.id}>
              <SdgTile id={s.id} title={s.title} size="sm" />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto pt-6">
        {p.assessment ? (
          <Readiness compact {...p.assessment} />
        ) : (
          <p className="text-sm text-muted-foreground">{t('notAssessed')}</p>
        )}
      </div>
    </article>
  );
}
