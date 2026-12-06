import type { GitHubActivity } from '@pipeline/domain';
import {
  ArrowUpRight,
  BookMarked,
  CircleDot,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Pip } from '@/components/brand/pip';

type Repo = {
  fullName: string;
  url: string;
  defaultBranch: string;
  activity: GitHubActivity | null;
  activityAt: Date | null;
};

// GitHub's state colours, in the brand's palette: open is lime, merged is violet, closed recedes.
/** Rows per list: enough to show momentum, short enough to keep the page about the project. */
const SHOWN = 3;

const PULL = {
  open: { Icon: GitPullRequest, tone: 'text-primary' },
  merged: { Icon: GitMerge, tone: 'text-violet' },
  closed: { Icon: GitPullRequestClosed, tone: 'text-muted-foreground' },
} as const;

/**
 * The project's public repository and its recent work, laid out the way GitHub shows it (repo header, boxed lists
 * with counters, two-line rows) so it reads at a glance as GitHub data. The lead progress signal on the page.
 */
export async function GitHubActivitySection({ repo }: { repo: Repo }) {
  const t = await getTranslations('GitHubActivity');
  const format = await getFormatter();
  const a = repo.activity;
  const ago = (iso: string) => format.relativeTime(new Date(iso));
  const count = (n: number) => (n >= 100 ? t('many') : format.number(n));
  const [owner, name] = repo.fullName.split('/');
  const who = (author: string | null) => author ?? t('ghost');
  return (
    <section aria-labelledby="github-h">
      <h2 id="github-h" className="sr-only">
        {t('title')}
      </h2>
      {/* Repository header, as on github.com: icon, owner / name, visibility badge. */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-start gap-2 text-lg">
            <BookMarked aria-hidden className="mt-1 size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 break-words">
              <span className="text-muted-foreground">{owner}</span>
              <span className="px-1 text-muted-foreground">/</span>
              <span className="font-medium">{name}</span>
              <span className="ml-2 inline-block rounded-full border border-border px-2 py-px align-middle text-xs text-muted-foreground">
                {t('public')}
              </span>
            </span>
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-[#0b0b0b] px-2 py-1 font-mono text-foreground">
              <GitBranch aria-hidden className="size-3.5 text-muted-foreground" />
              {repo.defaultBranch}
            </span>
            {a && <span>{a.pushedAt ? t('pushed', { when: ago(a.pushedAt) }) : t('never')}</span>}
            {repo.activityAt && <span>{t('updated', { when: format.relativeTime(repo.activityAt) })}</span>}
          </p>
        </div>
        <a
          href={repo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#3a3a3a] px-3 text-sm font-medium transition-colors hover:border-[#555] hover:bg-accent"
        >
          {t('viewOnGitHub')}
          <ArrowUpRight
            aria-hidden
            className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
          <span className="sr-only"> {t('opensGitHub')}</span>
        </a>
      </div>

      {!a ? (
        <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          {t('pending')}
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          <Box
            Icon={GitCommitHorizontal}
            title={t('commits')}
            empty={t('noCommits', { branch: repo.defaultBranch })}
          >
            {a.commits.slice(0, SHOWN).map((c) => (
              <Row
                key={c.sha}
                lead={<Avatar src={c.avatar} />}
                href={c.url}
                title={c.message}
                meta={c.author ? t('committed', { author: c.author, when: ago(c.at) }) : ago(c.at)}
                trail={
                  <span className="rounded-md border border-border bg-[#0b0b0b] px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    {c.sha}
                  </span>
                }
              />
            ))}
          </Box>
          <>
            <Box
              Icon={GitPullRequest}
              title={t('pulls')}
              counter={t('openCount', { count: count(a.openPulls) })}
              empty={t('noPulls')}
              more={{ href: `${repo.url}/pulls`, label: t('viewAll') }}
            >
              {a.pulls.slice(0, SHOWN).map((p) => {
                const { Icon, tone } = PULL[p.state];
                return (
                  <Row
                    key={p.number}
                    lead={<Icon role="img" aria-label={t(`state.${p.state}`)} className={`size-4 ${tone}`} />}
                    href={p.url}
                    title={p.title}
                    meta={t('pullMeta', {
                      state: p.state,
                      number: p.number,
                      author: who(p.author),
                      when: ago(p.at),
                    })}
                  />
                );
              })}
            </Box>
            <Box
              Icon={CircleDot}
              title={t('issues')}
              counter={t('openCount', { count: count(a.openIssues) })}
              empty={t('noIssues')}
              more={{ href: `${repo.url}/issues`, label: t('viewAll') }}
            >
              {a.issues.slice(0, SHOWN).map((i) => (
                <Row
                  key={i.number}
                  lead={<CircleDot aria-hidden className="size-4 text-primary" />}
                  href={i.url}
                  title={i.title}
                  meta={t('issueMeta', { number: i.number, author: who(i.author), when: ago(i.at) })}
                />
              ))}
            </Box>
          </>
        </div>
      )}
    </section>
  );
}

/** GitHub's "Box": a bordered list with a tinted header carrying an icon, a title and a counter. */
function Box({
  Icon,
  title,
  counter,
  empty,
  more,
  children,
}: {
  Icon: LucideIcon;
  title: string;
  counter?: string;
  empty: string;
  more?: { href: string; label: string };
  children: ReactNode[];
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-[#141414] px-4 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <Icon aria-hidden className="size-4 text-muted-foreground" />
          {title}
          {counter && (
            <span className="rounded-full bg-[#262626] px-2 py-px text-xs font-normal text-muted-foreground tabular-nums">
              {counter}
            </span>
          )}
        </h3>
        {more && (
          <a
            href={more.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted-foreground hover:text-primary"
          >
            {more.label}
          </a>
        )}
      </div>
      {children.length ? (
        <ul className="divide-y divide-border">{children}</ul>
      ) : (
        <div className="flex flex-col items-center gap-2 px-4 py-7 text-center">
          <Pip crop="face" animate={false} className="size-9 opacity-80" />
          <p className="text-sm text-muted-foreground">{empty}</p>
        </div>
      )}
    </div>
  );
}

function Row({
  lead,
  href,
  title,
  meta,
  trail,
}: {
  lead: ReactNode;
  href: string;
  title: string;
  meta: string;
  trail?: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[#151515]">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center">{lead}</span>
      <div className="min-w-0 flex-1">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="block truncate text-sm font-medium hover:text-primary"
        >
          {title}
        </a>
        <p className="mt-0.5 text-xs text-muted-foreground sm:truncate">{meta}</p>
      </div>
      {trail && <span className="hidden shrink-0 self-center sm:block">{trail}</span>}
    </li>
  );
}

/** A GitHub avatar (only GitHub's own avatar host); a neutral dot when there's none. */
function Avatar({ src }: { src?: string | null }) {
  return src?.startsWith('https://avatars.githubusercontent.com/') ? (
    // eslint-disable-next-line @next/next/no-img-element -- a 20px avatar from GitHub's CDN
    <img
      src={`${src}${src.includes('?') ? '&' : '?'}s=40`}
      alt=""
      width={20}
      height={20}
      loading="lazy"
      className="size-5 rounded-full"
    />
  ) : (
    <span aria-hidden className="size-5 rounded-full bg-[#262626]" />
  );
}
