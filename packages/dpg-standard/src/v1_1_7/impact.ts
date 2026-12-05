import type { ImpactEntry } from '../types';

const MANIFESTS = [
  '**/package.json',
  '**/requirements*.txt',
  '**/pyproject.toml',
  '**/setup.py',
  '**/setup.cfg',
  '**/Pipfile',
  '**/go.mod',
  '**/Cargo.toml',
  '**/pom.xml',
  '**/build.gradle*',
  '**/composer.json',
  '**/Gemfile',
  '**/mix.exs',
  '**/pubspec.yaml',
  '**/*.csproj',
  '**/Package.swift',
];
const DEPENDENCY_RULES = [
  'I2.dependency_licenses_compatible',
  'I4.core_dependencies_listed',
  'I4.open_alternatives',
  'I8.open_standards',
];

/** Which rules a changed repository path can affect. Paths that match nothing trigger no reassessment. */
export const impact: ImpactEntry[] = [
  {
    paths: ['LICENSE*', 'LICENCE*', 'COPYING*', 'NOTICE*', '.github/LICENSE*', 'docs/LICENSE*'],
    rules: ['I2.license_file_present', 'I2.license_approved', 'I2.dependency_licenses_compatible'],
  },
  { paths: MANIFESTS, rules: DEPENDENCY_RULES },
  {
    paths: ['README*', '.github/README*', 'docs/README*'],
    rules: [
      'I1.sdg_relevance_explained',
      'I5.readme_present',
      'I5.setup_instructions',
      'I5.architecture_docs',
      'I8.best_practices',
    ],
  },
  {
    paths: ['docs/**', 'doc/**'],
    rules: [
      'I5.setup_instructions',
      'I5.architecture_docs',
      'I5.ai_system_card',
      'I6.export_mechanism',
      'I7.privacy_policy',
      'I8.open_standards',
      'I9a.pii_protection',
      'I9b.moderation_policy',
    ],
  },
  {
    paths: ['**/*privacy*', '**/*gdpr*', '**/*data-protection*', '**/*data_protection*'],
    rules: ['I7.privacy_policy', 'I9a.pii_protection'],
  },
  { paths: ['**/CODE_OF_CONDUCT*', '**/CODE-OF-CONDUCT*'], rules: ['I9c.code_of_conduct'] },
  { paths: ['**/SECURITY*'], rules: ['I8.best_practices', 'I9a.pii_protection'] },
  { paths: ['**/CONTRIBUTING*', '**/GOVERNANCE*'], rules: ['I3.ownership_evidence', 'I8.best_practices'] },
  {
    paths: ['**/*moderation*', '**/*content-policy*', '**/*content_policy*'],
    rules: ['I9b.moderation_policy'],
  },
  {
    paths: [
      '**/Dockerfile*',
      '**/Containerfile*',
      '**/*compose*.yml',
      '**/*compose*.yaml',
      '**/helm/**',
      '**/k8s/**',
      '**/kubernetes/**',
    ],
    rules: ['I5.setup_instructions', 'I8.open_standards'],
  },
  {
    paths: [
      '.github/workflows/**',
      '.gitlab-ci.yml',
      '.circleci/**',
      'Jenkinsfile',
      '**/test/**',
      '**/tests/**',
    ],
    rules: ['I8.best_practices'],
  },
  {
    paths: ['**/*model-card*', '**/*model_card*', '**/*system-card*', '**/*system_card*'],
    rules: ['I5.ai_system_card'],
  },
];
