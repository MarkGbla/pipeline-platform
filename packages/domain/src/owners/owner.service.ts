import type { UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { PublicDiscoveryService } from '../discovery/public-discovery.service';
import type { Clock } from '../ports/clock';
import type { Actor } from '../shared/actor';
import { NotFoundError } from '../shared/errors';

const PROJECTS_SHOWN = 24;
const IN_REVIEW = ['SUBMITTED', 'SCREENING', 'UNDER_REVIEW', 'CHANGES_REQUESTED'];

/**
 * Project owners, in public and for admins. A person is public only through their own profile, and their projects
 * only if they turned on "projects"; an organization is public once it is verified or owns a public project.
 */
export function createOwnerService({
  uow,
  clock,
  discovery,
}: {
  uow: Pick<UnitOfWork, 'read'>;
  clock: Clock;
  discovery: PublicDiscoveryService;
}) {
  return {
    /** The owner line on a public project: an organization, a person who opted in, or nobody. */
    async ofProject(slug: string) {
      const o = await uow.read.publicProjects.ownerBySlug(slug);
      if (!o) throw new NotFoundError('project.not_found');
      if (o.ownerOrgId) {
        const org = await uow.read.organizations.findById(o.ownerOrgId);
        return org
          ? {
              kind: 'org' as const,
              slug: org.slug,
              name: org.name,
              verified: org.verificationStatus === 'VERIFIED',
            }
          : null;
      }
      const u = o.ownerUserId ? await uow.read.owners.person(o.ownerUserId) : null;
      const p = u?.contributorProfile;
      if (!u || !p || p.hiddenAt || u.status !== 'ACTIVE' || !p.publicFields.includes('projects'))
        return null;
      return {
        kind: 'person' as const,
        handle: p.handle,
        name: p.publicFields.includes('name') ? (u.profile?.displayName ?? null) : null,
      };
    },

    /**
     * Whether the signed-in person owns public projects their profile can't show yet: `create` (no profile),
     * `projects` (profile hides them), or null when there's nothing to nudge about.
     */
    async profileNudge(actor: Actor) {
      if (actor.kind !== 'user') return null;
      const { total } = await discovery.list({ ownerUserId: actor.userId });
      if (total === 0) return null;
      const p = (await uow.read.owners.person(actor.userId))?.contributorProfile;
      if (!p) return { kind: 'create' as const, projects: total };
      if (p.hiddenAt || p.publicFields.includes('projects')) return null;
      return { kind: 'projects' as const, projects: total, handle: p.handle };
    },

    /** Projects on a person's profile; empty unless they chose to show them. */
    async personProjects(handle: string) {
      const p = await uow.read.contributors.findProfileByHandle(handle.toLowerCase());
      if (!p || p.hiddenAt || p.user.status !== 'ACTIVE') throw new NotFoundError('contributor.not_found');
      if (!p.publicFields.includes('projects')) return { shown: false, items: [], total: 0 };
      const { items, total } = await discovery.list({ ownerUserId: p.userId });
      return { shown: true, items, total };
    },

    /** An organization's public page. Unverified organizations with nothing public stay private. */
    /** Every public project, profile and organization page, with when it last changed (for the sitemap). */
    async sitemap() {
      const [projects, { people, orgs }] = await Promise.all([
        uow.read.publicProjects.listSlugs(),
        uow.read.owners.indexable(),
      ]);
      return {
        projects: projects.map((p) => ({ path: `/projects/${p.slug}`, updatedAt: p.updatedAt })),
        people: people.map((p) => ({ path: `/contributors/${p.handle}`, updatedAt: p.updatedAt })),
        orgs: orgs.map((o) => ({ path: `/orgs/${o.slug}`, updatedAt: o.updatedAt })),
      };
    },

    async organization(slug: string) {
      const org = await uow.read.organizations.findBySlug(slug.toLowerCase());
      if (!org) throw new NotFoundError('org.not_found');
      const { items, total } = await discovery.list({ ownerOrgId: org.id });
      const verified = org.verificationStatus === 'VERIFIED';
      if (!verified && total === 0) throw new NotFoundError('org.not_found');
      return {
        slug: org.slug,
        name: org.name,
        type: org.type,
        website: org.website && /^https:\/\//i.test(org.website) ? org.website : null,
        description: org.description,
        verified,
        projects: items.slice(0, PROJECTS_SHOWN),
        total,
      };
    },

    /** Admin directory: every owner, person or organization, with all their projects in any state. */
    async directory(actor: Actor, q?: string) {
      authorize(actor, 'admin.owners.view', { now: clock.now() });
      const { projects, users } = await uow.read.owners.directory();
      const people = new Map(users.map((u) => [u.id, u]));
      type Row = {
        key: string;
        kind: 'person' | 'org';
        name: string;
        detail: string | null;
        href: string | null;
        verified: boolean;
        projects: { id: string; slug: string; name: string; state: string; createdAt: Date }[];
      };
      const rows = new Map<string, Row>();
      for (const p of projects) {
        const org = p.ownerOrg;
        const u = !org && p.ownerUserId ? people.get(p.ownerUserId) : undefined;
        if (!org && !u) continue;
        const key = org ? `org:${org.id}` : `user:${u!.id}`;
        let row = rows.get(key);
        if (!row) {
          row = org
            ? {
                key,
                kind: 'org',
                name: org.name,
                detail: org.type,
                href: `/orgs/${org.slug}`,
                verified: org.verificationStatus === 'VERIFIED',
                projects: [],
              }
            : {
                key,
                kind: 'person',
                name: u!.profile?.displayName ?? u!.contributorProfile?.handle ?? u!.email ?? u!.id,
                detail: u!.email,
                href: u!.contributorProfile ? `/contributors/${u!.contributorProfile.handle}` : null,
                verified: false,
                projects: [],
              };
          rows.set(key, row);
        }
        row.projects.push({ id: p.id, slug: p.slug, name: p.name, state: p.state, createdAt: p.createdAt });
      }
      const needle = q?.trim().toLowerCase();
      const count = (r: Row, states: string[]) => r.projects.filter((p) => states.includes(p.state)).length;
      return [...rows.values()]
        .filter(
          (r) =>
            !needle ||
            [r.name, r.detail ?? '', ...r.projects.map((p) => p.name)].some((s) =>
              s.toLowerCase().includes(needle),
            ),
        )
        .map((r) => ({
          ...r,
          counts: {
            live: count(r, ['APPROVED']),
            review: count(r, IN_REVIEW),
            draft: count(r, ['DRAFT']),
            other: count(r, ['REJECTED', 'SUSPENDED', 'ARCHIVED']),
          },
        }));
    },
  };
}
export type OwnerService = ReturnType<typeof createOwnerService>;
