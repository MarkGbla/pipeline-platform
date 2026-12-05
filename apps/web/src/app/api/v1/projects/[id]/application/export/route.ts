import { ApplicationExportQuery, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Owner only. A file to copy into the official portal; nothing is sent anywhere. */
export const GET = apiHandler(
  { params: IdParams, query: ApplicationExportQuery },
  async ({ actor, params, query, services, meta }) => {
    const f = await services.externalApplication.export(actor, params.id, query.format, meta);
    return {
      raw: f.content,
      headers: {
        'content-type': f.contentType,
        'content-disposition': `attachment; filename="${f.filename}"`,
        'cache-control': 'no-store',
      },
    };
  },
);
