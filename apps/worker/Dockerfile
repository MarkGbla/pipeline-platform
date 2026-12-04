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
CMD ["pnpm", "--filter", "@pipeline/worker", "start"]
