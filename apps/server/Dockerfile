# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS tooling

RUN npm install --global pnpm@12.8.1

WORKDIR /app
RUN chown node:node /app

COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY --chown=node:node apps/server/package.json ./apps/server/package.json
COPY --chown=node:node apps/web/package.json ./apps/web/package.json

USER node

FROM tooling AS deps
RUN HUSKY=0 pnpm install --frozen-lockfile

FROM deps AS build
COPY --chown=node:node apps/server ./apps/server
COPY --chown=node:node apps/web ./apps/web
RUN pnpm --filter @nexa/server build && pnpm --filter @nexa/web build

FROM tooling AS prod-deps
RUN HUSKY=0 pnpm install --frozen-lockfile --prod --filter @nexa/server... --ignore-scripts

FROM node:24-bookworm-slim AS runtime

ARG NEXA_VERSION=development
ARG NEXA_REVISION=unknown
LABEL org.opencontainers.image.title="Nexa" \
      org.opencontainers.image.description="Plataforma self-hosted de gestión de accesos, personal y solicitudes" \
      org.opencontainers.image.version=$NEXA_VERSION \
      org.opencontainers.image.revision=$NEXA_REVISION \
      org.opencontainers.image.source="https://github.com/MarcosAvg/nexa-core" \
      org.opencontainers.image.licenses="MIT"

WORKDIR /app
RUN chown node:node /app \
  && mkdir -p /app/data/files \
  && chown -R node:node /app/data

COPY --chown=node:node package.json ./package.json
COPY --chown=node:node apps/server/package.json ./apps/server/package.json

USER node
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/apps/server/node_modules ./apps/server/node_modules
COPY --from=build --chown=node:node /app/apps/server/dist ./apps/server/dist
COPY --from=build --chown=node:node /app/apps/server/db ./apps/server/db
COPY --from=build --chown=node:node /app/apps/server/assets ./apps/server/assets
COPY --from=build --chown=node:node /app/apps/web/dist ./web

FROM runtime AS app
WORKDIR /app/apps/server
ENV NODE_ENV=production
ENV STATIC_DIR=/app/web
EXPOSE 3100
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3100/api/health/ready').then((response) => process.exit(response.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "dist/server.js"]
