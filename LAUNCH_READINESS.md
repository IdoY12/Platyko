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
| 10 | Security (M) | One account could hold all 4 sandbox slots via parallel progress batches; guest merge judged before eligibility | Fixed 5cf7a8a (`onePerUser`, 10 s judging budget) |
| 11 | Security (L) | 8 MB guest-merge body parsed before auth | Fixed 5cf7a8a |
| 12 | Security (L) | AES-GCM tag length not pinned (Apple tokens) | Fixed 5cf7a8a |
| 13 | Security (M) | Apple identity token accepted without a nonce (replay) | Fixed bf96c6f |
| 14 | Security (L) | Boot gates fail open without `NODE_CONFIG_ENV=production` (insecure-defaults: 5 LOW) | Fixed 48bf02f |
| 15 | Infra | Caddy body caps and HSTS; `cap_drop: ALL`; dev Postgres/LocalStack on loopback | Fixed eca56ab, 535bc00 |
| 16 | Multiplayer | Server accepted a ghost game before the 25 s offer | Fixed 3c0760d |
| 17 | Multiplayer | Unrated ranked games escaped the 5/day XP cap (farming) | Fixed a07269f |
| 18 | UI | Welcome buttons clipped; Home Continue hidden under the tab bar | Fixed f8d1605, 8fee36d, 1f12eea |
| 19 | Multiplayer UI | Tab bar covered "Play again" on results | Fixed 7a188ed |
| 20 | Multiplayer UI | Invite banner never showed after a game had opened the Play tab | Fixed 93409cc |
| 21 | UI | Welcome buttons clipped on notched phones (safe-area insets) | Fixed b772ebe |
| 22 | UI | Settings weekly-goal selector wrapped to two rows | Fixed 5277eb3 |
| 23 | Guest merge | After a 409 the prompt kept an accept button that could not succeed | Fixed 8f3d60f |

## Verified

- iOS Release build (simulator SDK) builds and launches; ATS on; purpose strings present.
- Production rehearsal (compose project `platyko-rehearsal`): images build; migrate; seed loads
  604 LIVE (70 Reverse); backend and io healthy; sandbox judges in the read-only container
  (pass, timeout, wrong); boot gate rejects weak secrets; `pg-backup.sh` and
  `pg-restore-test.sh` pass.
- Backend in the production image: `/api/content/map` p50 11 ms at 25 concurrent (about 770 rps
  before the per-address limit of 120/min answers 429); `/health` about 645 rps at 50 concurrent.
- Content: `status` releasable (run `run-20261207-223720`), `content:verify` clean.

- Security tools run: Semgrep (CLI, about 10 rulesets, plus the static-analysis scan workflow:
  78 notes/warnings triaged, `p/expressjs` clean), Gitleaks (tree + 472-commit history: fixtures
  only), npm audit (no shipped runtime vulnerability), MobSF on the iOS Release build (no
  exploitable finding), insecure-defaults audit (5 LOW, fixed), supply-chain-risk-auditor (no
  flags), the OWASP code-security skills, and `/security-review` of the branch (no HIGH/MEDIUM).
  `sca-audit` could not run (no osv-scanner or trivy); npm audit covers it.

- 4-player private room through the UI on 4 simulators (Launch-1..4, accounts mpa, ln_user3,
  mpd, mpe), Output Race, 5 rounds: every seat answered through its own UI; standings identical on
  all devices and in `Match`/`MatchParticipant` (1st 3898, 2nd 3806, shared 3rd); XP per the daily
  cap. A Classic 4-player room also ran to the end; lobby reopened with nobody ready.
- Every game mode, 2/3/4 players, disconnects, grace, force-quit, background, io restart, expired
  token, blocking, anti-cheat and XP caps: see the multiplayer agent's matrix (bots plus UI).
- Final regression (2026-12-08): build:packages, typecheck:all, lint, knip (0 hints),
  check:language, test:all, backend test:integration (45), content:verify, content status
  releasable; iOS Release build succeeds and launches.

## Open items

- Unreproduced: once, after a Metro restart and a cold start mid-game, the app stayed on
  "Connecting to the game server…" until a manual connect (3 reproduction attempts failed; likely
  dev-only). Check on a real device.
- Not verifiable on a simulator here: the iOS notification permission flow and local reminder
  scheduling (unit-tested only); real taps and gestures (all UI was driven through React fibers).
- Files over 80 lines that predate this branch and grew slightly (OnboardingFlow, HomeScreen,
  mergeGuestProgress, learning-logic progress) were not split.
- Judging capacity: several accounts can still compete for the 4 sandbox slots (capacity decision).

## Blocked on the owner

- Android release build: no Android SDK or JDK on this machine (manifest checked via prebuild).
- App Store archive: only an Apple Development identity exists; a Distribution certificate, the
  EAS project (`eas init`, push credentials) and App Store Connect records need the owner.
- `https://platyko.com/.well-known/apple-app-site-association` answers 403: universal links for
  `/r/` and `/f/` need that file on the static site (app ID `PL973694GG.com.idoyahav.platyko`).
- Apple grant revocation on deletion needs the `APPLE_*` key (5.1.1(v)).
- Privacy policy must mention the AI provider before `AI_EXPLAIN_ENABLED` is turned on.
- App Review: demo account and review notes; age-rating answers.
