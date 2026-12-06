# Platyko — Product Spec

The single source of truth for what the app does **today**. Everything here was checked against
the code on 2026-12-06; where this file and the code disagree, the code is right and this file is
wrong. Design intent and history live in `PRODUCT_REDESIGN_PRD.md` and
`docs/IMPLEMENTATION_PROGRESS.md`; neither describes the current product on its own.

Status words: **Live** (built and reachable in the app), **Behind a flag** (built, off until a
setting or credential exists), **Not built**.

---

## 1. What Platyko is

A mobile app (iOS and Android) for learning JavaScript by active practice, from a first-week
student to an experienced developer. The core loop: **learn** short lessons on one skill map →
**keep a streak and review** what you got wrong → **play** other learners in timed games.
Understanding comes first: every game mechanic rewards right answers, not time in the app.
English and Hebrew interface; code is always English and left-to-right.

## 2. User types and permissions

| Capability | Guest (no account) | Registered |
|---|---|---|
| Skill map, all lessons, all 7 formats, execution player | Yes | Yes |
| Review, daily challenge, revision mode, jump test | Yes (on the device) | Yes (synced to the server) |
| XP, level, streak, mastery | Stored on the device | Stored on the server (`User` row) |
| `CODE_WRITE` answers (judged on the server) | Yes, needs a network | Yes |
| Language choice, practice reminder | Yes | Yes |
| Play tab (ranked, ghost practice, rooms, friend duels) | No: "sign in" screen | Yes |
| Friends, search, profiles of others, privacy, block, report | No | Yes |
| Weekly league, server-recorded achievements, game history | No | Yes |
| Vote on or report an item | No | Yes |
| "Explain my mistake" (AI) | No | Yes, behind a flag |
| Reset all progress | Yes (Settings) | No; delete the account instead |

**Guest to account.** The app is fully usable without an account. Signing up or signing in by any
method shows a prompt that offers to bring the device's history into the account; the device sends
only its attempts and finished lessons, never an XP number, and the server recomputes everything
(at most 3,000 attempts, `MAX_GUEST_ATTEMPTS`). XP merged this way does not count toward the
weekly league. The learner may decline. Places that invite a guest to register: the Profile tab's
"save your progress" card and the Play tab.

**Accounts.** Email and password sign-up confirmed by a 6-digit emailed code (no user row exists
until the code is verified), Google Sign-In, Sign in with Apple, and GitHub (behind a flag, §3.18).
Password reset by emailed code; "Set password" for social-only accounts; change password; change
username and photo; in-app account deletion (type `DELETE` to confirm). Usernames are 2–25
characters and pass an English banned-word filter. Signing up with an address that already has an
account looks exactly like a normal sign-up; the owner gets a notice instead of a code.

## 3. Features

### 3.1 Onboarding — Live
First launch only, no sign-up asked. Five screens: (1) welcome with the waving mascot, a language
switch and "I have an account"; (2) "How much JavaScript do you know?" (never / basics / I write
JS / experienced), which sets the default track on the Play tab and mentions the jump test;
(3) one real item answered at once; (4) weekly goal: 3, 5 or 7 practice days; (5) practice
reminder: allow or skip. The OS notification permission is asked only after step 5, never at launch.

### 3.2 Skill map: tracks, units, lessons — Live
Structure: **track → unit → lesson → item.** 4 tracks, 28 units, 112 concepts.

| Track | Units | Items per unit | New items per lesson |
|---|---|---|---|
| Beginner | 8 (values and types … objects) | 24 | 6 |
| Intermediate | 8 (array methods … DOM and events) | 24 | 6 |
| Advanced | 7 (promises in depth … performance and memory) | 20 | 5 |
| Expert | 5 (type coercion … patterns and architecture) | 16 | 4 |

- A unit has 4 teaching lessons (one concept each) plus a **summary lesson**.
- A teaching lesson is 8 slots (`LESSON_SLOTS`): an ungraded **concept card** (worked example,
  body of at most 60 words), the lesson's new items in PRIMM order (predict, trace, fill or
  reorder, fix or write), then review items from earlier finished lessons to fill the rest
  (due concepts first, then weakest, one item per concept).
- The summary lesson draws 8 items from the whole unit, least-mastered concepts first.
- An item answered wrongly on its first visit comes back once at the end of the lesson.
- Lesson states: `locked`, `available`, `inProgress`, `completed`, `mastered` (every concept of
  the lesson at mastery 80 or more).
- Unlocking: the first track is always open; a unit opens when the previous unit of its track is
  completed; a track opens when the previous track is completed or by a jump test (§3.8).
  Completed lessons can be replayed.
- Home's **Continue** opens the lesson left half-way, else the first available lesson in map
  order. A lesson left half-way resumes on the same item (synced for accounts).
- **No timer** anywhere in lessons, review, revision or the jump test.

### 3.3 The seven question formats — Live
Every choice item has exactly 3 options and exactly one is right. Code: at most 12 lines of at
most 36 characters (fits a 360-point screen without scrolling).

| Format | What the learner does | In games |
|---|---|---|
| `PREDICT_OUTPUT` | Reads code, picks which of 3 outputs it prints | Yes |
| `TRACE` | Picks the value a variable holds right after a given line runs | No |
| `PARSONS` | Drags shuffled lines (at most 8) into a working program; variant `ORDER_OUTPUT` orders the printed lines (async units) | Yes |
| `FILL_BLANK` | Fills 1–3 blanks from 3–6 token chips | Yes |
| `FIX_BUG` | Taps the buggy line, then picks the replacement line | Yes |
| `CODE_WRITE` | Writes an expression or short function body on a code keyboard; judged on the server against test cases | No |
| `CONCEPT_MCQ` | Answers an understanding question anchored in a code snippet | Yes |

Game items have a time limit of 15–45 s each (default 30 s when an item sets none).

### 3.4 Feedback, hints, reveal, execution player — Live
- **Right:** a sheet with why it is right; optional "see it run".
- **First wrong answer:** the explanation of the option the learner chose; the right answer stays
  hidden; "try again".
- **Second wrong answer:** the right answer and full explanation are revealed (a flip card), with
  the execution player; the item's concept goes to review the next day.
- **Hints:** 3 per item, on request: (1) where to look, (2) the concept, (3) rules out one wrong
  choice. Hints never cost XP, but a hinted answer does not count as a clean first attempt.
  Hints are offered everywhere, tests included.
- **Execution player:** steps through a trace generated once by the content pipeline (no code
  runs on the device): current line, variables, output, and for async code the call stack,
  microtask and macrotask queues. Previous / next / auto-play at 3 speeds (1,400, 800, 400 ms per
  step). Code, variables and output stay left-to-right in Hebrew.
- **Item feedback (accounts):** a vote and a report (wrong answer, unclear, typo, other). Reports
  from 3 different users within 7 days set the item to `FLAGGED`, which removes it from lessons and
  games at once; it returns only as a new version released by a clean verification run.
- **CODE_WRITE sandbox:** `isolated-vm`, 32 MB, 100 ms for an expression and 250 ms for a function;
  `Date`, `Intl`, `eval`, `WebAssembly`, `console` and shared memory are removed. 20 judge
  requests per minute per IP.

### 3.5 XP, level, streak, freezes, goals — Live
XP (`XP_REWARDS` in `packages/xp-constants`):

| Action | XP |
|---|---|
| Item right on the first attempt (once per item, ever) | 10 |
| Item right on the second attempt (once per item, ever) | 5 |
| Lesson completed (first time) | 20 |
| Lesson with no mistake (first time) | +10 |
| Review item right (every time) | 5 |
| Daily challenge (once a day; its items pay nothing themselves) | 30 |
| Multiplayer game: taking part / win or first place | 10 / +20 |
| Jump test, wrong answers | 0 |

- **Level:** reaching level `n` needs `50 × n × (n+1) / 2` XP in total: level 2 at 150 XP,
  level 10 at 2,750.
- **Mastery** (separate from XP): 0–100 per concept from clean first attempts (right at once,
  no hint) over the last 10 different items of the concept; fewer than 5 items scale the score
  down. 80 or more is "mastered".
- **Streak:** one qualifying action per calendar day extends it: a right answer (not in a jump
  test), a finished lesson or a finished daily challenge. Multiplayer games do not count.
- **Freezes:** one earned on every 7th consecutive day, at most 2 held; a held freeze covers a
  missed day automatically. Best streak is never lowered.
- **Weekly goal:** 3, 5 or 7 practice days a week, chosen in onboarding; Home shows the week's
  days. *Gap:* the choice is kept on the device only and the server returns its default (5) to an
  account, which then replaces it; there is no setting to change it later.
- **Daily goal:** 1 lesson a day (`dailyGoalLessons`, fixed; no setting). It only decides whether
  today's reminder is sent.
- The server never trusts a client number: it recomputes XP, mastery, review dates and streak from
  attempts, with shared pure functions (`packages/learning-logic`, `packages/streak-logic`), and
  accepts a client date at most one day from its own.

### 3.6 Review (SM-2) — Live
Scheduling is per concept, not per item, so the learner meets a different item on the same idea.
SM-2 with ease starting at 2.5 (never below 1.3); intervals 1 day, 6 days, then interval × ease.
A wrong answer, a reveal, or a right answer on the second attempt is a failed recall: the concept
is due the next day. Home shows a Review card only when concepts are due; a review session is up
to 8 items from due concepts, one item per concept first.

### 3.7 Daily challenge — Live
5 items a day from lessons the learner has finished (a newcomer gets items of the first two
lessons). The date picks the items, so they are the same all day. One attempt per item, no timer.
Pays 30 XP once a day. The result is a grid of right/wrong squares that does not reveal the
questions, shareable as an image card. Last 31 results are kept.

### 3.8 Revision mode — Live
From the skill map: pick one or more units and a length of 10 or 20 items; one mixed session,
weakest concepts first, including units not finished yet. Items pay their one-time XP if never
paid before.

### 3.9 Jump test — Live
Every track after Beginner has a jump-test card on the map. 10 items: the first item of each
teaching lesson of the previous track, taken unit by unit in turn. One attempt per item.
**8 of 10** right opens that track and every track before it. Pays no XP and does not change
mastery or the streak. For accounts the server decides the pass from stored attempts of the last
24 hours; the app can only report answers.

### 3.10 Achievements — Live
25 badges in 5 groups; earned ones in colour, the rest as silhouettes with their rule; each can be
shared as an image card. Learning badges are computed from progress; game and social badges are
recorded by the server.

| Group | Badges |
|---|---|
| Mastery (10) | 1 / 5 / 15 units mastered; 10 / 25 / 50 concepts mastered; each of the 4 tracks completed |
| Persistence (5) | Streak of 7 / 30 / 100 days; 7 / 30 daily challenges |
| Competition (4) | 10 / 50 ranked wins; reaching the Rapids tier; winning a room of 4 |
| Social (1) | A 14-day Friend Streak |
| Rare (5) | Passed a jump test; 10 / 50 flawless lessons; a flawless lesson in every unit of a track; every track completed |

Pinning badges to the profile: **Not built** (a database column exists, unused).

### 3.11 Reminders and notifications
- **Smart local reminder — Live.** A local notification at 19:00 for each of the next 7 days,
  rescheduled when the app opens or a lesson ends; none today once the daily goal (1 lesson) is
  met. Works for guests. On/off in Settings.
- **Server push (invites, friend requests, streak at risk, league results) — Not built.** Needs
  Apple/EAS credentials (H6). The `PushToken` table and per-type `notify*` columns exist unused.
- **In-app:** a game invitation shows as a banner on any tab while the app is open.

### 3.12 Profile, privacy and social — Live (accounts only)
- **Own profile (Profile tab):** avatar, username, GitHub link if connected; three measures (XP and
  level, duel rating and tier, current and best streak); achievements summary; a 12-week activity
  map; per-track progress; strongest and weakest concepts; games (wins, losses, draws, last 10).
  Settings sit behind the gear.
- **Another learner's profile:** username and avatar, level, rating, bio, GitHub, subject to their
  privacy; buttons to add or remove a friend, invite to a duel, block, report. *Bio:* shown, but no
  screen or API sets it (**Not built**).
- **Privacy (Settings):** profile visible to everyone / friends / nobody (friends-only shows a
  non-friend just username and avatar); friend requests from everyone / by code only; appear in
  search on/off; online status to friends / nobody; game invitations from friends / nobody; README
  badge on/off. No API response about another user ever contains an email.
- **Friends:** your 8-character friend code, a share link (`platyko.com/f/<code>`) and a QR code;
  search by username prefix (at least 3 characters, up to 20 results; hidden and blocking users
  never appear); add by code; incoming and outgoing requests; "played recently" (opponents of your
  last 10 games). Limits: 20 pending outgoing requests, 200 friends, 30 days before asking again
  after a decline; 30 searches a minute, 60 requests and 20 reports an hour.
- **Presence:** online / in a game (match or lobby) / offline, sent to friends only, checked every
  3 s.
- **Friend Streak:** turn it on per friend (at most 5 at once): consecutive days on which both of
  you practised; no shared activity needed.
- **Block** removes the friendship and stops profile views, requests, invitations and matchmaking
  both ways. Unblocking exists in the API but has **no screen**.
- **Report** a username, avatar, bio or behaviour: stored for review; no moderation tool or owner
  yet (H3).

### 3.13 Play — Live (accounts only)
One engine runs every mode; the server owns the clock, checks answers and reveals the right answer
only when a round ends. Each player sees the options in their own order.

**Rules common to every game** (`packages/match-engine`, `io/src/socket/play`):

| Rule | Value |
|---|---|
| Countdown before round 1 | 3 s, from one server timestamp |
| Time per round | the item's limit (15–45 s); Output Race 15 s |
| Attempts per round | 2 |
| Points for a right answer | `round(1000 × (1 − time/limit ÷ 2))`: 1,000 instant, 500 at the buzzer |
| Second attempt | half points; wrong or no answer: 0 |
| Latency credit | half the player's ping, at most 250 ms |
| Pause between rounds | 3.5 s (answer and standings in a sheet) |
| Tie-breakers | points, then right answers, then less time on right answers; still equal = shared place |
| Disconnect | seat kept 20 s, the game does not pause; on return the full state is resent |
| Leaving | ranked last; the game goes on while 2 players remain |
| Items | duel-eligible items of the chosen track, unseen in each player's last 20 games first |
| Reactions | 6 presets (wave, nice, wow, think, oops, gg), at most one per 2 s |
| Answer faster than 400 ms | stored as an anti-cheat flag for review |

**Ranked duel.** 1 v 1, 5 rounds, classic mix, on a chosen track. Glicko-2 rating (starts 1500,
deviation 350, volatility 0.06). Matching: same track, never across a block, rating gap within
100 points, widening by 50 every 5 s of waiting. The rating is hidden until 5 rated games
(placement). Tiers by rating: Stream < 1300, Creek 1300, River 1450, Rapids 1600, Delta 1750,
Ocean 1900. The same two players are rated at most 3 times a day. **Leaver cooldown:** from the 3rd
ranked game left within 24 hours, the queue refuses for 5 minutes, doubling with each further
leave. A game nobody scored in is a draw that pays participation XP only.

**Ghost practice.** After 25 s in the ranked queue the app offers a game against a recording of
another player's latest real ranked game on that track (same items, their answers and times).
Labelled "Practice", unrated, not counted as a win, participation XP only.

**Friends duel.** Invite an accepted friend from their profile or the friends list (only if they
allow invitations and neither blocked the other). 1 v 1, 5 rounds, the inviter's track, unrated.
One open invitation per sender; it expires after 60 s; both must be online and not in a game.

**Private room.** Create with track, variant, 5 / 7 / 10 rounds and 2–4 players. 6-character code
from an alphabet without look-alikes (no 0, O, 1, I, L), shareable as `platyko.com/r/<code>` or the
app scheme. Lobby: everyone marks Ready; the host starts with at least 2 players, all ready; the host
can remove a player; if the host leaves the longest-present player takes over; an idle lobby closes
after 10 minutes; a disconnected player keeps their lobby seat 15 s. Friends can be invited into the
room (invitation valid 10 minutes). After the game the same room reopens for those who stayed.
Unrated.

**Variants (rooms only):** *Classic* (mixed items); *Bug Hunt* (`FIX_BUG` items, only the buggy
line is asked, fastest scores most); *Output Race* (`PREDICT_OUTPUT` items, 15 s each).
*Reverse* (pick the function from input and output): **Not built** (A33; no verified item type).

**XP from games:** 10 for taking part, +20 for first place with points (not for ghost games, not
for leavers). Unrated games (friends, rooms, ghost) pay XP for at most 5 games a day. Game XP counts
toward the weekly league but not the streak.

The Play tab shows what the server says the player is in (results, game, lobby, queue, waiting
invitation, start), so a relaunch or reconnect lands on the right screen; a game that starts opens
the Play tab unless a lesson is open. A "How scoring works" screen shows the formula with examples
computed by the engine itself.

### 3.14 Weekly league — Live (accounts only)
Monday to Sunday by the learner's calendar day. The first XP of the week enrols the learner in a
group of up to 30, among learners in the same activity band by last week's XP (under 150, under
600, under 1,500, or more). Ranked by weekly XP; equal XP shares a rank. Home shows a league card;
the league can be left (and rejoined) in Settings, which removes the learner from this week's group
at once. No promotion or relegation between weeks.

### 3.15 Share cards — Live
A 1080 × 1350 image drawn on the device (logo, headline, line, squares for the daily challenge)
shared through the system sheet: daily challenge result, game result, an achievement. Android, and
any drawing failure, share the same content as text. Friend codes and room codes share as text.

### 3.16 "Explain my mistake" (AI) — Behind a flag
On a wrong `CODE_WRITE` answer, an account can ask for a short explanation of its own code. The
backend sends only the item, the reference solution and the learner's code to an OpenAI-compatible
model (primary, then secondary provider; 8 s timeout). The reply is at most 80 words in the UI
language and is dropped if it contains the reference solution or any meaningful line of it.
10 explanations per user per day. Any failure shows nothing extra: the pre-written explanation
stays. Unlocked by `AI_EXPLAIN_ENABLED=true` plus provider settings (H4). *Note:* the button is
visible to accounts even while the flag is off; tapping it then adds nothing.

### 3.17 Item analysis — Live (backend only)
A minute after the backend starts and then daily, items with at least 100 first answers get a
difficulty index, a discrimination index (top vs bottom 27% of learners) and flags (too hard below
0.2, too easy above 0.95, non-discriminating at or below 0.2, a wrong option picked by under 5%).
Results are stored for review; they never change an item's status.

### 3.18 GitHub — Behind a flag
Sign in with GitHub, link GitHub to an existing account (Settings), show the GitHub username on the
profile, disconnect (deletes all stored GitHub data; refused when it is the only sign-in). Scopes
`read:user` and `user:email` only; the secret stays on the server. Unlocked by
`GITHUB_SIGN_IN_ENABLED=true`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` (H7); until then the
button and setting are hidden. Public repo and follower counts are stored with consent but not
shown anywhere (**Not built** in the UI).

**README badge — Live:** when turned on in Privacy, `GET /api/badge/<username>.svg` returns an
image with username, track, tier and streak; otherwise 404.

### 3.19 Language: English and Hebrew — Live
All UI text comes from `packages/locales` (`en.json`, `he.json`, same keys, enforced by a test).
First launch follows the device language; the switch is on the welcome screen and in Settings
(with a confirmation and an app restart). The language is stored on the account and adopted at
sign-in. Hebrew mirrors every screen right-to-left; code, the execution player, Parsons lines,
chips, the code keyboard, room codes and numbers stay left-to-right. Server messages are still
English strings mapped to translations in one place (`mobile/src/i18n/localizedMessage.ts`).

### 3.20 Mascot — Live (2.5D); true 3D Not built
The logo platypus, cut into layers and animated with Skia and Reanimated (parallax and light give
the 3D feel). 12 states: `idle`, `wave`, `think`, `sense`, `cheer`, `comfort`, `dive`, `glow`,
`hide`, `sleep`, `victory`, `defeat`. Shown on Home (sleeps 23:00–05:00, hides in the evening when
the streak is at risk, waves on the first visit of the day), in the feedback sheet, on the lesson
summary, in onboarding, while searching for an opponent (`dive`) and on results. Never while an
item is being solved, in the execution player or during a game round. Reduce Motion gives a static
pose per state. A real-time 3D model (`platyko.glb`) needs an artist (H10).

## 4. Content

- **The bank:** 604 items in 28 unit files under `content/units/<track>/` (Beginner 192,
  Intermediate 192, Advanced 140, Expert 80); 386 are duel-eligible. By format: 144
  `PREDICT_OUTPUT`, 96 `CONCEPT_MCQ`, 82 `CODE_WRITE`, 80 `FIX_BUG`, 78 `FILL_BLANK`, 64 `TRACE`,
  60 `PARSONS`. Concepts and prerequisites: `content/concept-catalog.json`. Authoring rules:
  `content/README.md`. Every item has 3 hints, per-option feedback, an MDN or ECMA-262 reference,
  and a trace generated by executing it (`content/generated/traces/`).
- **Lifecycle:** `DRAFT` → `LIVE`; `FLAGGED` (3 reports in 7 days); `RETIRED` (removed from the
  files; never deleted, so history resolves). Production serves only `LIVE`; development serves
  `DRAFT` too (`content.serveDrafts`).
- **Verification gates** (`npm run content:verify`, `tools/content`):
  pre-check (schema, limits, banned constructs, duplicates, reference links return 200,
  originality against the source ledger); **Gate A** executes every snippet, every Parsons
  ordering and every `CODE_WRITE` test, and generates traces; **Gate B** a blind solver agent whose
  answers are compared mechanically with Gate A; **Gate C** an independent clarity review;
  **Gate D** a difficulty and track-fit review plus a construct scan.
- **Release rule:** a full pass runs every gate over the whole bank; any finding sends items back
  and restarts the count. The bank is releasable only after **three consecutive clean full passes
  over an unchanged bank** (hash checked). The seed (`npm --prefix backend run prisma:seed`) loads
  items as `LIVE` only then; otherwise every item loads as `DRAFT`.
- **Current state:** 29 passes run; pass 29 (`run-20261125-230122`) had 24 findings, consecutive
  clean passes = 0. Recent counts hover between 7 and 24 per pass. **The bank is not releasable,
  so the seed loads DRAFT and a production server would serve no items.** Whether to keep
  looping, require two-reviewer agreement, or tolerate minor findings is an open owner decision.

## 5. Architecture

| Layer | Path | Technology |
|---|---|---|
| Mobile app | `mobile/` | React Native 0.81, Expo 54, Redux Toolkit (`session`, `profile`, `learning`, `play`), React Navigation 7, Skia, Reanimated |
| HTTP API | `backend/` | Express 5, Node 22, Prisma 6, Zod; routers `/api/auth`, `/user`, `/content`, `/progress`, `/social`, `/league`, `/badge`, `/webhooks` |
| Game server | `io/` | Socket.IO 4, namespace `/play` only; games, queue, rooms, invites, presence in memory |
| Database | `packages/db/` | PostgreSQL 16, multi-file Prisma schema, one init migration |
| Shared logic | `packages/` | `content-model`, `learning-logic`, `match-engine`, `xp-constants`, `streak-logic`, `api-contract`, `code-sandbox`, `locales`, `auth-jwt`, `user-credentials`, `server-kit` |
| Content | `content/`, `tools/content` | Unit JSON files, generated traces, run logs; verification CLI |
| Email / storage | Resend, S3 | Code emails and bounce webhook; avatars (JPEG through the backend) |
| Production | `docker-compose.prod.yml`, `infra/` | Caddy (HTTPS) → backend + io, Postgres, nightly S3 backups; see `DEPLOY.md` |

Key technical decisions:
- **Auth:** JWT HS256; access token 15 min, refresh token 30 days, stored hashed, rotated on every
  use; reusing a spent refresh token revokes every session (a short grace covers a lost reply).
  `User.tokenVersion` is bumped on logout, password change or reset and deletion to kill all tokens.
  Tokens live in `expo-secure-store`, never in the persisted Redux snapshot. Codes: 6 digits,
  hashed, 10 min, 5 tries, 60 s resend cooldown. Google, Apple and GitHub identities are verified
  on the server and stored in `AuthIdentity`.
- **One store of progress:** `User` holds XP, level, streak, rating and settings; attempts,
  completions, mastery, practice days and challenge results have their own tables. The server
  replays attempts with the same pure functions the app uses; client XP is never accepted.
  Attempts carry an idempotency id.
- **Server-timed games:** the io process owns every clock, checks every answer, sends no answer
  before a round ends, and type-checks every socket payload (malformed input is ignored). Games
  live in memory: an io restart ends running games; the app is told (`play:sync`) and recovers.
- **Sandbox:** `CODE_WRITE` runs in `isolated-vm` on the backend; the app never executes code
  (traces are precomputed).
- **i18n:** one locale package for app and server; RTL owned by the app; code always LTR.
- **Errors never leak:** request ids on every response, redacted logs, generic client messages.
  Production refuses to boot on weak secrets, dev database credentials or open CORS.

## 6. Not built, and open owner items

**From the PRD, not built (or only partly):**
- Reverse game mode (A33): needs a new, verified item type.
- Server push notifications and their per-type settings (H6).
- 3D mascot from a GLB model (H10).
- Universal `https://platyko.com/...` links: built, but need the domain's app-site association (H8);
  the app scheme works today.
- Editing a bio; pinning up to 6 badges; mutual friends; showing GitHub repo and follower counts.
- Changing the weekly goal after onboarding, and saving it to the account (§3.5); choosing a
  daily goal of 1, 2 or 3 lessons (fixed at 1).
- A "save your progress" prompt after a guest's third lesson (only the Profile card and Play tab
  ask).
- Guests playing ghost practice (the PRD allows it; the app requires an account for all of Play).
- An unblock screen; a moderation queue for reports (H3).
- Server error codes instead of English messages.

**Open owner items** (from `docs/IMPLEMENTATION_PROGRESS.md`):

| # | Needed | Blocks |
|---|---|---|
| H1 | Legal sign-off on originality and licensing | Commercial launch |
| H2 | Minimum age and legal requirements for the social layer | Social launch |
| H3 | Owner of the report queue and response time | Social launch |
| H4 | Cloudflare Workers AI account and token (optional Groq key) | Live AI explanations |
| H5 | Reference device for the 60 fps criteria | Performance sign-off |
| H6 | Apple Developer account, APNs key, EAS credentials, store assets | Store submission, push |
| H7 | GitHub OAuth app (id, secret) and `GITHUB_SIGN_IN_ENABLED=true` | GitHub sign-in and linking |
| H8 | `platyko.com` ownership and `apple-app-site-association` deployment | Universal invite links |
| H9 | Human spot-check of 5% of items per track and a learner pilot | Recommended before launch |
| H10 | A rigged 3D GLB of the platypus | Real-time 3D mascot |
| H11 | Hebrew banned-word list for usernames and bios, and where it may live | Hebrew username filtering |
| H12 | Sign in with Apple key and token encryption key (part of H6) | Apple grant revoked on deletion (App Store 5.1.1(v)) |
| H13 | Prisma 7 upgrade or an approved audit allowlist | CI security job (fails today) |
| H14 | One-time iPhone signing with the paid team | Debug build on a physical iPhone |

Plus the content decision in §4 (three clean passes look unreachable as designed).

## 7. Screen map

```
First launch: Onboarding (5 screens) ─► Home

Tabs: Home | Learn | Play | Profile          (mirrored in Hebrew)

Home     ─► Lesson Player ─► Lesson Summary   (Continue)
         ─► Review session                     (only when concepts are due)
         ─► Daily Challenge ─► Summary with grid
         ─► League                             (accounts, unless left)
Learn    ─► Skill Map ─► Lesson Player ─► Lesson Summary
                      ─► Jump Test (per track) ─► Result
                      ─► Revision Setup ─► Revision session
Play     ─► guests: "sign in" screen
         ─► Start: invitations, track, Ranked "Find", Room create / join by code, How scoring works
              ─► Queue (ghost offer after 25 s) ─► Match ─► Results
              ─► Lobby ─► Match ─► Podium and Results ─► back to Lobby
              ─► Waiting for a friend's answer to a duel invitation
Profile  ─► Achievements
         ─► Friends ─► User Profile (add, invite to duel, block, report)
         ─► Settings (gear): language, reminder, league, account (photo, username,
                     password, GitHub, sign out, delete), privacy and README badge, legal links
Auth (from Profile, Play, onboarding): Sign up / Sign in ─► Verify email; Forgot ─► Reset password
```
