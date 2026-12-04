import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  // Workspace packages ship TypeScript source.
  transpilePackages: ['@pipeline/contracts', '@pipeline/domain', '@pipeline/db', '@pipeline/integrations'],
  outputFileTracingRoot: new URL('../..', import.meta.url).pathname,
  poweredByHeader: false,
};
export default config;
