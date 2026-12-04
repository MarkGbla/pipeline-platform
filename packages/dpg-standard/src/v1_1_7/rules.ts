import type { Rule } from '../types';

// Pipeline's own rule metadata (software license). Question ids refer to questions.ts.
const PII_YES = {
  question: 'i9a.pii_handling',
  in: ['collected', 'collected_stored', 'collected_stored_distributed'],
};
const CONTENT_YES = {
  question: 'i9b.content_handling',
  in: ['collected', 'collected_stored', 'collected_stored_distributed'],
};

export const rules: Rule[] = [
  // 1 · SDG relevance
  {
    id: 'I1.sdg_selected',
    indicator: '1',
    type: 'deterministic',
    mandatory: true,
    evidence: ['At least one SDG selected on the project profile'],
    guidance: 'Pick the SDGs your project most directly advances; fewer, well-argued goals beat a long list.',
  },
  {
    id: 'I1.sdg_relevance_explained',
    indicator: '1',
    type: 'ai_interpretation',
    mandatory: true,
    evidence: ["A short explanation per selected SDG that links the project to that goal's targets"],
    guidance:
      'Name the specific SDG target and how the project contributes to it, with evidence of use where possible.',
  },

  // 2 · Open licensing
  {
    id: 'I2.license_file_present',
    indicator: '2',
    type: 'deterministic',
    mandatory: true,
    evidence: ['A LICENSE file in the repository root'],
    guidance: 'Add a LICENSE (or LICENSE.md / COPYING) file at the repository root.',
  },
  {
    id: 'I2.license_approved',
    indicator: '2',
    type: 'deterministic',
    mandatory: true,
    evidence: ['Detected SPDX identifier is on the DPGA approved open license list'],
    guidance:
      'Software must use an OSI-approved license; content a Creative Commons license; data an Open Data Commons-approved license.',
  },
  {
    id: 'I2.dependency_licenses_compatible',
    indicator: '2',
    type: 'ai_interpretation',
    mandatory: false,
    evidence: ['Dependency license scan with no copyleft or proprietary conflicts'],
    guidance: 'Review dependency licenses for conflicts with your own license.',
  },

  // 3 · Clear ownership
  {
    id: 'I3.owner_declared',
    indicator: '3',
    type: 'human_attestation',
    mandatory: true,
    evidence: ['Owner name, organisation type and country'],
    guidance: 'State who owns the project; if there is no organisation, list the people who own it.',
  },
  {
    id: 'I3.ownership_evidence',
    indicator: '3',
    type: 'ai_interpretation',
    mandatory: true,
    evidence: [
      'Public link to copyright notice, trademark, terms of service or other ownership documentation',
    ],
    guidance: 'A copyright line in the LICENSE plus a public page naming the owner is usually enough.',
  },
  {
    id: 'I3.redistribution_rights',
    indicator: '3',
    type: 'human_attestation',
    mandatory: true,
    applicableWhen: { answer: { question: 'i3.owns_all', in: ['no'] } },
    evidence: ['CLA, licensing agreements or proof of public domain for third-party code, content or data'],
    guidance: 'If you do not own everything, show you have the right to redistribute it.',
  },

  // 4 · Platform independence
  {
    id: 'I4.core_dependencies_listed',
    indicator: '4',
    type: 'deterministic',
    mandatory: true,
    evidence: [
      'Dependency manifests (package.json, requirements.txt, go.mod…) or a documented list of core technologies',
    ],
    guidance: 'List the languages, frameworks, databases and services required to run the project.',
  },
  {
    id: 'I4.open_alternatives',
    indicator: '4',
    type: 'ai_interpretation',
    mandatory: true,
    applicableWhen: { answer: { question: 'i4.closed_components', in: ['yes'] } },
    evidence: ['For each closed component, a working open alternative and how to switch to it'],
    guidance:
      'Show that each proprietary dependency can be swapped for an open one with configuration changes, not a rewrite.',
  },

  // 5 · Documentation
  {
    id: 'I5.readme_present',
    indicator: '5',
    type: 'deterministic',
    mandatory: true,
    evidence: ['A README in the repository root'],
    guidance: 'Add a README that says what the project is and who it is for.',
  },
  {
    id: 'I5.setup_instructions',
    indicator: '5',
    type: 'ai_interpretation',
    mandatory: true,
    evidence: ['Installation and run instructions a newcomer can follow'],
    guidance:
      'A technical person unfamiliar with the project should be able to launch and run it from the docs alone.',
  },
  {
    id: 'I5.architecture_docs',
    indicator: '5',
    type: 'ai_interpretation',
    mandatory: false,
    evidence: ['Architecture, API or user documentation'],
    guidance: 'Developer docs, technical architecture and user guides strengthen the application.',
  },
  {
    id: 'I5.ai_system_card',
    indicator: '5',
    type: 'ai_interpretation',
    mandatory: true,
    applicableWhen: { categories: ['open_ai_model'] },
    evidence: ['Model card or datasheet covering the DPGA AI documentation checklist'],
    guidance: 'AI systems must document the model, training data and intended use per the DPGA checklist.',
  },

  // 6 · Data extraction
  {
    id: 'I6.export_mechanism',
    indicator: '6',
    type: 'ai_interpretation',
    mandatory: true,
    applicableWhen: { answer: { question: 'i6.non_pii_data', in: ['yes'] } },
    evidence: ['Documented export/import in a non-proprietary format (CSV, JSON, XML) or via an API'],
    guidance: 'Describe how non-PII data can be exported or imported in open formats.',
  },

  // 7 · Privacy and applicable laws
  {
    id: 'I7.laws_listed',
    indicator: '7',
    type: 'human_attestation',
    mandatory: true,
    evidence: ['List of relevant privacy and other laws the project complies with'],
    guidance:
      'For example GDPR, national data-protection acts or accessibility laws that apply to your users.',
  },
  {
    id: 'I7.privacy_policy',
    indicator: '7',
    type: 'ai_interpretation',
    mandatory: true,
    evidence: ['Public privacy policy, terms of service or other legal documentation'],
    guidance: 'Link to a privacy policy or terms that show adherence to the laws listed.',
  },

  // 8 · Standards and best practices
  {
    id: 'I8.open_standards',
    indicator: '8',
    type: 'ai_interpretation',
    mandatory: true,
    evidence: ['Open standards the project adheres to, with proof (validator, test suite)'],
    guidance: 'List open standards (e.g. OpenAPI, OAuth 2.0, WCAG) and how adherence is demonstrated.',
  },
  {
    id: 'I8.best_practices',
    indicator: '8',
    type: 'ai_interpretation',
    mandatory: true,
    evidence: ['Best practices and principles followed, with proof (CI, tests, security policy)'],
    guidance:
      'For example the Principles for Digital Development, OpenSSF Scorecard, or a published security policy.',
  },

  // 9 · Do no harm (the parent is satisfied by its sub-indicators plus the authority attestation)
  {
    id: 'I9.authorized_attestation',
    indicator: '9',
    type: 'human_attestation',
    mandatory: true,
    evidence: ['Title, name and contact of a person authorised to speak for the project'],
    guidance:
      'Evidence for indicators 7–9 must come from someone authorised to speak on behalf of the project.',
  },
  {
    id: 'I9a.pii_handling_declared',
    indicator: '9a',
    type: 'human_attestation',
    mandatory: true,
    evidence: ['Whether PII can be collected, stored or distributed, and which types'],
    guidance: 'Declare how the project handles personally identifiable information.',
  },
  {
    id: 'I9a.pii_protection',
    indicator: '9a',
    type: 'ai_interpretation',
    mandatory: true,
    applicableWhen: { answer: PII_YES },
    evidence: ['Description of how privacy, security and integrity of PII are ensured'],
    guidance: 'Cover access control, encryption, retention, and steps to prevent adverse impacts.',
  },
  {
    id: 'I9b.content_handling_declared',
    indicator: '9b',
    type: 'human_attestation',
    mandatory: true,
    evidence: ['Whether content can be collected, stored or distributed, and which types'],
    guidance: 'Declare whether users can submit or share content.',
  },
  {
    id: 'I9b.moderation_policy',
    indicator: '9b',
    type: 'ai_interpretation',
    mandatory: true,
    applicableWhen: { answer: CONTENT_YES },
    evidence: [
      'Policy identifying inappropriate and illegal content, and processes to detect, moderate, report and remove it, with response time',
    ],
    guidance: 'Include CSAM handling and the average response time for assessment or action.',
  },
  {
    id: 'I9c.interaction_declared',
    indicator: '9c',
    type: 'human_attestation',
    mandatory: true,
    evidence: ['Whether the project facilitates interactions between users or contributors'],
    guidance: 'Declare whether people can interact through the project or its community.',
  },
  {
    id: 'I9c.code_of_conduct',
    indicator: '9c',
    type: 'deterministic',
    mandatory: true,
    applicableWhen: { answer: { question: 'i9c.interactions', in: ['yes'] } },
    evidence: ['CODE_OF_CONDUCT file with a reporting contact'],
    guidance: 'Adopt a code of conduct (e.g. Contributor Covenant) with a working reporting channel.',
  },
  {
    id: 'I9c.underage_safety',
    indicator: '9c',
    type: 'human_verification',
    mandatory: true,
    applicableWhen: { answer: { question: 'i9c.interactions', in: ['yes'] } },
    evidence: ['Process addressing the safety and security of underage users'],
    guidance: 'Describe age limits, reporting paths and safeguards for minors.',
  },
];
