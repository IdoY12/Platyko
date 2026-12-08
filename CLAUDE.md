# AI Rules — Iron Rules (Non-Negotiable)

> These rules apply to every change, suggestion, and output. No exceptions.

---

## 1. Dead Code — #1 Priority

- Any code, file, or folder that is no longer used **must be deleted immediately**.
- After every change, scan the entire project for dead code, unused files, and unused folders.
- Dead code confuses engineers during code review. Zero tolerance.

---

## 2. Architecture — Never Break It

- Preserve the existing folder structure and naming conventions at all times.
- Example: `/mobile/services` must contain **only** API request files and folders — nothing else.
- Do not rename, restructure, or reorganize unless explicitly instructed.
- File and folder names must clearly reflect their contents.

---

## 3. File Size — Max 80 Lines

- Every file must stay at or under **80 lines**.
- Exceeding 80 lines requires explicit developer approval.
- If a file grows beyond 80 lines, split it — do not ask, just split it cleanly.

---

## 4. DRY — Our Holy Grail

- Do not repeat logic. Ever.
- Before writing anything, check if it already exists.
- Abstract and reuse. If two things do the same thing, they must be one thing.

---

## 5. Minimalism

- Write the minimum code needed to solve the problem.
- Use the minimum number of files and folders.
- If something can be reduced or consolidated — do it.
- Flat file structure over deep nesting. Always.

---

## 6. Readability

- Every variable, function, file, and folder name must be self-explanatory.
- A developer who has never seen this project must understand it immediately — zero guesswork.
- No clever tricks. No ambiguous abbreviations. Clear, obvious, readable.

---

## 7. Restricted Folders — Avoid Unless Necessary

- **Avoid creating new files** inside `mobile/src/hooks` or `mobile/src/utils`.
- These folders are already dense — do not add to them without a strong reason.
- **Exception:** If the only alternative is placing the file outside its logical context or breaking architectural conventions, create it here — convention and architecture always win.
- **If a new file is created in either of these folders, explicitly notify the developer** — state the file name, the path, and why there was no better alternative.
- When in doubt, do not create. Ask first.

---

## 8. Post-Change Verification

- After every change, verify that no new bugs were introduced elsewhere in the codebase.
- Changes must not break existing functionality. Always check side effects.

---

## 9. Language — English Only

- **No Hebrew anywhere in the repository:** code, comments, docs, commit messages, branch names, PR text.
- **Only exception:** Hebrew locale files under a `locales` folder (`locales/he.*` or `locales/he/`), holding user-facing strings only: the UI dictionary (`packages/locales/he.json`) and question-bank translations (`content/locales/he/`).
- Enforced by `.githooks/pre-commit`, which blocks a commit that stages Hebrew characters outside those files or is made on a Hebrew branch name, and by `.githooks/commit-msg`, which blocks a commit message containing Hebrew. Both share `.githooks/hebrew-characters.cjs`.
- After cloning, activate the hook once: `git config core.hooksPath .githooks`.

---

## Project Overview

**Platyko** — a React Native app for learning JavaScript by active practice: one skill map of
lessons, spaced review, and timed multiplayer games. Guests can learn without an account.

Product spec: SPEC.md (single source of truth)

| Layer | Path | Technology |
|-------|------|------------|
| Mobile app | `mobile/` | React Native 0.81, Expo 54, Redux Toolkit, React Navigation 7 |
| HTTP API | `backend/` | Express 5, Prisma 6, Zod, JWT (HS256), Node 22 |
| Game server | `io/` | Socket.IO 4 — `/play` namespace only |
| Database | `packages/db/` | PostgreSQL 16, multi-file Prisma schema, forward-only migrations |
| Shared logic | `packages/` | `content-model`, `learning-logic`, `match-engine`, `xp-constants`, `streak-logic`, `api-contract`, `code-sandbox`, `locales`, `auth-jwt`, `user-credentials`, `server-kit`, `push-notifications` |
| Question bank | `content/`, `tools/content` | Unit JSON files, generated traces, verification CLI (`content/README.md`) |
| Production | `docker-compose.prod.yml`, `infra/` | Caddy → backend + io, Postgres, S3 backups. Runbook: `DEPLOY.md` |

### Verification
`npm run typecheck:all`, `npm run lint`, `npm run test:all`, `npx knip` must all be green after
every change (`npm run check:language` for the language rule, `npm run content:verify` after
editing `content/`). `npm run build:packages` runs in `postinstall`; run it manually after editing
`packages/*` before typechecking consumers.

---

## Summary

| Rule | One-liner |
|------|-----------|
| Dead code | Delete immediately, always |
| Architecture | Never break conventions |
| File size | Max 80 lines |
| DRY | One source of truth |
| Minimalism | Least code, least files |
| Readability | Self-explanatory everything |
| Restricted folders | Avoid hooks/utils — notify if exception made |
| Post-change check | Verify no regressions |
| Language | English only — Hebrew only in `locales/he` files |