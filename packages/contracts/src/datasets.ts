import { z } from 'zod';

/**
 * P4.4 open data: row shapes of the public datasets. The JSON Schemas served at /api/v1/public/datasets/schemas/:kind
 * are generated from these, so the published schema and the code can't drift.
 */
export const PublicProjectRow = z.object({
  slug: z.string(),
  name: z.string(),
  summary: z.string().nullable(),
  category: z.string().nullable(),
  maturity: z.string().nullable(),
  license: z.string().nullable(),
  website: z.string().nullable(),
  source: z.string().nullable(),
  sdgs: z.array(z.number().int()),
  owner_org: z.string().nullable(),
  approved_at: z.string().nullable(),
  readiness: z.number().int().nullable().describe('Internal readiness percentage, not DPG recognition'),
  met_indicators: z.number().int().nullable(),
  assessed_at: z.string().nullable(),
  standard_version: z.string().nullable(),
});
export const PublicAssessmentRow = z.object({
  project_slug: z.string(),
  standard_version: z.string(),
  assessed_at: z.string().nullable(),
  indicator: z.string(),
  status: z.string().describe('Internal assessment status of the indicator, not DPG recognition'),
});
export const PublicTaskRow = z.object({
  project_slug: z.string(),
  title: z.string(),
  priority: z.string(),
  skills: z.array(z.string()),
  labels: z.array(z.string()),
  indicators: z.array(z.string()),
  complexity: z.number().int().nullable(),
  created_at: z.string(),
});
export const DATASETS = {
  projects: PublicProjectRow,
  assessments: PublicAssessmentRow,
  tasks: PublicTaskRow,
} as const;
export type DatasetKind = keyof typeof DATASETS;
export const DatasetParams = z.object({ kind: z.enum(['projects', 'assessments', 'tasks']) });
export const DatasetQuery = z.object({ format: z.enum(['json', 'csv']).default('json') });

export const datasetSchema = (kind: DatasetKind) => ({
  $id: `pipeline:dataset:${kind}`,
  title: `Pipeline public ${kind}`,
  ...z.toJSONSchema(z.array(DATASETS[kind])),
});
