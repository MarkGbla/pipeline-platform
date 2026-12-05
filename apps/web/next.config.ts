import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const config: NextConfig = {
  output: 'standalone',
  // Workspace packages ship TypeScript source.
  transpilePackages: ['@pipeline/contracts', '@pipeline/domain', '@pipeline/db', '@pipeline/integrations'],
  outputFileTracingRoot: new URL('../..', import.meta.url).pathname,
  poweredByHeader: false,
  // `pnpm dev` with the admin subdomain on admin.localhost (browsers resolve *.localhost to this machine).
  allowedDevOrigins: ['admin.localhost'],
};
export default createNextIntlPlugin('./src/i18n/request.ts')(config);
