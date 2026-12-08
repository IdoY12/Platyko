# Launch readiness log

Working log for the first commercial launch: what was tested, what was found, what was fixed,
and what is still open. Newest entries at the bottom of each section.

## Environment

- Worktree `Platyko-launch`, branch `launch/readiness` (isolated from parallel sessions).
- Postgres 16 container `platyko-launch-pg` on :5433, migrated and seeded (604 items LIVE,
  run `run-20261207-223720`).
- Backend :4100, io :4101 (`set -a; source .env` before `tsx watch`: the dev servers read only
  process env). Mobile dev ports via `EXPO_PUBLIC_DEV_BACKEND_PORT` / `EXPO_PUBLIC_DEV_IO_PORT`.

## Baseline (2026-12-08)

| Check | Result |
|---|---|
| `npm ci` on a clean clone | Failed: Prisma client not generated. Fixed |
| typecheck, lint, knip, language | Pass |
| `test:all` | Pass |
| `test:integration` | 1 flaky failure (parallel files on one DB). Fixed: files run one at a time |
| `content:verify` | Clean |

## Workstreams

| Owner | Scope |
|---|---|
| Lead | Apple/Android release config, release builds, deploy config, content release, coordination |
| Security agent | All security tools, verified fixes |
| Multiplayer agent | Every game mode on simulators and bots, 2-4 players, disconnects |
| Learning agent | Every non-game flow on simulators, guest merge, settings, RTL |

## Findings and fixes

| # | Area | Finding | Status |
|---|---|---|---|
| 1 | Build | Clean install failed: `build:packages` compiled `@project/db` before `prisma generate` | Fixed |
| 2 | Tests | Integration files mutated shared items in parallel | Fixed |
| 3 | Apple 5.1.2(i) | Learner code could reach a third-party AI with no explicit permission | Fixed: one-time consent prompt |
| 4 | Apple privacy | Privacy manifest declared no collected data | Fixed: `ios.privacyManifests` |
| 5 | Apple 1.2 | Reports had no alert and no documented handling | Fixed: `report:filed` log alert, DEPLOY "Moderating reports" |
| 6 | Deploy | Seed image lacked the code sandbox: the production seed crashed | Fixed, rehearsed |
| 7 | Deploy | Backup cron PATH missed `/snap/bin` (AWS CLI): nightly backups would fail | Fixed, rehearsed with an aws shim |
| 8 | Permissions | Unused Face ID string (iOS); microphone, overlay, storage (Android) | Removed |
| 9 | Docs | DEPLOY/SPEC: stale release rule, migration count, "bank not releasable" | Fixed |

## Verified

- iOS Release build (simulator SDK) builds and launches; ATS on; purpose strings present.
- Production rehearsal (compose project `platyko-rehearsal`): images build; migrate; seed loads
  604 LIVE (70 Reverse); backend and io healthy; sandbox judges in the read-only container
  (pass, timeout, wrong); boot gate rejects weak secrets; `pg-backup.sh` and
  `pg-restore-test.sh` pass.
- Backend in the production image: `/api/content/map` p50 11 ms at 25 concurrent (about 770 rps
  before the per-address limit of 120/min answers 429); `/health` about 645 rps at 50 concurrent.
- Content: `status` releasable (run `run-20261207-223720`), `content:verify` clean.

## Open items

## Blocked on the owner

- Android release build: no Android SDK or JDK on this machine (manifest checked via prebuild).
- App Store archive: only an Apple Development identity exists; a Distribution certificate, the
  EAS project (`eas init`, push credentials) and App Store Connect records need the owner.
- `https://platyko.com/.well-known/apple-app-site-association` answers 403: universal links for
  `/r/` and `/f/` need that file on the static site (app ID `PL973694GG.com.idoyahav.platyko`).
- Apple grant revocation on deletion needs the `APPLE_*` key (5.1.1(v)).
- Privacy policy must mention the AI provider before `AI_EXPLAIN_ENABLED` is turned on.
- App Review: demo account and review notes; age-rating answers.
