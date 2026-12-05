import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import tseslint from 'typescript-eslint';

// Layer boundaries (IMPLEMENTATION_PLAN.md §3.3 rule 2). `pnpm check:prisma-imports` backs up rule 1 in CI.
const prismaOnlyInDb = {
  group: ['@prisma/*', '**/generated/prisma', '**/generated/prisma/*'],
  message: 'Only packages/db may import the Prisma client.',
};

export default tseslint.config(
  { ignores: ['**/node_modules', '**/.next', '**/dist', '**/generated', 'docs/**', '**/next-env.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-restricted-imports': ['error', { patterns: [prismaOnlyInDb] }],
    },
  },
  { files: ['packages/db/**'], rules: { 'no-restricted-imports': 'off' } },
  {
    files: ['packages/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            prismaOnlyInDb,
            {
              group: ['next', 'next/*', 'next-auth', 'next-auth/*', 'bullmq', '@mastra/*'],
              message: 'Services stay framework-free.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'process', message: 'Services get config injected; no process.env.' },
      ],
    },
  },
  // Service integration tests start containers and run migrations, which needs the environment.
  { files: ['packages/domain/test/**'], rules: { 'no-restricted-globals': 'off' } },
  {
    // Entry points and agents call services, never repositories. Only the composition roots touch @pipeline/db.
    files: ['apps/**', 'packages/agents/**'],
    // Tests may build fixtures with repositories directly.
    ignores: ['**/container.ts', '**/test/**', '**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            prismaOnlyInDb,
            {
              group: ['@pipeline/db', '@pipeline/db/*'],
              message: 'Import services, not repositories. Only container.ts may use @pipeline/db.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/**'],
    plugins: { '@next/next': nextPlugin },
    rules: { ...nextPlugin.configs.recommended.rules, ...nextPlugin.configs['core-web-vitals'].rules },
    settings: { next: { rootDir: 'apps/web' } },
  },
);
