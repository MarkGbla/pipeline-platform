# Built from the repo root: docker build -f apps/worker/Dockerfile .
# shortcut: ships the full workspace install (incl. dev deps such as the prisma CLI, which the Compose
# `migrate` service reuses). Slim it with `pnpm deploy --prod` when the worker image size matters (P0.8).
FROM node:26-alpine
RUN npm i -g pnpm@12.26.0
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile && chown -R node:node /repo
ENV NODE_ENV=production
USER node
# Healthy while the heartbeat file is under 30s old (see src/index.ts).
HEALTHCHECK --interval=15s --timeout=3s --start-period=30s --retries=3 \
  CMD ["node", "-e", "process.exit(Date.now() - require('fs').statSync('/tmp/worker-heartbeat').mtimeMs < 30000 ? 0 : 1)"]
CMD ["pnpm", "--filter", "@pipeline/worker", "start"]
