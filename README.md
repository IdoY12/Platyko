# Platyko

A React Native app for learning JavaScript by active practice: lessons on one skill map, spaced
review, and timed multiplayer games. What the app does, feature by feature: [SPEC.md](SPEC.md).

This is an npm-workspaces monorepo: the Expo app, an Express API, a Socket.IO game server, shared
TypeScript packages, and the question bank with its verification tooling.

## Prerequisites

- Node.js 22 and npm 10 or later
- Docker (PostgreSQL 16 and LocalStack for S3)
- Xcode (iOS) or Android Studio (Android) to run the app

## Setup

```bash
npm install                              # also applies patches and builds packages/* (postinstall)
cp .env.example .env                     # used by docker compose only
docker compose up -d postgres localstack # PostgreSQL on :5432, LocalStack S3 on :4566
npm run db:generate                      # Prisma client
npm --prefix backend run prisma:migrate:deploy   # apply the init migration
npm --prefix backend run prisma:seed     # load the question bank from content/
```

The seed loads items as `LIVE` only when the bank has passed verification (see SPEC.md §8.7–8.8);
otherwise it loads them as `DRAFT`. Development configs serve drafts, production does not.

## Run

```bash
npm run backend:dev    # API on http://localhost:4000
npm run io:dev         # game server on http://localhost:4001 (namespace /play)
npm run mobile:start   # Metro on :8081
npm run ios            # or: npm run android, npm run ios:device
```

Both servers answer `GET /health`. In development the app finds the servers through the Metro host
(`mobile/src/config/network.ts`). The development configs (`backend/config/default.json`,
`io/config/default.json`) need no `.env`.

To run PostgreSQL, LocalStack, the backend and io all in Docker: `docker compose up --build`
(secrets come from `.env`; apply migrations and the seed as above).

Feature flags and credentials (GitHub sign-in, "explain my mistake", Apple token revocation,
Resend) are listed with their variables in `backend/.env.example`.

## Repository layout

```
mobile/            Expo app (src: components, redux, services, hooks, utils, i18n, theme)
backend/           Express API (src: routers, controllers, services, validators; prisma/seed)
io/                Socket.IO game server (src/socket/play)
packages/
  api-contract/    request and socket payload types shared by app and servers
  auth-jwt/        JWT sign and verify
  code-sandbox/    isolated-vm runner for CODE_WRITE answers
  content-model/   item, unit and trace types; the shared answer checker
  db/              Prisma schema (multi-file), migration, client, league helpers
  learning-logic/  attempts, XP, mastery, SM-2, skill map, lessons, challenges, achievements
  locales/         en.json and he.json, used by the app and the servers
  match-engine/    game rules, scoring, Glicko-2, tiers, rooms
  push-notifications/ Expo push sending, quiet hours, receipts (backend and io)
  server-kit/      CORS, logging, production boot checks
  streak-logic/    streak and freezes
  user-credentials/ username, email and password rules
  xp-constants/    XP values, level curve, league bands
content/           question bank (units, concept catalog, traces, run logs); see content/README.md
tools/content/     bank verification CLI (npm run content:verify)
tools/mascot-art/  script that cuts the mascot layers
infra/             Caddyfile, LocalStack init, backup script
docker-compose.yml       local: postgres, localstack, backend, io
docker-compose.prod.yml  production: caddy, backend, io, postgres, migrate
```

## Verification

Run after every change (CI runs the same):

```bash
npm run typecheck:all
npm run lint
npm run test:all
npx knip
npm run check:language   # no Hebrew outside packages/locales/he.json
npm run content:verify   # question bank pre-check and Gate A
```

Integration tests need a migrated database: `npm --prefix backend run test:integration`.
After editing `packages/*`, run `npm run build:packages` before typechecking the consumers.
After cloning, enable the git hooks once: `git config core.hooksPath .githooks`.

## Deploying

Production runbook: [DEPLOY.md](DEPLOY.md). Contribution rules: [CLAUDE.md](CLAUDE.md).
