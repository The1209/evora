# syntax=docker/dockerfile:1
FROM node:24-alpine AS build
RUN npm install --global pnpm@10.33.0
WORKDIR /app
ENV HUSKY=0 CI=true
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile --filter @health/api... --filter health-platform \
  && pnpm --filter @health/api build \
  && pnpm --filter @health/api deploy --prod --legacy /out

# Tâche ponctuelle : applique les migrations, puis s'arrête.
FROM build AS migrate
WORKDIR /app/apps/api
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 API_PORT=4000
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-*
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s \
  CMD wget -qO /dev/null http://127.0.0.1:4000/health || exit 1
CMD ["node", "dist/main.js"]
