import { ANONYMOUS, avatarKey } from '@pipeline/domain';
import { getTranslations } from 'next-intl/server';
import { ShareLink } from '@/components/share-link';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { AvatarUpload } from './avatar-upload';
import { Claim, Contributions, MyWork, ProfileForm } from './forms';

export default async function ProfilePage() {
  const actor = await requireUser('/workspace/profile');
  const t = await getTranslations('Profile');
  const s = getContainer().services;
  const [mine, sdgs, me] = await Promise.all([
    s.contributors.getMine(actor),
    s.sdgs.list(ANONYMOUS),
    s.identity.getMe(actor),
  ]);
  const uploaded = !!avatarKey(me.profile?.avatarUrl);
  const titles = Object.fromEntries(mine.tasks.map((x) => [x.id, x]));
  return (
    <main className="space-y-10">
      <header className="space-y-1">
        <h1 className="text-3xl font-medium tracking-[-0.02em] sm:text-4xl">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('help')}</p>
        {mine.profile && (
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <ShareLink path={`/contributors/${mine.profile.handle}`} title={mine.profile.handle} />
            <a href={`/contributors/${mine.profile.handle}`} className="text-sm underline">
              {t('viewPublic')}
            </a>
            <p className="w-full text-xs text-muted-foreground">{t('shareHelp')}</p>
          </div>
        )}
      </header>
      <AvatarUpload src={uploaded ? me.profile!.avatarUrl : (me.image ?? null)} uploaded={uploaded} />
      <ProfileForm
        identity={{ displayName: me.profile?.displayName ?? me.name ?? '', bio: me.profile?.bio ?? '' }}
        profile={
          mine.profile && {
            ...mine.profile,
            portfolioLinks: mine.profile.portfolioLinks as { label: string; url: string }[],
          }
        }
        skills={mine.skills.map((k) => ({ slug: k.slug, name: k.name }))}
        sdgs={sdgs.map((g) => ({ id: g.id, title: g.title }))}
      />
      <Claim githubLinked={mine.githubLinked} claimable={mine.claimable} />
      <MyWork
        assignments={mine.assignments.map((a) => ({
          id: a.id,
          status: a.status,
          taskId: a.taskId,
          title: titles[a.taskId]?.title ?? '',
          project: titles[a.taskId]?.project.name ?? '',
          taskState: titles[a.taskId]?.state ?? '',
          prs: titles[a.taskId]?.githubPrNumbers.length ?? 0,
        }))}
      />
      <Contributions
        items={mine.contributions.map((c) => ({
          id: c.id,
          title: c.title,
          type: c.type,
          status: c.status,
          project: c.project.name,
          openCorrection: c.corrections.some((x) => x.status === 'OPEN'),
        }))}
      />
    </main>
  );
}
