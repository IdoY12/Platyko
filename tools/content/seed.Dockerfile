# syntax=docker/dockerfile:1
# One-off job that loads the question bank into a database (SPEC 7.3, 7.5). Build context is
# the repo root (root .dockerignore applies):
#   docker build --platform linux/arm64 -f tools/content/seed.Dockerfile -t platyko-seed .
# Holds only what the seed needs: the Prisma client, the code sandbox, content/, tools/content, the seed script and the
# backend config it reads DATABASE_URL through. The backend and io runtime images never carry content.
# Production runs it as the compose `seed` service (profile "tools"); see DEPLOY.md.

FROM node:22.23.3-bookworm-slim
WORKDIR /repo
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system platyko && useradd --system --gid platyko --home /repo --shell /usr/sbin/nologin platyko

# Manifests first so the dependency layer is cached until a lockfile changes. tools/content brings
# tsx (the content pipeline is TypeScript source); packages/db brings Prisma.
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY io/package.json io/
COPY mobile/package.json mobile/
COPY tools/content/package.json tools/content/
COPY packages/ packages/
# The seed derives Reverse rounds in the code sandbox (SPEC 7.3): isolated-vm is rebuilt from its
# bundled prebuilt binary, and Node 22 needs --no-node-snapshot to load it.
RUN npm ci --workspace packages/db --workspace tools/content --ignore-scripts \
  && npm rebuild isolated-vm \
  && npx prisma generate --schema packages/db/prisma \
  && npm --prefix packages/content-model run build \
  && npm --prefix packages/code-sandbox run build \
  && npm --prefix packages/xp-constants run build \
  && npm --prefix packages/db run build \
  && npm cache clean --force

COPY tools/content/ tools/content/
COPY content/ content/
COPY backend/prisma/seed/ backend/prisma/seed/
COPY backend/config/ backend/config/

USER platyko
WORKDIR /repo/backend
ENV NODE_ENV=production NODE_CONFIG_ENV=production NODE_OPTIONS=--no-node-snapshot
CMD ["/repo/node_modules/.bin/tsx", "prisma/seed/runMain.ts"]
