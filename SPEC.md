# Platyko — Product Spec

What the app does and how it is built, as the code stands. Where this file and the code disagree,
the code is right: fix this file. Code comments cite sections as `SPEC x.y`.

1. Product · 2. Screens and flows · 3. Users, accounts and permissions · 4. Learning ·
5. Retention, profile and social · 6. Multiplayer · 7. Content: the question bank ·
8. Design system · 9. Mascot · 10. Technical architecture

## 1. Product

Platyko is a React Native (iOS and Android) app for learning JavaScript by active practice. Loop: learn short lessons on one skill map, keep a streak and spaced review, play other learners in timed games. Every game mechanic rewards demonstrated understanding. UI languages: English and Hebrew (right-to-left); code is always English and left-to-right. The mascot is a platypus.

### 1.1 Audience and tracks
Audience: first-year students and self-learners (primary), and experienced developers who want hard questions, a rating and games against friends. Four tracks on one continuous skill map (`Track` in `packages/content-model`): `BEGINNER`, `INTERMEDIATE`, `ADVANCED`, `EXPERT`. A learner is never locked into a level chosen once; units per track are in the content chapter. Guests learn everything without an account; only multiplayer, social and the league need one. No hearts, energy or lesson timers.

## 2. Screens and flows

### 2.1 Screen map

Root stack in `mobile/src/components/layout/MainNavigator`; tabs are peers (no animation between them).

```
First launch: Onboarding (5 steps) -> Home. Tabs: Home | Learn | Play | Profile
Home    -> Lesson Player -> Lesson Summary          (Continue)
        -> Review session (Lesson Player "review")  (only when concepts are due)
        -> Daily Challenge (Lesson Player "daily:<date>") -> Summary with grid
        -> League                                   (accounts, unless left)
Learn   -> Skill Map -> Lesson Player -> Lesson Summary
                     -> Jump Test per track (Lesson Player "jump:<TRACK>") -> Summary
                     -> Revision Setup -> Revision session
Play    -> guest: "sign in" screen
        -> PlayHome: invitations, track, Ranked "Find a match", create or join a room, How scoring works
             -> Queue -> Match -> Results
             -> Lobby -> Match -> Podium and Results -> Lobby
             -> Waiting for an answer to a duel invitation
Profile -> Achievements
        -> Friends -> User Profile (add, invite to duel, Friend Streak, block, report)
        -> Settings (gear): language, weekly goal, reminder switch, sound, league, account
                    (photo, username, password, GitHub, sign out, delete), push settings,
                    privacy and blocked users, legal links, version
Auth modals (while signed out): Auth -> Verify Email; Forgot Password -> Reset Password
```

Lesson Player and Lesson Summary are full-screen modals with swipe-dismiss off. Auth screens exist in the stack only while signed out. Any identity change remounts the navigation container, so sign-in and sign-out handlers never navigate. A game that starts or resumes opens the Play tab unless a lesson is in front. An invite banner shows on every tab except Play.

### 2.2 Onboarding (`onboarding/OnboardingFlow.tsx`)

No account is asked for at any step.
1. Welcome: waving mascot, language switch (preset from the device language: Hebrew device gives Hebrew, otherwise English), "Let's start" or "I have an account" (finishes onboarding and opens sign-in).
2. Knowledge level: never / basics / write / expert. Sets the starting track (never and basics: `BEGINNER`, write: `INTERMEDIATE`, expert: `ADVANCED`); any answer but "never" shows a jump-test hint. A 4-segment progress bar runs from here.
3. One real easy item answered at once (no mascot shown).
4. Weekly goal: 3, 5 or 7 practice days (default `DEFAULT_WEEKLY_GOAL_DAYS`). Changeable later in Settings; carried into the account by the guest merge.
5. Practice reminder: allow or skip. The OS notification permission is asked only at this step.

### 2.3 Home and Learn tab

- Home (top to bottom): greeting, streak and XP; mascot (sleeps 23:00-05:00, hides when the streak is at risk in the evening, waves on the first visit of the day); week row with practice days against the goal; stored streak freezes; Continue card; Review card (only when concepts are due); league card (accounts, unless left); daily challenge card. When every open lesson is done, Home suggests a jump test.
- Learn tab: tracks, units and lesson nodes (locked, ready, in progress, completed, mastered); a jump-test card per track after Beginner; Revision setup (units reached so far, `REVISION_LENGTHS`).

### 2.4 Auth flow

Entry points: Profile "Save your progress" card, Play tab sign-in screen, onboarding "I have an account", and a room or friend link opened while signed out (the link survives sign-in and a language restart and lands in the lobby or Friends).
- Methods and rules: 3.3. After any sign-in the guest-merge prompt appears (3.2); the account's stored language is adopted (app restarts if it differs).

## 3. Users, accounts and permissions

### 3.1 Permissions

| Capability | Guest | Registered |
|---|---|---|
| Skill map, lessons, all item formats, execution player | Yes | Yes |
| Review, daily challenge, revision, jump test | Yes (on the device) | Yes (synced to the server) |
| XP, level, streak, mastery | On the device | On the server |
| `CODE_WRITE` judging | Yes (needs network) | Yes |
| Language, reminder, weekly goal, sound | Yes | Yes |
| Play tab (ranked, ghost, rooms, duels) | No: sign-in screen | Yes |
| Friends, search, other profiles, privacy, block, report | No | Yes |
| League, server achievements, game history | No | Yes |
| Vote on or report an item | No | Yes |
| "Explain my mistake" (AI, 4.8) | No | Yes, behind a flag, 10 a day |
| Reset all progress | Yes (Settings) | No; delete the account instead |

### 3.2 Guest progress and merge

Guest state lives in AsyncStorage. After any sign-in or sign-up method the app offers to bring the device history ("n items and a k-day streak") into the account; the learner may decline ("Start fresh", confirmed; Android back only closes the prompt). `POST /progress/guest-merge` receives only attempts, finished lessons and the weekly goal, never an XP number; the server rejudges every answer (`CODE_WRITE` included) and recomputes XP, mastery, review dates and streak.
- At most `MAX_GUEST_ATTEMPTS` = 3000 attempts per request, with its own 8 MB body limit.
- One merge per account, within `GUEST_MERGE_WINDOW_MINUTES` of a sign-in (`User.lastSignInAt`, `User.guestMergedAt`); otherwise 409.
- Merged XP does not count toward the weekly league. A guest streak counts for at most `OFFLINE_ATTEMPT_DAYS` = 7 days. Finished lessons and daily challenges count only with their own attempts.

### 3.3 Accounts

- Sign-up: email and password confirmed by a 6-digit emailed code (no user row until verified), Google, Sign in with Apple (the app signs a random nonce into the identity token and sends the raw value; the server checks the token's `nonce` claim equals its SHA-256), GitHub (flag `GITHUB_SIGN_IN_ENABLED`, needs `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`). Password reset by emailed code; "Set password" for social-only accounts; change password, username and photo.
- Usernames: `USERNAME_MIN_LEN` 2 to `USERNAME_MAX_LEN` 25 characters; control, bidi and zero-width characters refused; English banned-word filter. Passwords over bcrypt's 72 bytes are refused (`packages/user-credentials`).
- No email enumeration: signing up with an existing address looks like a normal sign-up (the owner gets a notice, a decoy pending row answers verify and resend); a social-only account gets the same reply as a wrong password.
- Sign out ends only this device's session; the app syncs queued learning first and warns if that fails; a forced sign-out is announced once.
- Account deletion (Settings): type `DELETE` plus a fresh proof, the password, or for a password-less account a 6-digit code from `POST /user/account/deletion-code`.

## 4. Learning

### 4.1 Skill map, units, lessons

Track, unit, lesson, item. 4 tracks, 28 units, 112 concepts (4 per unit, `content/concept-catalog.json`), 604 items. No timer in lessons, review, revision or the jump test.

| Track | Units | Items per unit | New items per lesson |
|---|---|---|---|
| Beginner | 8 | 24 | 6 |
| Intermediate | 8 | 24 | 6 |
| Advanced | 7 | 20 | 5 |
| Expert | 5 | 16 | 4 |

- Beginner: values and types, variables, operators and comparisons, conditionals, loops, functions, arrays, objects.
- Intermediate: array methods, objects in depth, scope and hoisting, closures, `this` and classes, errors, async basics, DOM and events (no DOM in the sandbox: prediction, ordering and concept items against a drawn tree).
- Advanced: promises in depth, event loop, prototypes and inheritance, iterators and generators, modules (executable module-pattern code, `import`/`export` only in prose), `Map`/`Set`/`WeakMap`/`Symbol`, performance and memory.
- Expert: type coercion and edge cases, `Proxy`/`Reflect`, debugging, code analysis, patterns and architecture (through code only).

**Lessons**
- A unit has 4 teaching lessons (one concept each) plus a summary lesson.
- A teaching lesson is `LESSON_SLOTS` = 8 slots: an ungraded concept card (worked example, body at most 60 words), the lesson's new items in PRIMM order (predict, trace, fill or reorder, fix or write), then review items from other concepts to fill the rest (due concepts first, then lowest mastery, then least answered; one item per concept while concepts last). Difficulty never falls between a lesson's first and last item (content rule).
- The summary lesson has no card: 8 items from the unit's own items, due then weakest concepts first.
- An item whose first attempt was wrong comes back once at the end of the lesson (not in a test).
- Lesson accuracy = first-attempt-right / answered, whole percent; one mistake never shows 100.
- States: `locked`, `available`, `inProgress`, `completed`, `mastered` (every concept of the lesson at mastery 80 or more; the summary lesson needs all four concepts). Updated as soon as a lesson ends.
- Unlocking: the first track is always open; a track opens when every unit of the previous track is completed or by a jump test (4.7); a unit opens when the previous unit of its track is completed; lessons open one after another. Completed lessons can be replayed.
- Home "Continue" opens the lesson left half-way, else the first available lesson in map order. Leaving mid-lesson saves position and attempts on every step (synced for accounts) and resumes on the same item; a lesson finished on another device clears a stale resume.
- An item that becomes `FLAGGED` or `RETIRED` mid-lesson: online it is skipped on the fresh fetch; offline the cached lesson keeps it. Earlier attempts are kept. Each attempt stores the item version it answered.
- Background layers of the map move with a gentle parallax while it scrolls.

### 4.2 Question formats

Every choice item has exactly 3 options, one right. Code: at most 12 lines of 36 characters (`CODE_MAX_LINES`, `CODE_MAX_LINE_LENGTH`).

| Format | What the learner does | In games |
|---|---|---|
| `PREDICT_OUTPUT` | Picks which of 3 outputs the code prints | Yes |
| `TRACE` | Picks the value a variable holds after a given line | No |
| `PARSONS` | Orders shuffled lines (at most 8, no distractors) into a working program; variant `ORDER_OUTPUT` orders the printed lines. Every ordering proven to give the same output is accepted | Yes |
| `FILL_BLANK` | Fills 1-3 blanks from 3-6 token chips | Yes |
| `FIX_BUG` | Taps the buggy line, then picks the replacement | Yes |
| `CODE_WRITE` | Writes an expression or short function body; judged on the server against test cases | No |
| `CONCEPT_MCQ` | Answers an understanding question anchored in a code snippet | Yes |

Game items carry `timeLimitSec` (15-45 s, default 30).

### 4.3 Answering, hints, feedback

- Two attempts per item (`MAX_ATTEMPTS_PER_ITEM`). Right: success haptic, sheet with why, optional "see it run". First wrong: the explanation of the chosen option, right answer hidden, retry. Second wrong: the answer and full explanation are revealed with the execution player; the concept is due the next day.
- Hints: 3 per item, on request, in lessons, review and tests alike: where to look, the concept, rules out one wrong choice. Hints cost no XP; a hinted answer is not a clean first attempt (mastery). Per-format rules: `content/README.md`.
- `CODE_WRITE`: test cases decide, never text comparison. `POST /content/items/:itemId/judge` (guests allowed, 20 per minute per IP, at most 4 judges at once per process; 503 "code checker is busy" and the app says so). Messages for timeout ("The code ran too long. Check the stopping condition."), syntax error, runtime error, first failing test. Sandbox limits: 10.8.
- Item feedback (accounts): vote or report; reports can flag an item out of lessons and games (7.7).

### 4.4 Execution player

Shows what the computer does per line: code with the current line marked, variables table, output strip; for async code the call stack and microtask and macrotask queues. Previous, next, auto-play at 3 speeds (1,400, 800, 400 ms per step). The trace is generated once by the content pipeline, at most 60 steps (`TRACE_MAX_STEPS`); no code runs on the device. Reduce Motion: steps change instantly. Code, variables and output stay left-to-right in Hebrew.

### 4.5 XP, level, streak, goals

| Action | XP (`XP_REWARDS`) |
|---|---|
| Item right on first attempt (once per item, ever) | 10 |
| Item right on second attempt (once per item, ever) | 5 |
| Lesson completed (first time) | 20 |
| Lesson with no mistake (first time) | +10 |
| Review answer right (once per due concept per cycle) | 5 |
| Daily challenge (once a day; its items pay nothing) | 30 |
| Multiplayer game: participation / win | 10 / +20 |
| Wrong answers, jump-test answers | 0 |

- Level `n` needs `50 x n x (n+1) / 2` XP in total (level 2 at 150, level 10 at 2,750).
- An item pays once; re-solving pays only through review. A review answer pays only when its concept was due before the answer and the answer moves its review date.
- Streak: one qualifying action per calendar day extends it: a right answer (not in a jump test; review counts), a finished lesson, a finished daily challenge. Games do not count. A freeze is earned at every 7th consecutive day (`STREAK_DAYS_PER_FREEZE`), at most 2 held (`MAX_STREAK_FREEZES`); a held freeze covers a missed day automatically; a gap longer than the held freezes ends the streak. Best streak is never lowered.
- Weekly goal: 3, 5 or 7 practice days (`WEEKLY_GOAL_DAYS_CHOICES`), set in onboarding and Settings (`PATCH /user/preferences`); Home shows the week. A guest's goal lives on the device and is sent with sign-up and the guest merge; an account's lives in `User.weeklyGoalDays`.
- Daily goal: 1 lesson a day (`dailyGoalLessons`, no setting); it only decides whether today's reminder is sent.
- Three separate measures: XP and level (activity), mastery per concept (understanding), duel rating (Play).
- Server integrity: `/progress/attempts` and the guest merge re-judge every answer with the shared checker (`checkItemAnswer`; the sandbox for `CODE_WRITE`, at most 50 code answers per request); the device's `correct` is ignored. The "no mistakes" bonus needs the server's verdict on every attempt of that play of the lesson, including attempts stored in earlier batches. XP, mastery, review dates and streak are recomputed with `packages/learning-logic` and `packages/streak-logic`. `User` is the only store of XP and streak.
- Dates: a batch date must be within one day of the server's. Each attempt counts on its own device day when that day matches its answer time within a day and the answer is at most 7 days old (`trustedAttemptDate`); a date before the last activity never rewinds the streak.
- Offline: cached lessons work; XP is computed at sync; the queue syncs on foreground and reconnect in capped requests; a rejected request stays queued and is shown on Home. Two devices: attempts merge by unique id. Signing out syncs first and warns when that fails. Unreadable stored state is retried and copied to a backup row before it is overwritten.

### 4.6 Mastery and review (SM-2)

- Mastery: 0-100 per concept = clean first attempts (right at once, no hint) over the last 10 different items; fewer than 5 items scale the score down; 80 or more is mastered.
- Review is per concept, not per item, so the learner meets a different item. SM-2: ease starts 2.5 (minimum 1.3); intervals 1 day, 6 days, then interval x ease, capped at 365 days. Quality: wrong 1, right on second attempt 2, right with hint 4, right clean 5. Below 3 is a failed recall: the concept restarts and is due the next day. The date moves when a first visit ends (right or reveal).
- Home shows a Review card only when concepts are due. A review session is 8 items from due concepts, one per concept first.

### 4.7 Daily challenge, revision, jump test

- Daily challenge: 5 items from finished lessons (a newcomer gets items from the first two lessons), picked by hashing the date so they stay the same all day. One attempt per item, no timer. Pays 30 XP once a day and counts for the streak. Result is a right/wrong grid that hides the questions, shareable as an image; the last 31 results are kept. The server accepts only today's challenge, with its own attempts.
- Revision: from the map pick one or more units and a length of 10 or 20; one mixed session, weakest concepts first, including unfinished units. Items pay their one-time XP if never paid.
- Jump test: every track after Beginner has a card on the map. 10 items: the first item of each teaching lesson of the previous track, unit by unit in turn. One attempt per item; 8 of 10 right at the first attempt opens that track and every track before it. Pays no XP; does not change mastery, review or streak. For accounts the server decides from attempts of the last 24 hours.

### 4.8 Explain my mistake (AI)

- Always on, no AI: the 3 hints and the per-option explanations.
- Live AI, only on a wrong `CODE_WRITE` answer, for accounts, behind `AI_EXPLAIN_ENABLED` (`app.aiExplain.enabled`, default off) plus primary and secondary OpenAI-compatible providers (base URL, key, model); the secondary is tried when the primary fails; 8 s timeout. Only the item prompt, reference solution and learner code are sent. The first use on a device asks for permission to send the code to an outside AI service (App Store guideline 5.1.2(i)); a refusal sends nothing. The mascot shows `think` while waiting.
- Reply: at most 80 words (`EXPLANATION_MAX_WORDS`), in the UI language; dropped if it contains the reference solution or any reference line of 10 or more characters (whitespace-normalised). Limit 10 per user per day (`EXPLANATIONS_PER_DAY`), answered as `{explanation: null}`.
- Silent fallback: flag off, no provider, quota, error, timeout or failed check shows nothing extra.
- The button shows only when `GET /content/map` reports `explainMistakeAvailable`. Mastery, review and jump tests never call a model.

## 5. Retention, profile and social

Accounts only unless stated; guests get the local reminder and the Save-your-progress card.

### 5.1 Achievements

25 badges in 5 groups (`packages/learning-logic/src/achievements.ts`). Earned ones show in colour, the rest as silhouettes with their rule (`GET /api/user/achievements`). Learning badges are computed from progress; competition and social badges are recorded by the server (only ever added) when a game ends or a Friend Streak is seen to reach 14.

| Group | Badges and rule |
|---|---|
| Mastery (10) | 1 / 5 / 15 units mastered (every concept the unit teaches mastered); 10 / 25 / 50 concepts mastered; each of the 4 tracks completed (every lesson finished) |
| Persistence (5) | Best streak 7 / 30 / 100 days; 7 / 30 daily challenges completed |
| Competition (4) | 10 / 50 ranked wins (outright first place, not shared); reaching Rapids tier (only once placed); winning a room of 4 outright |
| Social (1) | A Friend Streak of 14 days |
| Rare (5) | Passed a jump test; 10 / 50 flawless lessons; a flawless lesson in every unit of one track; every track completed |

Each badge can be shared as a card (5.8).

### 5.2 Reminders and push

- **Local reminder** (guests too): 19:00 for each of the next 7 days, rescheduled when the app opens or a lesson ends; none today once the daily goal is met. On/off in Settings. The OS permission is asked when the first reminder is scheduled, after onboarding, never at cold launch.
- **Server push** is off unless `PUSH_ENABLED` is set (backend and `io/`). The app registers its Expo push token, platform and time zone (`POST /api/push/tokens`) once signed in with OS permission granted. `GET/PATCH /api/push/settings` toggles four kinds in Settings: game invitations, friend requests, streak at risk, league results (all default on). Tokens are deleted on sign-out (that device) and when all sessions are revoked.
- `@project/push-notifications` sends through Expo in batches of 100, reads receipts after 15 minutes and forgets devices Expo reports as unregistered.

| Event | When | Kind switch | Tap opens |
|---|---|---|---|
| Game invitation (duel or room) | Recipient is not connected to `/play` | game invitations | play |
| Friend request received / accepted | On delivery (a silently suppressed request never notifies) | friend requests | friends / the new friend's profile |
| Streak at risk, else longest Friend Streak at risk (only if the learner has not practised today) | 21:00 learner time | streak at risk | home / friends |
| Last week's league place | Monday 10:00 | league results | league |

Rules: nothing from 22:00 to 08:00 on the learner's clock (device time zone; UTC if unknown); nothing about a user either side blocked; at most one retention push per day (streak, Friend Streak, league), claimed atomically before sending; text in the learner's stored language. The retention job ticks every 15 minutes. In-app, an invitation shows as a banner on any tab and in the Play tab's invitations.

### 5.3 Profile

- **Own profile (Profile tab):** avatar, username, GitHub login if linked; XP and level; duel rating and tier ("n ranked games to go" during placement); current and best streak with freezes; badge summary; 12-week activity map (one cell per practice day); per-track progress; three strongest and three weakest concepts (owner only); game record with the last 10 games. Settings sit behind the gear; Friends button opens the friends screen. A guest sees the Save-your-progress card instead.
- **Another learner's profile:** username, avatar, level, rating (only after placement), bio and GitHub login if shown by their privacy (5.4). Actions: add friend / pending / remove friend, invite to duel (friends), block, report. Friend Streak is switched on the friends screen.
- **Account deletion:** friendships, blocks, identities, push tokens deleted; the deleted participant of a past game becomes anonymous (`MatchParticipant.userId` null) and the game stays for the others. A game in progress finishes and the result is saved.
- Username change keeps the friend code; old profile links stop working.

### 5.4 Privacy, block, report

| Setting (Settings > Privacy) | Options (default first) |
|---|---|
| Profile visibility | Everyone / friends only / nobody |
| Friend requests | Everyone / only people with my code |
| Appear in search | Yes / no |
| Online status | To friends / to nobody |
| Game invitations | Friends / nobody |
| README badge | Off / on |

- A profile the viewer may not see shows only username and avatar (level, rating, bio, GitHub withheld). "Nobody" additionally hides the user from search, profile lookup and recent opponents; it still shows username and avatar where a friendship or request links the two.
- One function (`publicUsers.ts`) filters every route that returns another user, by privacy and block. No response about another user contains an email.
- **Block** (either direction) hides the pair completely: ends friendship and requests in one transaction; no profile view, search, request, invitation, room entry or matchmaking; open invitations across the block are hidden and refused when answered. Blocking mid-game applies from the next game. Settings > Privacy > Blocked users lists blocked users with Unblock (`GET/POST /api/social/blocks`, `DELETE /api/social/blocks/:userId`); unblocking does not restore the friendship.
- **Report** (`POST /api/social/reports`): target USERNAME, AVATAR, BIO or BEHAVIOUR plus a 3-500 character reason; stored in the `Report` table for manual review; no moderation tool.
- Usernames are checked against an English banned-word list and for control, bidi and zero-width characters on register and change (`packages/user-credentials`). No free chat; in-game communication is 6 preset reactions.

### 5.5 Friends and Friend Streak

- Each user has a fixed 8-character friend code (survives username change), shown with a `platyko.com/f/<code>` link and QR. Search by username prefix: 3+ characters, up to 20 results, never hidden, non-searchable or blocking users. "Played recently" lists opponents of the last 10 games.
- Requests: send (by username or code), accept, decline, cancel. Decline is silent: the sender is not told, and a new request within 30 days is answered "sent" but not delivered. If two users request each other, the second accepts the first. Limits: 20 pending outgoing requests, 200 friends per side. Rate limits per user: 120 social calls/min, 30 searches/min, 60 requests/hour, 20 reports/hour.
- Friends list is sorted by presence (online, in a game, offline), with an invite button for online friends.
- **Friend Streak:** switched on per friend by either side, at most 5 at once per user. Counts consecutive days on which both answered at least one item (no joint activity needed); alive through today or yesterday, otherwise 0.

### 5.6 Presence and invitations (`io/` `/play`)

- Presence is online (a `/play` connection) / in a game (match or lobby) / offline. A 3 s sweep announces only changes, to accepted friends who share status; a snapshot is sent on connect.
- Invitations go only between accepted friends, when the recipient's policy is Friends and no block; every refusal returns the same `cannot-invite`, and the check repeats when answered. A duel invitation is a 5-round unrated friends game on the inviter's track, expires after 60 s, one open per sender (a new one cancels the old), and needs both sides free (`friend-busy`, `in-another-game`). A room invitation lasts 10 minutes and joins the sender's lobby. Accepting leaves the ranked queue and withdraws own duel invitations. The inbox lists open invitations, newest first.
- Online recipient: socket event. Offline recipient: push (5.2).

### 5.7 Weekly league

Monday to Sunday by the learner's calendar day. The first XP of the week (lesson or game) enrols the learner in a group of up to 30 among learners in the same activity band by last week's XP (under 150, under 600, under 1,500, or more); a full group opens another. Standings rank by weekly XP, ties share a rank; blocked and hidden users are left out of the viewer's list but still count in ranks. Home shows the league card (states: left, waiting for first XP, active). No promotion or relegation. Settings leaves or rejoins (`PUT /api/league/membership`): leaving removes the learner from this week's group at once; rejoining enrols with the next XP.

### 5.8 Share cards

A 1080 x 1350 PNG drawn on device with Skia (logo, headline and line in the UI language, daily-challenge squares as right/wrong only, `platyko.com`) and shared via the system sheet: daily challenge result, game result, a badge. Android, and any drawing failure, share the same content as text. Friend and room codes share as text.

### 5.9 GitHub and README badge

- **GitHub** is off unless `GITHUB_SIGN_IN_ENABLED`, `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` are set (the button and setting are hidden). Sign in, link to an existing account (`POST /api/user/github`), show the login on the profile, disconnect (`DELETE /api/user/github`: removes the identity and GitHub data; refused when it is the only sign-in). One GitHub account links to one Platyko account.
- Scopes `read:user` and `user:email`. The app uses PKCE and holds no secret; the server exchanges the code, reads `/user` and `/user/emails`, accepts only a primary verified address, and stores no GitHub token.
- **README badge:** when on, `GET /api/badge/<username>.svg` returns an English SVG with username, track of the latest finished lesson (Beginner before the first), tier (after placement) and current streak; otherwise 404, same as an unknown name. Cached 1 hour; 60 requests/min.

## 6. Multiplayer

Accounts only. One engine (`packages/match-engine`, `io/src/socket/play`, namespace `/play`) runs every mode with 2-4 players. The server owns the clock, checks answers, and reveals the right answer only at round end (`round:end`). Each player sees the options in their own order. Games live in memory; results are saved by `persistMatch.ts` when a game ends.

### 6.1 Modes

| | Ranked duel | Friends duel | Private room | Ghost practice |
|---|---|---|---|---|
| Players | 2 | 2 | 2-4 | 1 + a recording |
| Entry | Matchmaking queue | Invitation to an accepted friend | Code, link or invitation | Offer after 25 s in the ranked queue |
| Rounds | 5 | 5 | 5, 7 or 10 (host) | As recorded |
| Track | Chosen on the Play tab | Inviter's | Host's | The queue's |
| Variant | Classic | Classic | Host's (6.8) | Classic |
| Rated | Glicko-2 | No | No | No |
| XP | Yes | Yes, daily cap | Yes, daily cap | Participation only, daily cap |

- A game whose track holds too few items for its rounds is refused (`pool-too-small`) at room create and start, queue join, duel invite and ghost. `play:pools` gives the app the pool size per track and variant; the app offers only variants and round counts the track can fill.
- Items: `duelEligible` items of the track (LIVE, plus DRAFT when `content.serveDrafts` is set), random order, items seen in each player's last 20 games last (used only when the pool runs short).
- One active game per user: entering a room or game leaves the ranked queue and withdraws the user's own duel invitations; a second game is refused ("You are already in a game or a room").

### 6.2 Round rules and scoring

| Rule | Value |
|---|---|
| Countdown | 3 s, one absolute server `startsAt`; the app counts to it on its monotonic clock |
| Round timer | the item's `timeLimitSec` (default 30 s); Output Race 15 s, Reverse 45 s |
| Attempts | 2 per round; a round ends when everyone still in has answered or the timer runs out |
| Points | right: `round(1000 x (1 - share / 2))`, `share = counted time / timer` clamped 0-1 (1,000 instant, 500 at the buzzer); second attempt: half; wrong, none or late: 0 |
| Counted time | server time since the round started minus half the player's ping (credit capped at 250 ms), never below 0; the client's own time is never used |
| Ping | server sends `play:ping` on every connection (at once, then every 5 s), times the echo (2 s timeout); player's ping = median of the last 5 round trips, capped at 500 ms; read for every seat at game start |
| Between rounds | 3.5 s; a sheet shows the answer, own time and points, standings; during a round only who has answered is shown, never whether right |
| Places | points, then right answers, then less total time on right answers; still equal = shared place; leavers rank after everyone |
| Reactions | 6 presets (wave, nice, wow, think, oops, gg), 1 per 2 s, sent to every human in the game |

- An answer is acknowledged and idempotent per attempt, resent after a reconnect; a missing ack clears the spinner with a notice. An answer after the timer or a third attempt is rejected.
- A deadline that looks already past on arrival (phone clock ahead) counts as a full round.
- The "How scoring works" screen computes its examples with the engine's own `pointsForAnswer`.

### 6.3 Ranked duel

- Glicko-2 for two-player ranked games only: start 1500, deviation 350, volatility 0.06, tau 0.5. Score 1 win, 0.5 draw, 0 loss by place; a draw (equal place, e.g. nobody scored) is a valid result.
- Placement: the rating is hidden until 5 rated games (`PLACEMENT_GAMES`); the same window applies to placement players.
- Tiers by rating: Stream < 1300, Creek 1300, River 1450, Rapids 1600, Delta 1750, Ocean 1900.
- Matching (checked every 1 s): same track, no block either way, rating gap within a window of 100 that widens by 50 every 5 s waited; the gap must fit both players' windows. Each waiting player gets `queue:status` (wait time, ghost offered).
- Limits: the same two players are rated at most 3 times per 24 h (further games are saved unrated). A game with a deleted account is unrated.
- Leaving a rated game ranks the leaver last (a loss). From the 3rd ranked game left within 24 h the queue answers `cooldown` for 5 min after the latest leave, doubling with each further leave.

### 6.4 Ghost practice

After 25 s in the ranked queue the app offers a game against the latest real ranked game on that track by another player who did not leave: same items, that player's recorded answers and times. Labelled "Practice against a recording of {name}". Unrated, not a win or loss (wins exclude GHOST), participation XP only. Refused if no recording exists or any recorded item is gone.

### 6.5 Friends duel

Invite an accepted friend who allows game invitations (`gameInvitePolicy` FRIENDS) with no block either way, from their profile, the friends list or the results screen. 1 v 1, 5 rounds, the inviter's track. One open duel invitation per sender; it expires after 60 s; both must be online and not in a game. Decline and expiry look the same to the inviter.

### 6.6 Private room and lobby

- Create with track, variant, 5/7/10 rounds, 2-4 players.
- Code: 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0, O, 1, I, L), random from a cryptographic source on the server, unique among active rooms, shown left-to-right. Link `https://platyko.com/r/<code>` opens the lobby (app scheme works; the web link needs the verified-domain config). 10 wrong codes in 10 minutes lock joining and peeking for a while.
- Lobby: players with host mark and Ready; the host starts with at least 2 players, all ready; the host can remove a player (who cannot rejoin); if the host leaves the longest-present player becomes host; an idle lobby closes after 10 min; a disconnected member keeps the seat 15 s; the host's leaving mid-game changes nothing. Friends can be invited into the room (invitation valid 10 min).
- Start: one `startsAt` 3 s ahead; standings after every round.
- End: podium of the top 3, full table, "Play again" / "Back to lobby": the same room reopens, nobody ready, for those who stayed (host stays host if present).

### 6.7 Disconnect, reconnect, leaving

| Situation | Behaviour |
|---|---|
| Disconnect mid-game (including countdown) | 20 s grace; the game and timers do not pause |
| Return within grace | Server resends full state (round, item, time left, scores, attempts left, the answer result); a missed round scores 0 |
| No return, or deliberate leave (app confirms) | Marked left, ranked last, game continues; ends when fewer than 2 players (or no human) remain; everyone left: the game ends and is saved as played |
| Lobby disconnect | Removed after 15 s |
| Several sockets per user | All receive the game; disconnect handling runs only when the last closes; an old grace timer is cleared first; at most 5 sockets per user |
| Game ended during a drop | `play:sync` carries the last finished game (kept 10 min) so the app shows its real result; a player removed after grace is told so |
| App in background | 5 s counts as disconnect; return opens a fresh socket |
| io restart or crash | Games end, no rating effect; every connection gets `play:sync`, the app drops what the server lost, says so, and rejoins a queue it was in. Failing handlers and timers are logged, never fatal; the request is answered `unavailable` |

State sent on reconnect is the source of truth (Socket.IO connection-state recovery is only an optimisation).

### 6.8 Variants

| Variant | Items | Rule |
|---|---|---|
| Classic | Mixed duel-eligible items | Item's own timer |
| Bug Hunt | `FIX_BUG` | Everyone sees the same buggy code; only the buggy line is judged; fastest scores most |
| Output Race | `PREDICT_OUTPUT` | 15 s each |
| Reverse | `CODE_WRITE` items with `reverseTestIndex` | See the call and its result, pick which of three functions produces it; 45 s, two tries |

Reverse rounds are derived by the seed, never hand-written (the precheck rejects a hand-written `REVERSE` item): a test of the reference solution that two wrong solutions fail, stored in `Item.reverseTestIndex` and `Item.reverseWrongSolutions`. Variants apply to private rooms only; ranked, friends and ghost are Classic.

### 6.9 Anti-cheat and sync

| Threat | Measure |
|---|---|
| Reading the answer off the network | Answer sent only at round end; rounds carry an opaque round token, never the item id |
| Faked time | Server-measured time only; the ping is the server's own measurement |
| Memorising questions | Unseen-first item choice; options shuffled per player on the server |
| Answering too fast | A right answer under 400 ms stores a `too-fast` anti-cheat flag (no review tool) |
| XP farming between accounts | Unrated games pay XP for 5 games per rolling day; a pair is rated at most 3 times per day |
| Expired or revoked session | Token expiry and `tokenVersion` checked on connect; every socket re-checked every 15 s and at queue join, room create/join, invite accept and game start; revoked or deleted users are disconnected. The app renews an expired token before the handshake |
| Event flooding | 150 ms minimum interval per event per socket, payloads type-checked and size-limited, malformed input ignored, 5 sockets per user |
| Outside help | Not preventable; short timers and code-reading items reduce it |

All players get the same item in the same emit; the app shows time left from the server's timestamps.

### 6.10 Game XP and the Play tab

- XP: 10 for taking part, +20 for first place with points above 0 (not ghost, not leavers; leavers get 0). Unrated games pay for at most 5 games a day (counting games that already paid). A game nobody scored in is a draw paying participation only. Game XP counts toward the weekly league, not the streak.
- Saving can fail: players still get standings, without rewards.
- The Play tab is one component that shows what the server says the player is in (results, game, lobby, queue, waiting invitation, start), so a relaunch lands on the right screen; a started game opens the Play tab unless a lesson is open; the tab bar hides during a game. A round shows the lesson's answer inputs through a redacted item. The profile shows the last 10 games; no replay.

## 7. Content: the question bank

One bank of original JavaScript items serves lessons, review, the daily challenge, jump tests and multiplayer. Items are authored in English. A unit's learner-facing text (titles, concept cards, prompts, hints, explanations, option feedback, and option text of `CONCEPT_MCQ` items only) can be translated in `content/locales/he/<unit>.json`; the seed stores a translation only for the item version it was written for, and the API serves it in the `Accept-Language` language, falling back to English. Authoring rules, per-format rules, lesson recipes, difficulty rules and the execution model live in `content/README.md` and are not repeated here.

### 7.1 Layout and size

| Path | Content |
|---|---|
| `content/units/<track>/<nn>-<unit>.json` | One `UnitFile`: concepts (with prerequisites), misconceptions, source ledger, four lessons (concept card + item ids), items |
| `content/concept-catalog.json` | The four concepts of every unit and their prerequisites |
| `content/constructs.json` | Language construct to the unit that teaches it (Gate D construct scan) |
| `content/generated/traces/<unit>.json` | Execution traces of items and concept cards; generated, never edited |
| `content/verification/runs/<runId>.json` | One run log per full pass (committed); `prompts/` holds the agent prompts; `work/` and `.cache/` are not committed |

| Track | Units | Items per unit | Items |
|---|---|---|---|
| Beginner | 8 | 24 | 192 |
| Intermediate | 8 | 24 | 192 |
| Advanced | 7 | 20 | 140 |
| Expert | 5 | 16 | 80 |
| Total | 28 | | 604 (386 duel-eligible) |

By format: 144 `PREDICT_OUTPUT`, 96 `CONCEPT_MCQ`, 82 `CODE_WRITE`, 80 `FIX_BUG`, 78 `FILL_BLANK`, 64 `TRACE`, 60 `PARSONS`. 112 concept cards (one per lesson). Each lesson also gets review items to fill 8 slots; the fifth, summary lesson is built by the app.

### 7.2 Item structure

Types: `packages/content-model` (`AuthoredItem`, `Item`, `UnitFile`); validated by Zod in `tools/content/src/schema`.

| Field | Meaning |
|---|---|
| `id` | `<beg\|int\|adv\|exp>.<unit>.<concept-slug>.<format-slug>-NN`, frozen once committed |
| `concept`, `prerequisites` | Concept id and the other concepts the item may rely on |
| `format` | `PREDICT_OUTPUT`, `TRACE`, `PARSONS`, `FILL_BLANK`, `FIX_BUG`, `CODE_WRITE`, `CONCEPT_MCQ` |
| `variant` | `ORDER_OUTPUT` (Parsons over printed lines, authored) or `REVERSE` (game round derived from a `CODE_WRITE` item, never authored) |
| `difficulty` | 1-5 |
| `prompt`, `code` | `code` is an array of lines: at most 12 lines of 36 characters (`PARSONS` at most 8 lines); `FILL_BLANK` marks blanks with `___` |
| `dom` | Optional drawn DOM tree the snippet runs against (DOM and events unit) |
| `options` | Exactly 3, exactly one correct; each has `feedback`; a wrong option may name a unit `misconception` |
| `solution` | `expectedOutput` (all formats but `CODE_WRITE`); `lineOrder`, `acceptedOrders` (`PARSONS`); `blanks` (`FILL_BLANK`); `bugLine` (`FIX_BUG`); `probe {variable, afterLine, visit}` (`TRACE`); `entry`, `tests`, `reference`, `wrongSolutions` (`CODE_WRITE`) |
| `explanation`, `hints` | Explanation, and exactly three hints (pointer, concept, narrowing) |
| `reference` | `{title, url, source: "MDN" \| "ECMA-262"}` |
| `duelEligible`, `timeLimitSec` | Eligible formats: `PREDICT_OUTPUT`, `PARSONS`, `FILL_BLANK`, `FIX_BUG`, `CONCEPT_MCQ`; limit 15-45 s |
| `author`, `version`, `retired` | Author agent id; version changes with content; `retired` keeps the item in the file but never `LIVE` |

Attached by tooling and the seed, not authored: `track`, `unit`, `trace` (generated by executing the item; at most 60 steps), `status`, `provenance` (author, version, originality `PASS`/`FAIL` with `maxSimilarity` and `checkedAt`, `verificationRunId`).

### 7.3 Storage and lifecycle

- Items are JSON files in the repository, loaded into Postgres by the seed (`npm --prefix backend run prisma:seed`, `backend/prisma/seed/content/seedContent.ts`; in production the `seed` compose job built from `tools/content/seed.Dockerfile`). The seed upserts `ContentUnit` and `Item` (full item as `payload`, plus `provenance`, format, difficulty, `duelEligible`, lesson, order) and a single `ContentBank` row (bank hash, release run id, load time).
- Status: `DRAFT`, `LIVE`, `FLAGGED`, `RETIRED`. The seed sets `RETIRED` for `retired` items and for items no longer in the files (never deleted, so history resolves); `FLAGGED` stays flagged while the stored version is unchanged; otherwise `LIVE` when a release run exists, else `DRAFT`.
- Production serves only `LIVE`; config `content.serveDrafts` adds `DRAFT` (`backend/src/services/content/contentCatalog.ts`; the game server reads the same pool).
- A flagged item returns only as a new version loaded under a release run. Old attempts stay tied to the old version and are excluded from the new version's analysis.
- Seed also computes, per `CODE_WRITE` item, the Reverse-round choice (`reverseTestIndex`, `reverseWrongSolutions`) in the sandbox that judges learners.

### 7.4 Verification pipeline

CLI: `tools/content` (`npm run content:verify` = `verify`; other commands via `npm run --prefix tools/content cli -- <command>`). Flags: `--unit`, `--offline` (skip links, use cached sources), `--precheck-only`, `--write-traces`, `--complete` (also require all 28 units and at least 200 duel-eligible items).

| Gate | Nature | Checks |
|---|---|---|
| Pre-check | Mechanical | Schema and size limits (three hints, reference, prose lengths); concept catalog; banned constructs (`Math.random`, `Date`, `Intl`, `toLocale*`, `localeCompare`, error-message text, `process`, `require`, `import`/`export`, `eval`, `new Function`, `with`, labels, `debugger`, non-`log` console methods, timers less than 100 ms apart); duplicates across the bank (code by normalised hash, prompts by word 5-gram containment, limit 0.6); source-ledger and originality check (7.6); reference URL answers 200 |
| Gate A: execution | Mechanical | Every snippet runs and the result decides: output equals the stated answer; exactly one option correct; distractors differ from the output or traced value; `PARSONS`: every ordering is executed and each ordering that works must be in `acceptedOrders`; `FILL_BLANK`: accepted fills work, others do not; `FIX_BUG`: buggy code fails, stated fix works, distractor fixes fail; `CODE_WRITE`: reference passes all tests, every wrong solution fails; `TRACE`: probe is reached. Traces are generated from this execution; a stale trace file is a finding |
| Gate B: logic | Mechanical comparison | A blind solver agent gets the item without answer, correct flag or explanation; its derived output and values are compared with Gate A |
| Gate C: clarity | Independent review | Reviewer agent (no authoring reasoning, no solver output): ambiguity, several defensible answers, trick wording, engine-specific behaviour, misleading explanation or option feedback, hints that give away or mislead |
| Gate D: fit | Review + scan | Reviewer agent: unit, difficulty, declared prerequisites; the construct scan flags constructs taught outside the prerequisites (`content/constructs.json`) |

- Execution: items run in `node:vm` inside a worker pool with a wall-clock limit, virtual timers, the engine's own microtasks and canonical console output (`tools/content/src/execute`). `CODE_WRITE` is judged by `packages/code-sandbox` (`isolated-vm`, 32 MB, 100 ms for expressions, 250 ms for function bodies; `Date`, `Intl`, `eval`, `Math.random` removed). The same judge grades learners and runs in the seed.
- Gates B, C, D run as fresh agents on exported item files with the prompts in `content/verification/prompts/`; outputs are files compared by the CLI.

### 7.5 Passes, severity and release

Pass commands: `pass start [--complete]` (pre-check, Gate A, traces, export of B/C/D inputs to `content/verification/work/<runId>/`), `pass confirm <runId>`, `pass finish <runId> --solver --clarity --fit [--confirmer]` (ingests outputs, writes the run log; refuses if the bank changed since start), `pass resolve <runId> <file>` (records how findings were fixed), `status` (exit 1 when not releasable).

- **Run log:** run id, start/end, pass number, `consecutiveCleanPasses`, `clean`, `completeBank`, bank hash, item count, agent and model per gate, per-item gate results, per-item originality, findings (gate, check, item, message, severity, confirmation, resolution).
- **Bank hash:** sha256 over every unit file, every generated trace and `constructs.json`, canonical JSON in sorted path order. Any edit to any item changes it.
- **Confirmation:** each Gate C/D claim goes to a confirmer agent (`prompts/confirmer.md`) that sees the claim and the reviewer's input, not its severity, and tries to refute it. A claim counts unless the confirmer rejects it; no valid verdict counts as BLOCKING. Pre-check, Gate A, Gate B findings and malformed reviewer output always count and are BLOCKING.
- **Severity:** BLOCKING (any correctness or quality issue; the stricter of reviewer and confirmer wins; any doubt) or MINOR (wording or style only; only `bad-hint`, `inaccurate-option-feedback`, `other` may be MINOR). Run logs written before severities existed treat every finding as BLOCKING.
- **Release rule** (`releaseStatus`, `tools/content/src/runLog/runLog.ts`; owner decision 2026-12-08, replacing "three consecutive clean passes"): the bank is releasable when the latest pass ran with `--complete`, found no wrong or unsolvable answer (no pre-check, Gate A or Gate B finding), left no item unreviewed (no missing or malformed reviewer output), and every Gate C/D finding a confirmer confirmed as BLOCKING has a recorded fix (`pass resolve`). The owner's bar: no wrong answer and nothing that misleads a learner; a hint that is slightly imprecise or reveals a little does not hold the release. Fixes made after the pass are guarded by `npm run content:verify`. Counted MINOR findings are allowed and listed. `consecutiveCleanPasses` stays in the run log for information.
- **Seed:** loads items `LIVE` only when `releaseStatus` is releasable (provenance gets the run's originality record and run id); otherwise every item loads `DRAFT`. The seed prints which and why.

### 7.6 Originality

- Authoring: items are written from the unit specification, never from a source's wording or snippets; every snippet has its own identifiers, values and shape; sources inform coverage and ordering; the reference link is a pointer.
- Source ledger: each unit lists every source consulted (`url`, `retrievedAt`, `sha256`). `sources` downloads them into the uncommitted `content/.cache/`; `--update-ledger` rewrites hashes and dates. No source text is committed.
- Check (`tools/content/src/originality`): prose (prompt, explanation, hints, option feedback) is compared by word 6-gram containment against the cached sources, per text of at least 12 words and over the item's prose as a whole; code is compared as normalised tokens by 8-gram containment, for snippets of at least 12 tokens. `FAIL` at prose similarity >= 0.25 or code similarity >= 0.5; the result and highest score are stored per item in the run log and provenance. Thresholds were calibrated on known-original and known-copied samples (`checkOriginality.test.ts`).
- Limits: compares only against ledger sources and the bank (duplicates check); short language facts such as `typeof null` are not flagged.

### 7.7 Post-launch feedback and analysis

- **Feedback** (`backend/src/services/content/itemFeedback.ts`): per learner and item, a vote (+1/-1) and a report with reason `WRONG_ANSWER`, `UNCLEAR`, `TYPO` or `OTHER`. A learner may report at most 10 other items per day.
- **Automatic flag:** 5 reports within 7 days from different learners who answered the item and whose accounts are older than 3 days set a `LIVE` item to `FLAGGED` at once (out of lessons and the game pool, `flaggedAt` stored) and log an alert.
- **Item analysis** (`backend/src/services/content/itemAnalysis.ts`, `packages/learning-logic/src/itemAnalysis.ts`): one minute after the backend starts and then daily, items with at least 100 first answers on the current version get a difficulty index (flagged below 0.2 or above 0.95), a discrimination index (top vs bottom 27% of learners by share of right first answers; flagged at or below 0.2) and a weak-distractor flag (a wrong option picked by under 5%). Results are stored in `ItemAnalysis`; they never change an item's status.

## 8. Design system

Dark only ("the river at night": navy water, orange primary, yellow XP, cyan for special moments); `app.json` sets `userInterfaceStyle: dark`. All values live in `mobile/src/theme/tokens.ts`; a lint rule rejects colour literals and lettered JSX text elsewhere.

### 8.1 Colours
| Token | Value | Use |
|---|---|---|
| `bg.base` / `surface` / `raised` / `code` / `deep` | `#080930` / `#12143F` / `#1B1E55` / `#0B0C2A` / `#04051C` | Background / cards / sheets / code area / far gradient stop |
| `brand.primary` (deep) | `#FF8A3D` (`#C4571A`) | Primary button, emphasis |
| `brand.js` (deep) | `#F7DF1E` (`#B8A30B`) | XP, stars |
| `brand.glow` (deep) | `#21E6F5` (`#0FA3AE`) | Glow moments, information |
| `state.success` (deep) | `#4ADE80` (`#1E8A49`) | Right answer |
| `state.danger` (deep) | `#FF4D6D` (`#B3243F`) | Wrong answer |
| `text.primary` / `secondary` / `muted` / `onBright` | `#F4F3FF` / `#B6B8DE` / `#8F92C4` / `#080930` | Text; `onBright` sits on bright fills |
- `wash` holds translucent fills (primary, js, glow, success, danger, scrim, two activity-map levels); `syntax` holds the code colours (plain, keyword, string, number, comment, operator, functionName, punctuation, lineNumber), each checked against `bg.code`; `scene` holds drawn scenery and mascot artwork colours.
- `line.subtle` / `strong` are border colours. Every text and background pair listed in `theme/tokens.test.ts` meets 4.5:1 (`theme/contrast.ts`, WCAG maths). Colour never carries meaning alone: right and wrong also carry an icon and text.

### 8.2 Typography
Rubik (UI, Latin and Hebrew) and JetBrains Mono (code, numbers), loaded through `@expo-google-fonts`.
| Variant | Font / weight | Size / line height |
|---|---|---|
| display | Rubik 800 | 34 / 40 |
| screenTitle | Rubik 800 | 28 / 34 |
| cardTitle | Rubik 700 | 20 / 26 |
| body (bodyStrong) | Rubik 500 (600) | 16 / 24 |
| label | Rubik 600 | 13 / 18 |
| button | Rubik 700 | 17 / 22 |
| code (codeSmall) | JetBrains Mono 500 | 15 / 24 (13 / 20) |
| number | JetBrains Mono 700 | 17 / 22 |

System text scaling is honoured up to `MAX_FONT_SCALE` = 1.3 (`maxFontSizeMultiplier` on `AppText` and `TextField`).

### 8.3 Spacing, radii, depth
- `space`: xs 4, sm 8, md 12, lg 16, xl 24, xxl 32, xxxl 48. `SCREEN_MARGIN` 20, `MIN_TOUCH_TARGET` 48, `TAB_BAR_CLEARANCE` 140, `LIP_HEIGHT` 4.
- `radii`: chip 8, button 14, card 20, sheet 28, pill 999. `depth`: flat, raised, floating; `glowShadow(colour)` for milestones.

`bottomSheet` is the shared style for the lesson feedback sheet and the game round-end sheet. Layout uses start and end, never left and right, so screens mirror in RTL.

### 8.4 Components
`mobile/src/components/common`: `AppText` (also `ContentText`, `LtrView`), `LipButton` (also `OutlineButton`, `TextButton`), `PressableScale`, `Surface`, `ProgressSegments`, `Screen` (with `AmbientRiver`, `ScreenHeader`), `CodeView`, `SegmentedChoice`, `StandingRow`, `TextField` (also `PasswordField`, `CodeField`), `RemoteStatus`.
States: primary button (default, pressed with the lip sinking and scale `PRESS_SCALE` 0.97, disabled, loading); option card (default, selected with orange border, correct green with tick, wrong red with a short shake, disabled); feedback sheet (correct, retry, reveal with a flipping answer card); skill-map node (locked, available and pulsing, in progress, completed, mastered with cyan glow).

### 8.5 Code on mobile
- `CodeView`: JetBrains Mono, line numbers, `bg.code`, in-house JavaScript lexer for highlighting (`tokenizeJavaScript.ts`). Always left-to-right, in both languages. `ContentText` aligns bank text by its own language (Hebrew right-to-left, English left-to-right) and sets `` `code` `` spans in the code face.
- Font size is fitted so the longest line fits without wrapping (character width 0.6 of font size, minimum 11, at most 15; bank lines are at most 36 characters); a horizontal scroll remains as fallback.
- Pinch zoom: scales every snippet from its fitted size up to 2x (`MAX_CODE_ZOOM`; a longer line then scrolls sideways); one value for the whole app, stored on the device (`codeZoom`).
- Input tiers: no keyboard for most formats (tap, drag, chips); token chips for `FILL_BLANK`; `CODE_WRITE` uses a Latin (`ascii-capable`) keyboard, no autocorrect, with a token bar (`{ } ( ) [ ] ; = => ' " . , + < > !`; for the beginner track also `return const let if for of === && ||`; up to 8 identifiers from the snippet and entry), delete, cursor moves and undo (50 steps).
- Alternative to dragging: in `PARSONS` and `ORDER_OUTPUT` the learner taps a line to move it into the answer and taps a placed line to send it back.

### 8.6 Motion, haptics, sound
- Every animation illustrates, confirms, directs attention or celebrates; one prominent animation per screen. The reveal card flips; the skill map has a three-layer parallax.
- `duration`: micro 120 ms (press, selection), transition 220 (card, sheet), emphasis 360 (right answer, value update), celebration up to 1200. Springs only where a finger is involved: settle 400 ms / damping 1, snap-back 400 / 0.8, sheet 300 / 0.8. Press and colour changes are Reanimated CSS transitions.
- Haptics (`theme/haptics.ts`): selection, light press, medium commit, success on a right answer, error on a wrong one; never the only feedback; failures ignored.
- Sound (`theme/sounds.ts`): three bundled WAV files (`correct`, `wrong`, `finish`) in `mobile/assets/sounds`, preloaded at startup with `expo-audio`, respect the silent switch, mix with other audio. A Settings switch (`SoundSetting`) turns them off, on by default, stored on the device. `feedbackForAnswer` plays haptic and sound together.

### 8.7 Accessibility and reduce motion
- Reduce Motion (`useReducedMotion`): press transitions dropped (`usePressTransition`), skill-map parallax off, node pulse and option shake skipped, execution-player value fade skipped; colour and icon changes remain; the mascot holds a still frame.
- Screen reader: role and translated label on interactive controls (code lines, blanks, chips, token-bar keys, option selected state, hint, check); the mascot is hidden from the accessibility tree; speech bubbles are announced once.
- Tap-based alternative to every drag (8.5). Touch targets at least 48 x 48.
- Animation runs on the UI thread (Reanimated); mascot loops pause when the app is not active.

### 8.8 Language and direction
English and Hebrew; Hebrew is right-to-left. Code is always left-to-right.
- Choice: first launch follows the device language (Hebrew tags `he`/`iw` give Hebrew, anything else English); switch on the welcome screen and in Settings (guests and accounts). Stored on the device (`platyko-language`) and, for registered users, on the account (adopted at sign-in via `adoptAccountLanguage`; also picks the push language).
- Direction: `languagePreference.ts` sets `I18nManager.allowRTL/forceRTL` to match the language (the app owns direction; `expo-localization` `supportsRTL` is not used). A change flushes persisted state to disk, then `reloadAppAsync()`, so lesson position, progress and sign-in survive. A mismatch at startup also reloads once. `t()` is a plain function (language fixed per launch).
- Text: all UI strings come from `packages/locales` (`en.json`, `he.json`, same keys; counted keys use `_one`/`_other` forms). A test enforces key parity, placeholders and no empty message; a missing key falls back to English at runtime. `he.json` and the question-bank translations in `content/locales/he/` are the only files allowed to hold Hebrew. Server messages are English strings mapped in `mobile/src/i18n/localizedMessage.ts`; an unknown message shows the generic one.
- Translated: UI chrome, errors, empty states, accessibility labels, achievements, push text, mascot speech. Question content is served in the learner's language where a translation exists (§7), in lessons and in games alike: the game server asks each player in the language of their account, so the two players of a duel can read the same round in different languages. Text aligns by its own script (`contentAlign`). Not translated: code, answer values, usernames, room codes, JavaScript terms.
- Bidi: interpolated text values (usernames, codes) are wrapped in first-strong isolates (U+2068 ... U+2069); numbers and links stay bare; a Hebrew message that starts with a Latin word begins with a right-to-left mark (tested); numbers with Latin units are isolated.
- In Hebrew: layout, tab order, back arrows, lists, progress bars and the skill-map flow (`I18nManager.isRTL`) mirror; text aligns to the start. Code, execution player, Parsons lines, chips, code input and code option cards stay left-to-right and left-aligned (`LtrView`); numbers, scores, timers, room codes and usernames stay left-to-right; the mascot is not mirrored.
- Edge cases: a device language other than English or Hebrew starts in English; a username in Hebrew letters is user data only; each user of a duel sees the app in their own language; buttons size to their text (no fixed widths). The native Sign in with Apple button follows the device language.

### 8.9 Empty and error states
- A screen or card that cannot load: `RemoteStatus` + `useRemoteData` show a spinner, then "could not load" with Retry; a 404 or 403 shows the screen's own not-found text when it has one.
- No friends: text about sharing your code or searching a username. Search with no results: "No one found". No review due: the Review card is not shown. Map with no content: "No lessons yet. Pull to refresh when you are online."
- No network in a lesson: continues from the cache; `CODE_WRITE` offers "Skip for now". Play without a connection: "Connecting to the game server...". Wrong or closed room code: play error `room-not-found`.

## 9. Mascot

### 9.1 Rendering
The mascot is the logo platypus (`mobile/assets/splash-icon.png`) itself, animated: one clip per state, generated from the logo image. It fills the width of its parent at the clips' 4:5 proportions, is never mirrored, and is hidden from the accessibility tree.
- Clips (`mobile/assets/mascot/clips`, animated WebP, 24 fps): one per state, plus `fall-asleep` and `wake-up` around `sleep`. Every clip starts and ends on the same frame (the logo pose, or asleep for `sleep`), so a clip changes only at its last frame and the learner never sees a cut.
- Playback (`MascotPlayer.tsx`, `useMascotClipImages.ts`): frames are decoded on the CPU with Skia `AnimatedImage` on the UI thread (Skia video crashed on iOS); only the playing clip and the next one stay open. `mascotClips.ts` holds the sequencing: `sleep` enters through `fall-asleep` and leaves through `wake-up`.
- Drawing (`MascotCanvas.tsx`): a shader keys out the clips' background (`bg.base`) and fades the frame edges; a cyan halo is drawn behind for `glow`.
- Playback stops while the app is inactive; under Reduce Motion the mascot holds a still frame (the logo, or `mobile/assets/mascot/asleep.png` for `sleep`).
- Interface: `<Mascot state />` and nothing else.

### 9.2 States
`mascotStates.ts` holds the 12 states; a new state starts when the current clip ends.
| State | Used for |
|---|---|
| `idle` | Home default; feedback sheet after a wrong answer (retry) |
| `wave` | Onboarding welcome; first Home visit of the day |
| `think` | Feedback sheet while "Explain my mistake" loads |
| `sense` | Feedback sheet after a wrong `FIX_BUG` answer (bill trembles with sparks) |
| `cheer` | Right answer; lesson summary; shared first place |
| `comfort` | Solution reveal; failed jump test |
| `dive` | Opponent search (`PlayQueue`) |
| `glow` | Flawless lesson summary |
| `hide` | Home in the evening (18:00 on) when the streak is at risk; onboarding reminder step |
| `sleep` | Home from 23:00 to 05:00 |
| `victory` | Game won (alone in first place); jump test passed |
| `defeat` | Game lost |

Home state is chosen by `homeMascotState`: sleep, then hide, then wave on the first visit of the day, else idle.

### 9.3 Where it appears
- Shown: onboarding, Home (top), feedback sheet (small, corner), lesson summary, opponent search, game results.
- Never shown: while an item is being solved (apart from the feedback sheet above it), in the execution player, during a game round, in settings, forms and sign-in.
- Tone: never blames or guilt-trips; warm and a little dry.
- Speech bubbles (`SpeechBubble`): 12 lines, one per state (`mascot.say.<state>` in the locale files), at most 8 words each (a test counts them in both languages); shown 400 ms after entering the state for 4 s, then fade; tap dismisses; announced once to a screen reader. Used on Home, lesson summary and game results.

## 10. Technical architecture

### 10.1 Layers

| Layer | Path | Technology |
|---|---|---|
| Mobile app | `mobile/` | React Native 0.81, Expo 54, Redux Toolkit, React Navigation 7, Skia, Reanimated |
| HTTP API | `backend/` | Express 5, Node 22, Prisma 6, Zod, JWT (HS256); typed contract in `packages/api-contract` |
| Game server | `io/` | Socket.IO 4, namespace `/play` only |
| Database | `packages/db/` | PostgreSQL 16, multi-file Prisma schema (`prisma/models/*.prisma`), forward-only migrations (init + content translations) |
| Shared logic | `packages/` | `content-model`, `learning-logic`, `match-engine`, `xp-constants`, `streak-logic`, `api-contract`, `code-sandbox`, `locales`, `auth-jwt`, `user-credentials`, `server-kit`, `push-notifications` |
| Content | `content/`, `tools/content` | Unit JSON files, generated traces, verification CLI (`content/README.md`) |
| External | Resend, S3 | Code emails and bounce webhook; avatars (JPEG uploaded through the backend) |
| Production | `docker-compose.prod.yml`, `infra/` | See 10.9 |

### 10.2 Auth and tokens

- JWT HS256. Access token 15 min, refresh token 30 days. Tokens carry only the user id and `tokenVersion` (no email).
- Refresh tokens are stored hashed and rotated on every use. Reusing a spent token revokes every session (a short grace covers a lost reply). Of two concurrent refreshes with one token, one succeeds and the copy gets 409.
- Logout deletes only this device's refresh-token family. `User.tokenVersion` is bumped on password change, reset and deletion, which kills all tokens; the game server re-checks it (6.9).
- Device storage: `expo-secure-store` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`). Tokens and the email never enter the persisted Redux snapshot.
- Email codes: 6 digits, hashed, 10 min, 5 tries, 60 s resend cooldown (sign-up, password reset, account deletion for accounts without a password).
- Google, Apple and GitHub identities are verified on the server and stored in `AuthIdentity`.

### 10.3 Progress model

- `User` holds XP, level, streak (current, best, freezes), language, privacy settings, Glicko-2 rating, deviation and volatility, `timeZone`, push switches. Attempts, completions, mastery, practice days and challenge results live in their own tables.
- The app checks lesson answers locally for instant and offline feedback; the server re-judges every attempt and computes XP, mastery and streak from its own verdict (4.5). Client XP is never accepted.
- Attempts carry a client idempotency id (`expo-crypto`) and are applied in batches in one serialisable transaction, so two devices merge by unique id. `ItemAttempt.localDate` is the day an attempt counted on.

### 10.4 Mobile app

- Four tabs: Home, Learn (skill map), Play, Profile. One lesson player serves lessons, review, daily challenge, revision and jump test.
- Redux slices: `session`, `profile`, `learning` (offline cache and sync), `play`. `GestureHandlerRootView` at the root; fonts and language applied before first render (splash held by `expo-splash-screen`, at most 5 s).
- Persisted state is split into three AsyncStorage rows (core, cached lessons, guest history; `redux/persisted-snapshot.ts`) to stay under Android's row limit; an unreadable row is retried and copied to a backup row before anything overwrites it.
- Queued learning attempts sync on foreground and on reconnect, in requests within the server's caps (`redux/learning-sync-batches.ts`); a rejected request stays queued and is shown on Home.
- The app never runs learner code (traces are precomputed). One locale package serves app and server; RTL is owned by the app, code is always LTR. Interpolated values are bidi-isolated.
- Performance: the skill map loads without item content; lessons load on demand and are cached; traces are capped at 60 steps; presence goes to friends only.

### 10.5 HTTP API

Mounted in `backend/src/app.ts`; request ids on every response, helmet, CORS from `CORS_ORIGIN`, `GET /health`.

| Router | Area |
|---|---|
| `/api/auth` | Sign-up with code, sign-in, Google, Apple, GitHub (behind flag), refresh, reset, set and change password |
| `/api/user` | Profile, username, photo, language, privacy, league opt-out, deletion (fresh proof: `DELETE` plus password, or emailed code) |
| `/api/content` | Map, lessons, items, judge for `CODE_WRITE`, item feedback, "explain my mistake" (behind `AI_EXPLAIN_ENABLED`) |
| `/api/progress` | Attempts, lesson completion, resume, guest merge, jump test, daily challenge |
| `/api/social` | Search, public profiles, friend requests, friends, blocks, reports, Friend Streaks, played recently |
| `/api/league` | Current group |
| `/api/push` | `/tokens`, `/settings` |
| `/api/badge` | Public SVG badge (off by default; approved fields only) |
| `/api/webhooks` | Resend bounces and complaints (raw body, signature verified; mounted before the JSON parser) |

Errors return generic English messages; the client does not receive internals.

### 10.6 Game server (`io/`)

- One namespace, `/play`: presence, queue, rooms, invites, games. One socket room per user, so a reconnect on a new socket keeps receiving the game; at most 5 sockets per user.
- Event names are shared through `packages/api-contract` and `packages/content-model`. Scoring, ties, placements and ranked rules come from `packages/match-engine` (N participants).
- State (games, queue, rooms, invites, presence) is in memory. An io restart ends running games; clients are told with `play:sync` and recover. Matchmaking, a room janitor and a presence sweep run on timers; handler and timer failures are logged, not fatal.

### 10.7 Database

Models: `User`, `RefreshToken`, `PendingRegistration`, `PasswordReset`, `AuthIdentity`, `Item`, `ContentUnit`, `ContentBank`, `ItemFeedback`, `ItemAnalysis`, `ItemAttempt`, `LessonCompletion`, `LessonResume`, `ConceptMastery`, `PracticeDay`, `DailyChallengeResult`, `Achievement`, `LeagueGroup`, `LeagueMembership`, `Friendship`, `Block`, `Report`, `Match`, `MatchParticipant`, `GameInvite`, `AntiCheatFlag`, `PushToken`.

- Username search uses `usernameLower` with a prefix index. `MatchParticipant.userId` is nullable (set to null on account deletion; others' games are kept).
- `Item.reverseTestIndex` and `Item.reverseWrongSolutions` are set by the seed for Reverse items (`MatchVariant.REVERSE`).
- Account deletion removes friendships, blocks, identities and push tokens, anonymises match participation and revokes the Apple grant.

### 10.8 Sandbox, push, feature flags

- **Sandbox** (`packages/code-sandbox`): `isolated-vm`, a fresh isolate per test case, 32 MB, 100 ms for an expression and 250 ms for a function body; `Date`, `Intl`, `eval`, `WebAssembly`, `console` and shared memory removed; no call back into the host. At most 4 judges run at once per process (`MAX_CONCURRENT_JUDGES`): the public judge route answers 503 when all are busy, batch judging waits for a slot.
- **Push** (`packages/push-notifications`, used by backend and io): flag `PUSH_ENABLED` (default off), optional `EXPO_ACCESS_TOKEN`; rules in 5.2. `expo-notifications` serves the local reminder and device registration.
- **Flags** (all off unless set): `PUSH_ENABLED`, `AI_EXPLAIN_ENABLED` (+ `AI_PRIMARY_*`, `AI_SECONDARY_*` OpenAI-compatible endpoints), `GITHUB_SIGN_IN_ENABLED` (+ `GITHUB_CLIENT_ID/SECRET`), Apple revocation (`APPLE_*`; sign-in works without it). Config: `backend/config/*.json` mapped from env by `custom-environment-variables.json`; every variable is listed in `backend/.env.example`, `io/.env.example`, root `.env.example`.

### 10.9 Production

- `docker-compose.prod.yml`: `postgres` (16, volume `pgdata`, not published), `backend` (:4000), `io` (:4001), `caddy` (80/443, automatic HTTPS, hosts `api.platyko.com` -> backend and `io.platyko.com` -> io via `infra/caddy/Caddyfile`). Node services run read-only, `no-new-privileges`, with memory limits and JSON log rotation; health checks on `/health`.
- `migrate` and `seed` are explicit one-off services (profile `tools`), never run on start: `prisma migrate deploy`, then the content seed (own image, `tools/content/seed.Dockerfile`).
- Secrets come only from `.env.production` (gitignored; template `.env.example`).
- Backups: `infra/backup/pg-backup.sh` dumps Postgres to S3 daily at 03:15 UTC (`platyko-backup.cron`); `infra/backup/pg-restore-test.sh` restores a dump into a throwaway Postgres and checks the core tables. Runbook: `DEPLOY.md`.
- Scaling: one backend instance (rate limits are in memory) and one io instance (game state in memory).

### 10.10 Security and privacy rules

- **Boot checks** (`NODE_CONFIG_ENV=production`, `app.validateSecurity`): backend refuses to start on weak or placeholder JWT secrets, equal access and refresh secrets, missing Resend key or webhook secret, a non-Postgres database URL, wildcard or empty CORS, or `trustProxy` off; io has the same gate (`validateIoSecurity`). Caddy sets `X-Forwarded-For`, honoured via `trust proxy`.
- **Other users' data:** one function (`publicUsersFor`) filters every route that returns another user by privacy and blocks (league standings included). Email, exact registration date and internal id are never public; game seats carry no level. User content is username, bio and avatar only (no chat).
- **Rate limits** (in memory): credential routes keyed on address and email (sign-in 8 per 15 min, production registration 8 per 15 min) plus a looser per-address cap (200; 60 for code routes and social sign-in); code emails 5 per hour per email and flow; social routes per user; the public code judge per address plus the 4-judge cap.
- **Avatars:** only whole JPEGs (sides 32-4096 px), re-encoded without EXIF, XMP, IPTC or comments; unused uploads are deleted.
- **Logs:** keys matching email, password, token, authorization, answer, explanation, names, `friendCode`, `codeVerifier` and the exact key `code` are masked, as are emails inside error text.
- **Language:** pre-commit and commit-msg hooks reject Hebrew outside `packages/locales/he.json` and `content/locales/he/`, and Hebrew branch names.

