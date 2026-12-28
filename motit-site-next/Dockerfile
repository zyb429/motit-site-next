
# syntax=docker/dockerfile:1

# ============================================
# BASE
# ============================================
FROM node:22-alpine AS base

RUN apk add --no-cache \
    libc6-compat \
    openssl

WORKDIR /app

# Только фиктивные значения для Prisma generate на этапе сборки.
# Реальные секреты передаются контейнерам при запуске.
ENV DATABASE_URL="mysql://build:build@127.0.0.1:3306/build" \
    SHADOW_DATABASE_URL="mysql://build:build@127.0.0.1:3306/build"


# ============================================
# APP DEPS — зависимости Next.js
# ============================================
FROM base AS app-deps

COPY motit-site-next/package.json motit-site-next/package-lock.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci --legacy-peer-deps


# ============================================
# APP BUILDER — Prisma + Next.js
# ============================================
FROM app-deps AS builder

COPY motit-site-next/ ./

RUN npx prisma generate

ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_WS_URL
ARG NEXT_PUBLIC_S3_URL

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_WS_URL=${NEXT_PUBLIC_WS_URL} \
    NEXT_PUBLIC_S3_URL=${NEXT_PUBLIC_S3_URL} \
    REDIS_URL=redis://127.0.0.1:6379

RUN npm run build


# ============================================
# MIGRATE DEPS — только Prisma CLI
# ============================================
FROM base AS migrate-deps

COPY docker/migrate/package.json docker/migrate/package-lock.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --legacy-peer-deps


# ============================================
# MIGRATE — отдельный образ миграций
# ============================================
FROM migrate-deps AS migrate

COPY motit-site-next/prisma/ ./prisma/

ENV NODE_ENV=production

CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]


# ============================================
# WS BUILD DEPS — Prisma CLI нужен только здесь
# ============================================
FROM base AS ws-build-deps

COPY docker/ws/package.json docker/ws/package-lock.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci --legacy-peer-deps


# ============================================
# WS BUILDER — генерация Prisma Client
# ============================================
FROM ws-build-deps AS ws-builder

COPY motit-site-next/tsconfig.json ./tsconfig.json
COPY motit-site-next/prisma/schema.prisma ./prisma/schema.prisma

RUN npx prisma generate


# ============================================
# WS RUNTIME DEPS — только рабочие зависимости
# ============================================
FROM base AS ws-runtime-deps

COPY docker/ws/package.json docker/ws/package-lock.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --legacy-peer-deps


# ============================================
# WS PROD — Socket.IO runtime
# ============================================
FROM ws-runtime-deps AS ws-prod

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 wsuser

COPY --from=ws-builder --chown=wsuser:nodejs \
    /app/generated/prisma ./generated/prisma

COPY --chown=wsuser:nodejs \
    motit-site-next/tsconfig.json ./tsconfig.json

COPY --chown=wsuser:nodejs \
    motit-site-next/server.ts ./server.ts

COPY --chown=wsuser:nodejs \
    motit-site-next/src/lib/prisma.ts ./src/lib/prisma.ts

COPY --chown=wsuser:nodejs \
    motit-site-next/src/lib/socket-token.ts ./src/lib/socket-token.ts

USER wsuser

EXPOSE 3001

CMD ["./node_modules/.bin/tsx", "server.ts"]


# ============================================
# PROD — Next.js standalone runtime
# ============================================
FROM node:22-alpine AS prod

RUN apk add --no-cache \
    libc6-compat \
    openssl \
    mariadb-client

WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs \
    && mkdir -p /app/private-backups/database \
    && chown -R nextjs:nodejs /app/private-backups

COPY --from=builder --chown=nextjs:nodejs \
    /app/.next/standalone ./

COPY --from=builder --chown=nextjs:nodejs \
    /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]


# ============================================
# DEV — local Docker development
# ============================================
FROM app-deps AS dev

RUN apk add --no-cache mariadb-client

COPY motit-site-next/ ./

RUN npx prisma generate

ENV NODE_ENV=development

EXPOSE 3000 3001

CMD ["npm", "run", "dev:turbopack"]
