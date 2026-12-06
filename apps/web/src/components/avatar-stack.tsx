import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Pip } from './brand/pip';

type Person =
  | { source: 'pipeline'; handle: string; image: string | null; count: number; lastAt: Date }
  | { source: 'github'; login: string; githubId: string; count: number; lastAt: Date };

/**
 * The people behind a project as a tight row of overlapping circles, newest contributor first. Hovering or
 * focusing a face opens a small card with what they did here; the face links to their Pipeline portfolio, or to
 * GitHub for merged-PR authors who haven't joined Pipeline. Anyone not shown is in the "+N" count.
 */
export async function AvatarStack({ people, others }: { people: Person[]; others: number }) {
  const total = people.length + others;
  if (total === 0) return null;
  const t = await getTranslations('Public');
  const format = await getFormatter();
  const circle =
    'relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full ring-2 ring-background';
  return (
    <div className="flex items-center gap-3">
      <ul aria-label={t('contributorsList')} className="flex -space-x-3">
        {people.map((p, i) => {
          const github = p.source === 'github';
          const name = github ? p.login : p.handle;
          const image = github ? `https://avatars.githubusercontent.com/u/${p.githubId}?s=96&v=4` : p.image;
          const href = github
            ? `https://github.com/${encodeURIComponent(p.login)}`
            : `/contributors/${p.handle}`;
          const last = format.dateTime(p.lastAt, { dateStyle: 'medium' });
          const label = t('contributorAria', { name, count: p.count, date: last });
          const face = (size: number) =>
            image ? (
              // eslint-disable-next-line @next/next/no-img-element -- small avatars from GitHub or the sign-in provider; next/image adds nothing here
              <img
                src={image}
                alt=""
                width={size}
                height={size}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="size-full object-cover"
              />
            ) : (
              <Pip crop="face" className="size-[78%] translate-y-[4%]" />
            );
          const linkClass = `peer ${circle} ${image ? 'bg-[#262626]' : 'bg-[#1f2612]'} text-sm font-medium text-primary transition-transform duration-200 ease-out group-hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`;
          return (
            <li
              key={`${p.source}:${name}`}
              style={{ zIndex: people.length - i }}
              className="group relative hover:!z-50 focus-within:!z-50"
            >
              {github ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={label}
                  className={linkClass}
                >
                  {face(36)}
                </a>
              ) : (
                <Link href={href} aria-label={label} className={linkClass}>
                  {face(36)}
                </Link>
              )}
              {/* Hover card: decorative for pointer users; the link's label already says all of this. */}
              <div
                aria-hidden
                className="pointer-events-none invisible absolute bottom-full left-0 mb-3 w-72 translate-y-1 rounded-xl border border-border bg-[#141414] p-3 opacity-0 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.7)] transition-[opacity,transform,visibility] duration-200 ease-out group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 peer-focus-visible:visible peer-focus-visible:translate-y-0 peer-focus-visible:opacity-100"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full ${image ? 'bg-[#262626]' : 'bg-[#1f2612]'}`}
                  >
                    {face(40)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{name}</p>
                    <p className="text-xs text-muted-foreground">
                      {github ? t('contributorOnGithub') : t('contributorOnPipeline')}
                    </p>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border text-xs">
                  <div className="bg-[#0b0b0b] px-2.5 py-2">
                    <dt className="text-muted-foreground">{t('contributorWork')}</dt>
                    <dd className="mt-0.5 text-sm font-medium text-foreground tabular-nums">{p.count}</dd>
                  </div>
                  <div className="bg-[#0b0b0b] px-2.5 py-2">
                    <dt className="text-muted-foreground">{t('contributorLast')}</dt>
                    <dd className="mt-0.5 text-sm font-medium text-foreground tabular-nums">{last}</dd>
                  </div>
                </dl>
                <p className="mt-3 flex items-center gap-1 text-xs text-primary">
                  {github ? t('contributorOpenGithub') : t('contributorOpenPortfolio')}
                  {github ? (
                    <ArrowUpRight aria-hidden className="size-3.5" />
                  ) : (
                    <ArrowRight aria-hidden className="size-3.5" />
                  )}
                </p>
              </div>
            </li>
          );
        })}
        {others > 0 && (
          <li className="relative">
            <span
              className={`${circle} bg-card text-xs text-muted-foreground tabular-nums`}
              aria-label={t('contributorsMore', { n: others })}
            >
              +{others}
            </span>
          </li>
        )}
      </ul>
      <p className="text-sm text-muted-foreground">{t('contributorsCount', { count: total })}</p>
    </div>
  );
}
