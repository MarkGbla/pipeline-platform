import { APPROVED_LICENSES, detectSpdx } from './spdx';
import type { AssessmentInput, EvidenceRef, RepoFile, RuleOutcome } from './types';

/** Pure deterministic checks, keyed by rule id. Same input → same output (reproducible per commit). */
type Check = (i: AssessmentInput) => RuleOutcome;

export const fileRef = (i: AssessmentInput, f: RepoFile, excerpt?: string): EvidenceRef => ({
  ref: `repo:${f.path}`,
  sourceType: 'REPO_FILE',
  path: f.path,
  sha: f.sha,
  commitSha: i.repo?.commitSha,
  excerpt: excerpt?.slice(0, 300),
  visibility: 'PUBLIC',
});
const files = (i: AssessmentInput, cls: string, rootOnly = false) =>
  (i.repo?.files ?? []).filter((f) => f.classification === cls && (!rootOnly || !f.path.includes('/')));
const noRepo = (what: string): RuleOutcome => ({
  status: 'NOT_MET',
  gaps: ['No repository is connected'],
  actions: [`Connect the project's GitHub repository so Pipeline can check ${what}.`],
  evidence: [],
});
const outcome = (
  status: RuleOutcome['status'],
  findings: string,
  evidence: EvidenceRef[],
  gaps: string[] = [],
  actions: string[] = [],
): RuleOutcome => ({
  status,
  confidence: 'high',
  findings,
  evidence,
  gaps,
  actions,
});

export const CHECKS: Record<string, Check> = {
  'I1.sdg_selected': (i) =>
    i.project.sdgs.length > 0
      ? outcome(
          'MET',
          `${i.project.sdgs.length} SDG(s) selected.`,
          i.project.sdgs.map((s) => ({
            ref: `form:sdg:${s.sdgId}`,
            sourceType: 'PROJECT_PROFILE',
            visibility: 'PUBLIC',
          })),
        )
      : outcome(
          'NOT_MET',
          'No SDG selected.',
          [],
          ['No SDG selected'],
          ['Select the SDGs your project advances on the project profile.'],
        ),

  'I2.license_file_present': (i) => {
    if (!i.repo) return noRepo('the license file');
    const lic = files(i, 'license', true);
    return lic.length
      ? outcome(
          'MET',
          `License file found: ${lic.map((f) => f.path).join(', ')}.`,
          lic.map((f) => fileRef(i, f)),
        )
      : outcome(
          'NOT_MET',
          'No license file at the repository root.',
          [],
          ['No LICENSE file'],
          ['Add a LICENSE file at the repository root.'],
        );
  },

  'I2.license_approved': (i) => {
    if (!i.repo) return noRepo('the license');
    const lic = files(i, 'license', true).filter((f) => f.content);
    if (!lic.length)
      return outcome(
        'NOT_MET',
        'No readable license file.',
        [],
        ['License could not be read'],
        ['Add a standard license text to LICENSE.'],
      );
    const found = lic.map((f) => ({ f, id: detectSpdx(f.content!) }));
    const approved = found.filter((x) => x.id && APPROVED_LICENSES.has(x.id));
    if (approved.length)
      return outcome(
        'MET',
        `Approved open license detected: ${[...new Set(approved.map((x) => x.id))].join(', ')}.`,
        approved.map((x) => fileRef(i, x.f, x.id!)),
      );
    const ids = found.map((x) => x.id).filter(Boolean);
    return ids.length
      ? outcome(
          'NOT_MET',
          `Detected license (${ids.join(', ')}) is not on the approved list.`,
          found.map((x) => fileRef(i, x.f)),
          ['License not approved'],
          [
            'Relicense under an OSI-approved (software), Creative Commons (content) or Open Data Commons (data) license.',
          ],
        )
      : {
          ...outcome(
            'HUMAN_VERIFICATION_REQUIRED',
            'License text not recognised; a reviewer must confirm it.',
            found.map((x) => fileRef(i, x.f)),
          ),
          confidence: 'low',
        };
  },

  'I4.core_dependencies_listed': (i) => {
    if (!i.repo) return noRepo('dependency manifests');
    const m = files(i, 'manifest');
    return m.length
      ? outcome(
          'MET',
          `Dependency manifests found: ${m
            .slice(0, 5)
            .map((f) => f.path)
            .join(', ')}.`,
          m.slice(0, 10).map((f) => fileRef(i, f)),
        )
      : outcome(
          'NOT_MET',
          'No dependency manifest found.',
          [],
          ['Dependencies are not declared'],
          ['Declare dependencies in a standard manifest (package.json, requirements.txt, go.mod…).'],
        );
  },

  'I5.readme_present': (i) => {
    if (!i.repo) return noRepo('the README');
    const readme = files(i, 'readme', true)[0];
    if (!readme)
      return outcome(
        'NOT_MET',
        'No README at the repository root.',
        [],
        ['No README'],
        ['Add a README explaining what the project does and how to use it.'],
      );
    const text = readme.content ?? '';
    const headings = (text.match(/^#{1,3}\s+\S/gm) ?? []).length;
    return text.length >= 500 && headings >= 2
      ? outcome('MET', `README with ${headings} sections.`, [fileRef(i, readme)])
      : outcome(
          'PARTIAL',
          'README is present but thin.',
          [fileRef(i, readme)],
          ['README lacks substance'],
          ['Expand the README: purpose, installation, usage and contribution sections.'],
        );
  },

  'I9c.code_of_conduct': (i) => {
    if (!i.repo) return noRepo('the code of conduct');
    const coc = files(i, 'code_of_conduct')[0];
    if (!coc)
      return outcome(
        'NOT_MET',
        'No code of conduct found.',
        [],
        ['No CODE_OF_CONDUCT'],
        ['Adopt a code of conduct (e.g. Contributor Covenant) with a reporting contact.'],
      );
    const text = coc.content ?? '';
    const contact = /@[\w-]+\.\w/.test(text) || /https?:\/\/\S/.test(text);
    return contact
      ? outcome('MET', 'Code of conduct with a reporting contact.', [fileRef(i, coc)])
      : outcome(
          'PARTIAL',
          'Code of conduct has no reporting contact.',
          [fileRef(i, coc)],
          ['No reporting contact'],
          ['Add a working reporting email or form to the code of conduct.'],
        );
  },
};
