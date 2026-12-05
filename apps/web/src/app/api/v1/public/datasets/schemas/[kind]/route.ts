import { DatasetParams, datasetSchema } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** JSON Schema of a dataset, generated from the Zod row schema. */
export const GET = apiHandler({ params: DatasetParams }, async ({ params }) => ({
  body: datasetSchema(params.kind),
  headers: { 'cache-control': 'public, s-maxage=86400' },
}));
