import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { RemoveComment } from '@/components/discussion/remove-comment';
import { currentActor } from '@/server/actor';
import { getContainer } from '@/server/container';
import { UpdateComposer } from './update-composer';

/**
 * Updates from the project's team, newest first, as a dated changelog. `manage` is the workspace tab, where the team
 * posts and removes them; the public page only reads them, and hides the section while there are none.
 */
export async function ProjectUpdates({
  slug,
  manage = false,
  className,
}: {
  slug: string;
  manage?: boolean;
  className?: string;
}) {
  const actor = await currentActor();
  const list = await getContainer().services.projectUpdates.list(slug, actor);
  const { updates } = list;
  const canPost = manage && list.canPost;
  if (!manage && !updates.length) return null;
  const t = await getTranslations('Updates');
  const format = await getFormatter();
  return (
    <section aria-labelledby="updates-h" className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="updates-h" className={manage ? 'text-xl font-semibold' : 'text-lg font-medium'}>
            {t(manage ? 'manageTitle' : 'title')}
          </h2>
          <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">
            {t(manage ? 'manageIntro' : 'intro')}
          </p>
        </div>
        {!manage && list.projectId && (
          <Link
            href={`/workspace/projects/${list.projectId}/updates`}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            {t('manageLink')}
          </Link>
        )}
        {canPost && (
          <UpdateComposer
            slug={slug}
            labels={{
              open: t('open'),
              title: t('titleLabel'),
              titlePlaceholder: t('titlePlaceholder'),
              body: t('bodyLabel'),
              bodyPlaceholder: t('bodyPlaceholder'),
              hint: t('hint'),
              post: t('post'),
              posting: t('posting'),
              cancel: t('cancel'),
            }}
          />
        )}
      </div>
      {updates.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          {t('emptyTeam')}
        </p>
      ) : (
        // A timeline: a rail with a node per update, the date leading each entry.
        <ol className="mt-6 space-y-7 border-l border-border pl-6">
          {updates.map((u, i) => (
            <li key={u.id} className="relative">
              <span
                aria-hidden
                className={`absolute top-1.5 -left-[29px] size-2.5 rounded-full ring-4 ring-card ${i === 0 ? 'bg-primary' : 'bg-[#3a3a3a]'}`}
              />
              <article aria-labelledby={`update-${u.id}`}>
                <time
                  dateTime={u.createdAt.toISOString()}
                  className="text-xs text-muted-foreground"
                  title={format.dateTime(u.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                >
                  {format.dateTime(u.createdAt, { dateStyle: 'medium' })}
                </time>
                <h3 id={`update-${u.id}`} className="mt-1 font-medium">
                  {u.title}
                </h3>
                <p className="mt-1.5 max-w-[68ch] text-[15px] leading-relaxed break-words whitespace-pre-line text-pretty text-muted-foreground">
                  {u.body}
                </p>
                {canPost && (
                  <div className="mt-2 text-xs">
                    <RemoveComment
                      id={u.id}
                      endpoint="/api/v1/project-updates"
                      labels={{
                        remove: t('remove'),
                        confirm: t('confirmRemove'),
                        yes: t('yesRemove'),
                        cancel: t('cancel'),
                      }}
                    />
                  </div>
                )}
              </article>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
