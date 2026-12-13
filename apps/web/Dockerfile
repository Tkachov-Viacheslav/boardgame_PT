# syntax=docker/dockerfile:1

FROM node:24-alpine AS builder

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --filter @boardgame/web... --frozen-lockfile

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

ARG NEXT_PUBLIC_SERVER_URL=http://localhost:8080
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL}

RUN pnpm --filter @boardgame/shared build \
  && pnpm --filter @boardgame/web build \
  && pnpm --filter @boardgame/web --prod deploy /prod/web \
  && rm -rf /prod/web/.next /prod/web/public \
  && cp -r /app/apps/web/.next /prod/web/.next \
  && cp -r /app/apps/web/public /prod/web/public \
  && test -f /prod/web/.next/BUILD_ID

FROM node:24-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=builder --chown=node:node /prod/web ./

USER node
EXPOSE 3000

CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000", "-H", "0.0.0.0"]
