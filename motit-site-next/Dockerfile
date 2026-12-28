# syntax=docker/dockerfile:1

# ============================================
# BASE — Node.js и зависимости
# ============================================
FROM node:22-alpine AS base

RUN apk add --no-cache \
    libc6-compat \
    openssl

WORKDIR /app

ENV DATABASE_URL="mysql://build:build@127.0.0.1:3306/build" \
    SHADOW_DATABASE_URL="mysql://build:build@127.0.0.1:3306/build"

COPY package.json package-lock.json ./

RUN --mount=type=cache,target=/root/.npm \
    npm ci --legacy-peer-deps


# ============================================
# BUILDER — Prisma + Next.js
# ============================================
FROM base AS builder

COPY . .

RUN npx prisma generate

ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_WS_URL
ARG NEXT_PUBLIC_S3_URL

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_WS_URL=${NEXT_PUBLIC_WS_URL}
ENV NEXT_PUBLIC_S3_URL=${NEXT_PUBLIC_S3_URL}

# Временный адрес Redis исключительно для Next.js build.
# Не используется production runtime.
ENV REDIS_URL=redis://127.0.0.1:6379

RUN npm run build


# ============================================
# MIGRATE — отдельный контейнер миграций
# ============================================
FROM base AS migrate

COPY . .

RUN npx prisma generate

ENV NODE_ENV=production

CMD ["npx", "prisma", "migrate", "deploy"]


# ============================================
# WS-PROD — production Socket.IO
# ============================================
FROM base AS ws-prod

COPY . .

RUN npx prisma generate

ENV NODE_ENV=production

EXPOSE 3001

CMD ["npm", "run", "ws"]


# ============================================
# PROD — Next.js standalone runtime
# ============================================
FROM node:22-alpine AS prod

RUN apk add --no-cache \
    libc6-compat \
    openssl \
    mariadb-client

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs \
    && mkdir -p /app/private-backups/database \
    && chown -R nextjs:nodejs /app/private-backups

COPY --from=builder --chown=nextjs:nodejs \
    /app/public ./public

COPY --from=builder --chown=nextjs:nodejs \
    /app/.next/standalone ./

COPY --from=builder --chown=nextjs:nodejs \
    /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]


# ============================================
# DEV — локальная Docker-разработка
# ============================================
FROM base AS dev

RUN apk add --no-cache mariadb-client

COPY . .

RUN npx prisma generate

ENV NODE_ENV=development

EXPOSE 3000 3001

CMD ["npm", "run", "dev:turbopack"]