import { Activity, ArrowUpRight, Images, MessageSquare } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Pip } from './brand/pip';
import { Readiness } from './readiness';
import { SdgTile } from './sdg-tile';

export type Contributors = {
  people: (
    | { source: 'pipeline'; handle: string; image: string | null }
    | { source: 'github'; login: string; githubId: string }
  )[];
  others: number;
};

type Card = {
  slug: string;
  name: string;
  summary: string | null;
  category: string | null;
  sdgs: { id: number; code: string; title: string }[];
  assessment: { readiness: number; metCount: number } | null;
  showcase?: { count: number; cover: { id: string; kind: string } | null };
  /** Discussion size; the conversation itself lives on the project page. */
  comments?: number;
};

/** Momentum lines, worded by the page (Explore) so their messages stay on the server. */
export type Pulse = { accepted?: string; active?: string };

/** A compact, non-interactive avatar row: the whole card is already the link. */
function Faces({ people, others }: Contributors) {
  const shown = people.slice(0, 4);
  const extra = others + people.length - shown.length;
  const dot = 'flex size-6 items-center justify-center overflow-hidden rounded-full ring-2 ring-card';
  return (
    <span aria-hidden className="flex -space-x-2">
      {shown.map((p, i) => {
        const src =
          p.source === 'github' ? `https://avatars.githubusercontent.com/u/${p.githubId}?s=48&v=4` : p.image;
        const name = p.source === 'github' ? p.login : p.handle;
        return (
          <span
            key={name}
            style={{ zIndex: shown.length - i }}
            className={`${dot} relative ${src ? 'bg-[#262626]' : 'bg-[#1f2612]'}`}
          >
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element -- 24px avatar from GitHub or the sign-in provider
              <img
                src={src}
                alt=""
                width={24}
                height={24}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="size-full object-cover"
              />
            ) : (
              <Pip crop="face" animate={false} className="size-[78%] translate-y-[4%]" />
            )}
          </span>
        );
      })}
      {extra > 0 && (
        <span className={`${dot} relative bg-[#1f1f1f] text-[10px] text-muted-foreground tabular-nums`}>
          +{extra}
        </span>
      )}
    </span>
  );
}

/** `pulse` adds when the project was accepted and its recent work (Explore, where people compare momentum). */
export function ProjectCard({
  p,
  contributors,
  pulse,
}: {
  p: Card;
  contributors?: Contributors;
  pulse?: Pulse;
}) {
  const t = useTranslations('Public');
  const active = pulse?.active;
  const comments = !!p.comments && (
    <p className="ml-auto flex items-center gap-1.5 tabular-nums">
      <MessageSquare aria-hidden className="size-3.5" />
      {t('commentsCount', { count: p.comments })}
    </p>
  );
  const total = contributors ? contributors.people.length + contributors.others : 0;
  const cover = p.showcase?.cover;
  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-border bg-card p-6 transition-colors duration-300 hover:border-[#3a3a3a] hover:bg-[#171717]">
      {/* No screenshots yet: Pip stands in, so every card in a grid keeps the same shape. */}
      {!cover && (
        <div
          aria-hidden
          className="relative -mx-6 -mt-6 mb-5 flex aspect-[16/9] items-center justify-center overflow-hidden rounded-t-2xl border-b border-border bg-[#0b0b0b] bg-[linear-gradient(to_right,rgb(255_255_255/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.05)_1px,transparent_1px)] bg-size-[32px_32px] bg-center"
        >
          <Pip
            animate={false}
            className="size-[46%] transition-transform duration-700 ease-(--ease-out-expo) group-hover:-translate-y-1 group-hover:scale-[1.03]"
          />
        </div>
      )}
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
      {(p.category || pulse?.accepted) && (
        <p className="mt-1 text-xs text-muted-foreground">
          {[p.category && t(`categories.${p.category}`), pulse?.accepted].filter(Boolean).join(' · ')}
        </p>
      )}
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
      <div className="mt-auto space-y-4 pt-6">
        {((contributors && total > 0) || !!p.comments || !!active) && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted-foreground">
            {contributors && total > 0 && (
              <p className="flex items-center gap-2">
                <Faces {...contributors} />
                {t('contributorsCount', { count: total })}
              </p>
            )}
            {/* The extra wrapper only when there's activity: other lists keep their markup (and page weight). */}
            {active ? (
              <div className="ml-auto flex items-center gap-4">
                <p className="flex items-center gap-1.5 text-foreground/80 tabular-nums">
                  <Activity aria-hidden className="size-3.5 text-primary" />
                  {active}
                </p>
                {comments}
              </div>
            ) : (
              comments
            )}
          </div>
        )}
        {p.assessment ? (
          <Readiness compact {...p.assessment} />
        ) : (
          <p className="text-sm text-muted-foreground">{t('notAssessed')}</p>
        )}
      </div>
    </article>
  );
}
