import { DomainError } from '@pipeline/domain';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/server/actor';
import { getContainer } from '@/server/container';
import { OrgManager } from './manager';
import { Verification } from './verification';
import { FundingList } from '@/components/funding-list';

export default async function OrgPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireUser(`/workspace/orgs/${id}`);
  const s = getContainer().services.organizations;
  const t = await getTranslations('Orgs');
  let org, members;
  try {
    [org, members] = await Promise.all([s.get(actor, id), s.listMembers(actor, id)]);
  } catch (e) {
    if (e instanceof DomainError && e.code === 'organization.not_found') notFound();
    throw e;
  }
  const myRole = members.find((m) => actor.kind === 'user' && m.userId === actor.userId)?.role ?? null;
  const manage = myRole === 'OWNER' || myRole === 'ADMIN';
  const invitations = manage ? await s.listInvitations(actor, id) : [];
  const verifications = manage ? await getContainer().services.orgVerification.status(actor, id) : [];
  return (
    <main className="space-y-6">
      <header>
        <p className="text-sm text-muted-foreground">
          {t(`types.${org.type}`)} · {t(`verification.${org.verificationStatus}`)}
        </p>
        <h1 className="text-2xl font-semibold">{org.name}</h1>
      </header>
      <OrgManager
        org={{
          id: org.id,
          name: org.name,
          website: org.website,
          description: org.description,
          revision: (org as { revision?: number }).revision ?? 0,
        }}
        members={members}
        invitations={invitations.map((i) => ({ id: i.id, email: i.email, role: i.role }))}
        myRole={myRole}
        myUserId={actor.kind === 'user' ? actor.userId : ''}
      />
      {org.type === 'FUNDER' && (
        <FundingList rows={await getContainer().services.funding.listForOrg(actor, id)} />
      )}
      {manage && (
        <Verification orgId={id} website={org.website} history={JSON.parse(JSON.stringify(verifications))} />
      )}
    </main>
  );
}
