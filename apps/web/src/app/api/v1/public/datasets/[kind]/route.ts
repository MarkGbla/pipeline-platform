import { DatasetParams, DatasetQuery } from '@pipeline/contracts';
import { toCsv } from '@pipeline/domain';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** P4.4 open data: public projects, assessments (indicator level) and open tasks, as JSON or CSV. CC BY 4.0. */
export const GET = apiHandler(
  { params: DatasetParams, query: DatasetQuery },
  async ({ params, query, services, meta }) => {
    await services.rateLimits.check('publicSearch', meta.ipHash);
    const rows = await services.exports.dataset(params.kind);
    const csv = query.format === 'csv';
    return {
      raw: csv ? toCsv(rows) : JSON.stringify(rows),
      headers: {
        'content-type': csv ? 'text/csv; charset=utf-8' : 'application/json',
        'content-disposition': `inline; filename="pipeline-${params.kind}.${query.format}"`,
        'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        link: `</api/v1/public/datasets/schemas/${params.kind}>; rel="describedby"`,
      },
    };
  },
);
