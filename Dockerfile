# syntax=docker/dockerfile:1

FROM node:24-alpine AS builder

WORKDIR /app

RUN corepack enable

# Спочатку копіюємо маніфести для кешування шару залежностей
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/server/package.json ./apps/server/

RUN pnpm install --filter @boardgame/server... --frozen-lockfile

# Копіюємо вихідний код лише потрібних пакетів
COPY packages/shared ./packages/shared
COPY apps/server ./apps/server

# Збираємо спільний пакет та сервер, після чого формуємо мінімальний prod-дистрибутив
RUN pnpm --filter @boardgame/shared build \
  && pnpm --filter @boardgame/server build \
  && pnpm --filter @boardgame/server --prod --legacy deploy /prod/server \
  && rm -rf /prod/server/dist /prod/server/src /prod/server/tsconfig.json /prod/server/node_modules/@boardgame/shared/src \
  && cp -r /app/apps/server/dist /prod/server/dist \
  && cp -r /app/apps/server/data /prod/server/data \
  && test -f /prod/server/dist/index.js \
  && test -f /prod/server/data/smishno-hrishno/black.txt \
  && test -f /prod/server/data/smishno-hrishno/white.txt \
  && test -f /prod/server/node_modules/@boardgame/shared/dist/index.js

FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0

COPY --from=builder --chown=node:node /prod/server ./

USER node

EXPOSE 8080

CMD ["node", "dist/index.js"]
