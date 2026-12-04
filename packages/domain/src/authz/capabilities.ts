/** Every capability the platform checks. Services ask `can(actor, capability, resource)`. */
export const CAPABILITIES = [
  'project.browse',
  'project.register',
  'project.edit',
  'project.submit',
  'project.authorizeGitHub',
  'project.manageMembers',
  'project.viewPrivate',
  'task.request',
  'task.manage',
  'funding.propose',
  'funding.review',
  'sponsorship.toggle',
  'admission.decide',
  'application.prepare',
  'application.support',
  'project.moderate',
  'org.manageMembers',
  'org.update',
  'admin.audit.view',
] as const;
export type Capability = (typeof CAPABILITIES)[number];
