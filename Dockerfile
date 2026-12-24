FROM node:24-slim AS workspace
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM workspace AS api
RUN pnpm install --frozen-lockfile --filter api
COPY apps/api apps/api
WORKDIR /repo/apps/api
RUN pnpm build
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]

FROM workspace AS web
RUN pnpm install --frozen-lockfile --filter web
COPY apps/web apps/web
WORKDIR /repo/apps/web
# Next.js fixes the rewrite target at build time.
ARG API_URL
ENV API_URL=$API_URL NEXT_TELEMETRY_DISABLED=1
RUN pnpm build && chown -R node:node .next
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "--port", "3000"]
