// Keys match the files scripts/capture-tour.mjs writes to public/tour/.
export const ROLES = ['owner', 'public', 'contributor', 'funder', 'admin'] as const;
export const SHOTS: { key: string; role: (typeof ROLES)[number] }[] = [
  { key: 'owner-dashboard', role: 'owner' },
  { key: 'owner-roadmap', role: 'owner' },
  { key: 'owner-application', role: 'owner' },
  { key: 'public-project', role: 'public' },
  { key: 'public-explore', role: 'public' },
  { key: 'contributor-tasks', role: 'contributor' },
  { key: 'contributor-profile', role: 'contributor' },
  { key: 'funder-proposal', role: 'funder' },
  { key: 'admin-admissions', role: 'admin' },
];
