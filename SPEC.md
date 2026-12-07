# Platyko — Product Spec

The single source of truth for Platyko until it ships: what the app is for, what it does
**today**, what was specified and is not built yet, every decision with its reason, and the road
to production. It merges the former `SPEC.md`, `PRODUCT_REDESIGN_PRD.md` (revision 3, 14 November
2026) and `docs/IMPLEMENTATION_PROGRESS.md`.

**Rules for this file**

- Feature descriptions were checked against the code on 2026-12-06. Where this file and the code
  disagree, the code is right and this file is wrong: fix the file.
- Where the former PRD (merged into this file) and the code disagree, the code is documented as current and the PRD's intent
  is kept as **Specified, not built** or listed as a conflict for the owner (§15.3).
- Section numbers are stable: code comments cite them as `SPEC x.y`. Add new sections at the end
  of their parent; never renumber. Decision and item ids (R1–R3, D1–D6, A1–A40, H1–H14, Q1–Q14,
  L1–L10, C1–C6, S1–S5, M1–M8, B1–B2, I1, P1–P2, R1–R5, AC-…, S1–S103 for sources) are permanent.
- Status words: **Live** (built and reachable in the app), **Behind a flag** (built, off until a
  setting or credential exists), **Partly built**, **Not built**.
- Origin tags kept from the PRD where they matter: **[REQUIRED]** (asked for by the owner),
  **[DECIDED]** (owner decision), **[RECOMMENDATION]** (specification team), **[ASSUMPTION]**
  (needs checking), **[REJECTED]** (out of scope, with the reason). Research sources are cited as
  (S1)…(S103) and listed in Appendix A; "snippet" there means read only through a search summary.

## Table of contents

1. Status at a glance
2. Product
   2.1 Vision · 2.2 Audiences · 2.3 Learning tracks · 2.4 What we will not be ·
   2.5 Value and differentiation · 2.6 Competitive research · 2.7 Business model (owner decision) ·
   2.8 Success measures
3. The player's journey, screen by screen
   3.1 First launch and onboarding · 3.2 Home and the first lesson · 3.3 A wrong answer ·
   3.4 Coming back: streak, review, daily challenge · 3.5 Signing up · 3.6 Friends ·
   3.7 A ranked game · 3.8 A friends duel · 3.9 A private room · 3.10 The weekly league ·
   3.11 Changing language · 3.12 Screen map
4. Users, accounts and permissions
   4.1 Permission table · 4.2 Guest progress and moving it to an account · 4.3 Accounts and
   sign-in · 4.4 Where a guest is invited to register · 4.5 Guests in private rooms (rejected)
5. Learning features
   5.1 Onboarding · 5.2 Skill map · 5.3 The seven question formats · 5.4 Lesson structure ·
   5.5 Feedback, hints and reveal · 5.6 Execution player · 5.7 XP, level, streak, freezes and
   goals · 5.8 Mastery and review · 5.9 Daily challenge · 5.10 Revision mode · 5.11 Jump test ·
   5.12 Pedagogical principles · 5.13 "Explain my mistake" (AI)
6. Retention, profile and social
   6.1 Achievements · 6.2 Reminders and push notifications · 6.3 Profile · 6.4 Privacy, block,
   report and filtering · 6.5 Friends and Friend Streak · 6.6 Presence and invitations ·
   6.7 Weekly league · 6.8 Share cards · 6.9 GitHub and the README badge
7. Multiplayer
   7.1 One engine, three modes · 7.2 Scoring · 7.3 Ranked duel: rating, matching, tiers ·
   7.4 Ghost practice · 7.5 Friends duel · 7.6 Private room and lobby · 7.7 Disconnect, reconnect
   and leaving · 7.8 Anti-cheat and synchronisation · 7.9 Variants and extra modes ·
   7.10 Game XP and the Play tab
8. Content: the question bank
   8.1 Principles · 8.2 Item data structure · 8.3 Bank size and current bank · 8.4 Authoring ·
   8.5 Storage and lifecycle · 8.6 Verification gates · 8.7 Release rule · 8.8 Run log and seed ·
   8.9 What verification proves, and residual risk · 8.10 Originality and licensing ·
   8.11 Post-launch monitoring · 8.12 Verification history
9. Design system
   9.1 Direction · 9.2 Colours · 9.3 Typography · 9.4 Spacing, radii, depth · 9.5 Code on mobile ·
   9.6 Components · 9.7 Motion, haptics, sound · 9.8 3D: where yes and where no ·
   9.9 Accessibility and performance · 9.10 Language and direction · 9.11 Wireframes ·
   9.12 Empty and error states
10. Mascot
   10.1 What the research says · 10.2 Decision D5 and how it is built · 10.3 Behaviours from a
   real platypus · 10.4 The 12 states · 10.5 Appearance and tone rules · 10.6 The real-time 3D path
11. Technical architecture
   11.1 Layers · 11.2 Key technical decisions · 11.3 Mobile app · 11.4 HTTP API · 11.5 Database ·
   11.6 Game server · 11.7 Code sandbox · 11.8 Push notifications · 11.9 Security and privacy ·
   11.10 Performance · 11.11 Scalability · 11.12 Technology trade-offs
12. Edge cases
   12.1 Learning · 12.2 Language and direction · 12.3 Social · 12.4 Multiplayer ·
   12.5 Security and privacy · 12.6 Security and edge-case audit of 2026-12-06
13. Acceptance criteria and evidence
   13.1 Learning · 13.2 Content · 13.3 Language · 13.4 Users · 13.5 Social · 13.6 Multiplayer ·
   13.7 Design and mascot · 13.8 Profile and GitHub
14. Decisions log
   14.1 Standing rules and owner decisions · 14.2 Implementation decisions A1–A40 ·
   14.3 Feature ranking and what was rejected
15. Done and remaining
   15.1 Requirements register · 15.2 Phases 0–6 · 15.3 Bugs, gaps and conflicts found
   2026-12-06 · 15.4 Specified, not built
16. Road to production
   16.1 Ordered checklist · 16.2 Owner items H1–H14 · 16.3 Open questions Q1–Q14 · 16.4 Risks ·
   16.5 Dependencies and licenses · 16.6 A smaller first release
17. How we work
   17.1 Development rules · 17.2 Content authoring and verification (summary) · 17.3 Local
   tooling notes

Appendix A. Research sources · Appendix B. Starting point before the redesign

---

## 1. Status at a glance

| Area | Status on 2026-12-06 |
|---|---|
| Learning core (map, lessons, 7 formats, feedback, execution player, onboarding, EN + HE) | **Live** |
| Retention (XP, levels, streak and freezes, review, daily challenge, revision, jump test, achievements, local reminder) | **Live**; server push **Live** behind `PUSH_ENABLED` (delivery to phones needs H6) |
| Social (profile, privacy, search, friends, presence, invitations, block, report, Friend Streak, README badge) | **Live** for accounts, including the unblock screen; bio editing, badge pinning, mutual friends **Not built** |
| Multiplayer (ranked with Glicko-2, ghost practice, friends duel, rooms 2–4, Bug Hunt, Output Race) | **Live** for accounts; Reverse mode (A33) **Live** |
| Weekly league, share cards, item analysis | **Live** |
| "Explain my mistake" (AI), GitHub sign-in | **Behind a flag** (H4, H7) |
| Mascot | **Live** as 2.5D layered logo; real-time 3D **Not built** (H10) |
| Feedback sounds, mascot speech bubbles, pinch zoom on code, map parallax | **Live** (§9.5, §9.7, §9.8, §10.5) |
| Security and edge-case audit (2026-12-06) | 50 findings (1 critical, 9 high, 21 medium, 19 low), **all fixed** the same day; residual risks in §12.6 |
| Question bank | 604 items authored (386 duel-eligible); 29 verification passes; **not releasable**, so the seed loads every item as `DRAFT` and **a production server would serve no items** |
| Release rule | Changed 2026-12-06 (being implemented): findings need a second reviewer's confirmation; release after 3 consecutive passes with zero confirmed **BLOCKING** findings (§8.7) |
| Production | Not deployed. The seed runs in production as its own one-off job (`seed` service, `tools/content/seed.Dockerfile`; done 2026-12-06, `DEPLOY.md`) |

**Top blockers to shipping:** (1) a releasable bank under the new rule (the production seed job
exists since 2026-12-06); (2) Apple account, APNs and EAS credentials (H6, H12); (3) legal sign-off on
originality and on minimum age, and an owner for reports (H1–H3); (4) CI security job (H13: the
breaking dependency upgrades in §12.6); (5) the owner decisions in §2.7 (business model, Q8), §15.3
(PRD-versus-code conflicts) and §12.6 (a duel-only item pool).

**Known gaps found 2026-12-06** (details §15.3): the daily goal is fixed at 1 lesson; a bio is
shown but cannot be set; server messages are English strings. **Fixed 2026-12-06:** the weekly goal
now reaches the account and has a setting (G1); "Explain my mistake" is hidden while off (G4);
obsolete columns dropped (G5); production seed job (G6); latency credit measured on the server
(G8); and lesson answers are judged on the server, never trusted from the device (G10). The
security and edge-case audit of 2026-12-06 (§12.6) found 50 issues and all were fixed; later the
same day review XP was limited to due concepts (G11), the "no mistakes" bonus was judged on the
whole lesson play (G12), and the unused `User.startingTrack` column was dropped (G13).

---

## 2. Product

### 2.1 Vision

> An app that a student in their first week of JavaScript opens and understands at once, that
> feels like a game, and that teaches the language deeply enough for an experienced developer to
> come back to it.

A mobile app (iOS and Android) for learning JavaScript by active practice. The core loop:
**learn** short lessons on one skill map → **keep a streak and review** what you got wrong →
**play** other learners in timed games. **Guiding principle: understand first, compete second.**
Every game mechanic rewards demonstrated understanding, not screen time. English and Hebrew
interface; code is always English and left-to-right.

The name stays **Platyko** and the platypus mascot stays (D2).

### 2.2 Audiences

| Persona | Who | Needs | Put off by |
|---|---|---|---|
| **Noa — first-year student** (primary) **[REQUIRED]** | Learning JavaScript for the first time in a course or bootcamp | Clear explanations, small steps, exam practice, an interface in her own language | Jargon overload, failure with no explanation, typing code on a phone |
| **Omer — self-learner** | Changing careers, studies in the evenings | A clear path, a sense of progress, a daily habit | Lack of direction, shallow content |
| **Dana — experienced developer** | Works in JS, wants to sharpen up and compete | Truly hard questions, a rating, games against friends | Trivia questions, animations that slow her down, childishness |

### 2.3 Learning tracks

Four tracks on **one continuous skill map**, so the learner sees the whole road and is never
locked into a level chosen once **[REQUIRED; RECOMMENDATION for the shape]**. They replaced the
old `JUNIOR` / `MID` / `SENIOR` levels.

| Track | For | Replaced |
|---|---|---|
| Beginner | From zero | JUNIOR |
| Intermediate | Knows the basics | MID |
| Advanced | Writes JS in practice | SENIOR |
| Expert | Experienced developer | New |

Units per track: §5.2.

### 2.4 What we will not be

- Not a video course and not a textbook. The product is active practice.
- Not a full development environment. Code writing is limited to expressions and short functions.
- Not a social network. No feed, no free chat.
- No hearts or energy, no timer in lessons, no paywall that is not stated openly (§2.6, §14.3).

### 2.5 Value and differentiation

**For the learner:** every wrong answer teaches (an explanation of the exact mistake, three hints,
the answer after two tries, the code shown running); practice is short and fits a phone (no
horizontal scrolling, most formats need no typing); progress is honest (XP paid once per item,
real accuracy, mastery per concept); what was missed comes back on its own (review); and there is
a reason to return (streak, weekly goal, daily challenge, league, friends, live games).

**What sets Platyko apart** (PRD 18.3):

1. A visual execution player on every item, including the event loop.
2. An explanation for every distractor, not "wrong".
3. Live multiplayer on real code: no competitor examined combines this with a mobile learning path.
4. The logo character itself, alive and 3D in feel, with behaviours from the real animal.
5. A bank proven by execution and verified to a strict release rule, with a reference for every
   question.
6. Hebrew and English, with correct handling of code inside a right-to-left interface.

**Comparison** (PRD 4.10; "today" columns refer to the app before the redesign, Appendix B):

| Capability | Duolingo | Brilliant | Mimo / Sololearn | LeetCode | Codewars | Kahoot | Platyko before | Platyko now |
|---|---|---|---|---|---|---|---|---|
| Short mobile lessons | Yes | Yes | Yes | No | No | — | Yes | Yes |
| Explanation tailored to the mistake | Partial | Yes | Not verified | No | No | No | No | Yes |
| Code execution visualisation | — | Yes | Not verified | No | No | — | No | Yes |
| Animated mascot | Yes | Yes | None found | No | No | No | No | Yes |
| Live multiplayer | No | No | No | Contests | No | Yes | 1v1 only | 1v1, friends, rooms |
| Skill rating | Leagues | Leagues | Leaderboards | Yes | Yes | — | No | Yes |

### 2.6 Competitive research

Research limits: Duolingo evidence is deep and from the company's own publications; Brilliant
moderate; for Mimo, Sololearn, LeetCode, Kahoot and Clash of Code some official pages blocked
access and details rest on search summaries. **None of the measured effects was measured in a
programming-education setting.**

| Product | What the research found | Lesson for Platyko |
|---|---|---|
| Duolingo (S1–S8) | North Star was current-user retention (CURR), 5× the DAU impact of the next metric; weekly leagues +17% learning time; separating streak from XP goal (one lesson is enough) +3.3% day-14 retention; Friend Streak: learners with a shared streak 22% more likely to do a daily lesson; a new streak animation +1.7% 7-day retention of new users; notifications rule "protect the channel" (fixed volume, better timing and wording); copying a moves counter from another game was "completely neutral"; the 2025 Energy system met resistance (62% of 18,012 poll votes disliked it) and in 2026 the company said it would cut free-tier friction | Take a cheap-to-extend streak, an evening at-risk reminder, a weekly league, a small Friend Streak; check why a mechanic works before borrowing it; **do not** take hearts or energy |
| Brilliant (S9, S10) | Weekly leagues of 30 across 10 tiers; the character Koji is one Rive rig for all platforms, reacts differently to a struggling and a breezing learner, flips on a perfect lesson | A mascot that responds to the learner's state, not only to right and wrong |
| Mimo, Sololearn (S11–S13) | Short lessons and a mobile code editor; reviews repeat complaints about hearts, paywalls and opaque timers; their exact code-input widgets were not verified | Full transparency about any limit; repeating content must count toward the streak |
| LeetCode (S14, S15, snippets) | Elo-based contest rating with Knight and Guardian badges for top percentiles; "Time Travel" tickets repair a streak, max 3 a month, without changing the true best streak | A serious developer profile; limited streak repair that never rewrites the record |
| Codewars (S16–S19) | Ranks 8 kyu to 8 dan, score per kata 2 to 1,097 so easy kata stop advancing rank; "Honor" is participation separate from rank; kata approval needs 70–80% satisfaction; two issue reports unpublish a beta kata | Separate skill rating from participation points; a vote and a report button on every question |
| Exercism (S20, S21) | Every concept exercise has introduction, instructions, hints, tests, exemplar; a dependency graph decides unlocking; the JavaScript repo is MIT | A concept graph with prerequisites; one uniform structure for every item |
| CodeCombat (S22) | Code is the only input, including a competitive ladder where your code plays others | The code itself is the game action, not a wrapper around a quiz |
| Kahoot (S23, S24) | Published scoring `round(max × (1 − (time / timer) / 2))`, half points at the last moment; join by PIN, link or QR with no account | Score accuracy first, speed second; join a room by a short code |
| Clash of Code, QuizUp (S25, S26, snippets) | Clash of Code: Fastest, Shortest, Reverse modes, private rooms by link; QuizUp played a real player's recorded answers when no one was free | A recorded ghost opponent instead of self-play; Reverse as an extra mode |

### 2.7 Business model — OWNER DECISION (Q8)

**Not decided.** The PRD left it open (Q8: "free, subscription or a mix?") and nothing in the code
charges money. Nothing below is a decision; it lays out the options so the owner can choose.

| Option | What it means | Implications |
|---|---|---|
| A. Free | Everything free; costs carried by the owner | Simplest store review and onboarding. AI explanations stay on the free provider: 10 per user a day (§5.13) and a shared provider budget of roughly 700–1,500 explanations a day across all users (A19), after which the pre-written text is shown. Server, email and storage costs grow with users and have no income against them. |
| B. Subscription (free core + paid plan) | A paid plan unlocks extras | Must decide what is paid without breaking "guest-first" (§4) and without hearts, energy or hidden limits (§2.6 lessons). Natural paid extras: a higher AI quota or a paid model, more unrated-game XP slots, cosmetic or profile extras. Needs in-app purchase on both stores (Apple account, H6), receipt checks on the server, a paywall screen, restore purchases, and text in both languages. Changes the AI design only by configuration (a paid provider slot, a per-plan daily quota). |
| C. Mix (free + one-time purchases or donations) | Free core; optional purchases | Same store work as B for purchases; smaller recurring income; fewer limits to explain. |

**Constraints any choice must respect** (all already decided): learning personalisation (mastery,
review, jump tests) never depends on a paid AI (D6); every limit is shown openly; no hearts or
energy; guests can learn everything without an account; the daily cap of 5 XP-paying unrated games
is an anti-farming rule, not a monetisation lever. **Blocks:** nothing in the build today; it
decides AI quotas, any future limit, store setup and the privacy policy text.

### 2.8 Success measures

No numeric targets: there is no baseline (production is not deployed, there is no analytics
system). **[RECOMMENDATION]** Measure from day one and set targets after 4 weeks of data.
**Not built:** no analytics or event tracking exists in the app.

| Measure | Type |
|---|---|
| Current-user retention rate (CURR) | Leading — the metric that drove Duolingo's growth (S1) |
| First-lesson completion rate | Leading |
| Day 1, 7, 14 retention | Leading |
| Correct-on-second-attempt rate after an explanation | Leading — measures feedback quality |
| Share of users with a 7-day streak | Lagging |
| Games per registered user per week | Lagging |
| Guest-to-registered conversion rate | Lagging |
| Reports per 1,000 answers | Content quality |
| Share of sessions in each language | Adoption of the Hebrew interface |

Phase success conditions (from the PRD roadmap) that are also measures: a new user completes a
first item within 30 seconds of opening; an item answered wrongly returns within 3 days; a
reminder is not sent to someone who met the goal.

---

## 3. The player's journey, screen by screen

What a learner sees today, from first launch to the league. Paths are in `mobile/src/components`.
The flows the PRD specified differently are noted in place and collected in §15.3.

### 3.1 First launch and onboarding (guest)

No account is asked for at any step **[REQUIRED]** (`onboarding/OnboardingFlow.tsx`).

1. **Welcome.** The mascot waves (`wave`). A language switch (English / Hebrew) at the top, preset
   from the device language (Hebrew device → Hebrew, anything else → English). "Let's start" and
   "I have an account" (which finishes onboarding and opens sign-in).
2. **"How much JavaScript do you know?"** Never written any / I know the basics / I write
   JavaScript / experienced developer. The answer sets the default track on the Play tab (never
   and basics → Beginner, write → Intermediate, experienced → Advanced). Any answer but "never"
   shows a line offering the jump test. A 4-segment progress bar appears from here.
3. **A first item at once.** One real, easy item, answered before anything else, so the product is
   felt within seconds (target: first item within 30 s of opening). No mascot while answering.
4. **Weekly goal:** 3 ("Steady"), 5 ("Serious") or 7 ("Every day") practice days.
   *Gap:* kept on the device only; an account later gets the server default of 5 (§15.3).
5. **Practice reminder:** allow or skip, with the mascot peeking (`hide`). The OS notification
   permission is asked only after this step, never at launch.
6. **Home**, with the first lesson ready.

### 3.2 Home and the first lesson

**Home** (`home/HomeScreen`), top to bottom: a greeting (with the username for accounts), streak
and XP; the mascot (sleeps 23:00–05:00, hides in the evening when the streak is at risk, waves on
the first visit of the day); "This week" — the week's days with practice marked and "n of goal
days"; stored streak freezes; the **Continue** card ("Unit · Lesson", Start or Continue); a
**Review** card only when concepts are due; the **league** card (accounts, unless left); the
**Daily challenge** card (ends in n hours, or today's score once done). When every open lesson is
done, Home suggests a jump test.

**A lesson** (`lesson/LessonPlayerScreen.tsx`):

1. "Continue" opens the lesson directly, with no screen in between; a lesson left half-way resumes
   on the same item.
2. Top: "Leave lesson" (position saved) and an 8-segment progress bar.
3. Slot 1 is an ungraded **concept card** ("New idea", an example and what it prints).
4. Each item: read, answer (tap, drag, chips or code keyboard), **Check**, feedback sheet,
   **Continue**. A "Hint" button offers up to 3 hints ("Stronger hint"). Review items carry a
   "Review" badge. No timer.
5. A `CODE_WRITE` item needs a connection (judged on the server); offline, "Skip for now".
6. An item answered wrongly on its first visit returns once at the end.
7. **Summary** ("Lesson complete"): mascot `cheer` (or `glow` for a flawless lesson), accuracy,
   XP earned, streak, the concepts practised, "No mistakes" when flawless; buttons "Next lesson"
   and "Back to the map". **Not built:** the PRD's cheek-pouch XP animation (§10.3).

### 3.3 A wrong answer

1. The learner picks a wrong option and taps Check: the option turns red with a short shake and an
   error haptic.
2. A bottom sheet rises: the mascot small in the corner (`comfort`, or `sense` on a `FIX_BUG`
   item), the title "Almost", and the explanation **of the option chosen**. The right answer stays
   hidden. "Try again" and "Hint".
3. **Second wrong answer:** the card flips ("Here is the answer"): the right answer, the full
   explanation and "See it run" (the execution player). The concept is due for review the next day.
4. In any feedback sheet an account can vote on the explanation (helpful / not helpful) or report
   "Something is wrong with this question" (wrong answer, unclear, typo, something else).
5. On a wrong `CODE_WRITE` answer the sheet names the failing test or the error ("The code ran too
   long. Check the stopping condition."), and an account sees "Explain my mistake" when it is switched on (§5.13; the
   button shows even while the flag is off, §15.3).

### 3.4 Coming back: streak, review, daily challenge

- **Streak:** a right answer, a finished lesson or the daily challenge extends it once per calendar
  day; every 7th consecutive day earns a freeze (max 2) that covers a missed day by itself.
- **Reminder:** a local notification at 19:00 if today's goal (1 lesson) is not met; none once it
  is.
- **Review card** on Home when concepts are due: "n concepts to review today" → a review session of
  up to 8 items, a different item on each due concept.
- **Daily challenge** card: 5 questions from lessons the learner knows, one try each, 30 XP once a
  day; the result is a grid of squares, shareable as an image.
- **Learn tab** (`learn/SkillMapScreen`): the four tracks with their units and lesson nodes (states
  locked, ready, in progress, completed, mastered), a jump-test card per track after Beginner, and
  "Revision" (pick units and 10 or 20 questions).

### 3.5 Signing up

1. Prompts to register: the Profile tab's "Save your progress" card ("Create account" / "I have an
   account") and the Play tab ("Multiplayer needs a free account…"). Also "I have an account" in
   onboarding and a room or friend link opened while signed out.
2. **Sign up or sign in** with email and password, Google, Apple (and GitHub once H7 is done).
   Email sign-up sends a 6-digit code ("Check your inbox") that activates the account.
3. **Bring the device's progress:** "Progress found on this device — n items and a k-day streak…
   Add them to your account?" → "Add to my account" or "Start fresh". The server recomputes
   everything from the attempts.
4. The account's stored language is adopted (an app restart if it differs). A room link opened
   before signing in lands in that lobby after sign-in.

### 3.6 Friends

Profile → **Friends** (`social/FriendsScreen.tsx`): your 8-character friend code with "Share code"
and a QR code; "Search by username" (at least 3 letters); "Add by friend code"; "Requests for you"
(accept / decline) and "Requests you sent" (cancel); "Your friends", sorted by presence (online, in
a game, offline) with an "Invite" button for online friends; "Played recently". Tapping a person opens their profile
(`social/UserProfileScreen.tsx`): add or remove friend, invite to a duel, start or stop a Friend
Streak, block, report. Opening `platyko.com/f/<code>` (or the app scheme) opens Friends with the
code filled in.

*PRD difference:* the PRD placed Friends under the Play tab as well (Play → Friends → invite) and
specified a red dot on the Profile tab for new requests; today Friends is reachable from Profile
(and links) only, and there is no tab badge (§15.3).

### 3.7 A ranked game

1. **Play tab** (`play/PlayHome.tsx`): invitations, the track picker (default from onboarding),
   "Ranked duel — a real opponent near your rating. Five rounds, rated." → **Find a match**;
   "Private room" (create or join by code); "How scoring works".
2. **Queue** ("Looking for an opponent", mascot `dive`, "Stop searching"). After 25 s: "No one is
   free right now. Practise against a recording of a real game?" (§7.4).
3. **Match:** a 3-second countdown from one server timestamp; each round shows the item, the
   timer, who has already answered (not whether they were right) and 6 preset reactions; 2 tries.
4. **Between rounds** (3.5 s): a sheet with the right answer, your time and points, and standings.
5. **Results:** mascot `victory`, `defeat` or `cheer` (shared first place), rating change (after
   5 placement games), XP; "Play again" (back into the queue for ranked and ghost games, a new
   invitation to the same friend for a friends duel) or back to Play.

### 3.8 A friends duel

1. From the friends list or a profile: "Invite to a duel" (the inviter's current track).
2. The inviter waits ("Waiting for {name} to answer", "Cancel invitation"); the invitation expires
   after 60 s.
3. The friend sees a banner on any tab: "{name} invites you to a duel", accept or decline; it is
   also in the Play tab's invitations.
4. Accept: both go to the countdown and the game (5 rounds, unrated). Decline and expiry look the
   same to the inviter.

### 3.9 A private room

1. Play → **Create room**: track, game (Classic, Bug Hunt, Output Race), 5 / 7 / 10 rounds, 2–4
   players. Or type a 6-character code and **Join**, or open `platyko.com/r/<code>`.
2. **Lobby:** the code in large left-to-right letters, share, "Invite friends" (online friends),
   the player list with host mark and Ready state; everyone taps Ready; the host's Start opens with
   at least 2 players, all ready.
3. Countdown, rounds as in §3.7, standings between rounds. Leaving a running game asks for
   confirmation; the others play on.
4. **Podium** with the top three and a full table; "Play again" / "Back to lobby": the same room
   reopens for those who stayed.

### 3.10 The weekly league

The first XP of the week (lesson or game) puts an account in a group of up to 30 learners who were
about as active last week. Home's league card shows "#rank of count" and weekly XP; the league
screen lists the group and when the week ends. Settings → League leaves it (and hides it from
Home) or rejoins.

### 3.11 Changing language

Settings → Language → the other language → a confirmation → the app restarts. The whole UI is in
the new language and direction; lesson position, progress and sign-in are unchanged; question text
is in the new language where the unit has a translation (§9.10); code, usernames and room codes
look the same in both languages.

### 3.12 Screen map

Current app (mirrored in Hebrew):

```
First launch: Onboarding (5 screens) ─► Home

Tabs: Home | Learn | Play | Profile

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

Specified in the PRD and **not in the app**: a Unit Sheet between the map and a lesson; Play →
Friends; Profile → Edit Profile (bio), Match History as its own screen (the profile shows the last
10 games), Requests as its own screen (inside Friends); Settings → notifications per type and
sound.

---

## 4. Users, accounts and permissions

### 4.1 Permission table

| Capability | Guest (no account) | Registered |
|---|---|---|
| Skill map, all lessons, all 7 formats, execution player **[REQUIRED]** | Yes | Yes |
| Review, daily challenge, revision mode, jump test | Yes (on the device) | Yes (synced to the server) |
| XP, level, streak, mastery | Stored on the device | Stored on the server (`User` row) |
| `CODE_WRITE` answers (judged on the server) | Yes, needs a network | Yes |
| Language choice, practice reminder | Yes | Yes |
| Play tab (ranked, ghost practice, rooms, friend duels) | No: "sign in" screen | Yes |
| Friends, search, profiles of others, privacy, block, report | No | Yes |
| Weekly league, server-recorded achievements, game history | No | Yes |
| Vote on or report an item | No | Yes |
| "Explain my mistake" (AI) | No | Yes, behind a flag; 10 a day |
| Reset all progress | Yes (Settings) | No; delete the account instead (A26) |

*PRD difference (owner conflict, §15.3):* the PRD allowed guests to play ghost practice
**[RECOMMENDATION]**; the app requires an account for all of Play.

### 4.2 Guest progress and moving it to an account **[REQUIRED]**

The app is fully usable without an account. Guest state lives in AsyncStorage. Signing up or
signing in **by any method** (email sign-up, email sign-in, Google, Apple, GitHub) shows a prompt
that offers to bring the device's history into the account ("n items and a k-day streak"); the
learner may decline ("Start fresh"). The device sends only its attempts and finished lessons, never
an XP number, and the server recomputes XP, mastery, review dates and streak (at most 3,000
attempts, `MAX_GUEST_ATTEMPTS`, in one request with its own 8 MB body limit; every answer is
judged again, `CODE_WRITE` included). XP merged this way does not count toward the weekly league.
An account takes **one** merge, within 30 minutes of a sign-in (`GUEST_MERGE_WINDOW_MINUTES`,
`User.lastSignInAt`, `User.guestMergedAt`; 409 otherwise), so a backdated history cannot be uploaded
again and again; a guest streak counts for at most the 7-day offline window; finished lessons and
daily challenges count only with their own attempts. "Start fresh" asks for confirmation before
the history is discarded, and Android back only closes the prompt (2026-12-06, S-6, M-13). This
closed two old defects: progress lost on email sign-in, and a client snapshot trusted up to
100,000 XP (Appendix B).

### 4.3 Accounts and sign-in

Email and password sign-up confirmed by a 6-digit emailed code (no user row exists until the code
is verified), Google Sign-In, Sign in with Apple, and GitHub (behind a flag, §6.9). Password reset
by emailed code; "Set password" for social-only accounts; change password; change username and
photo; in-app account deletion, confirmed by typing `DELETE` **and** by a fresh proof: the
password, or for an account without one a 6-digit code emailed for it (`POST
/user/account/deletion-code`), so a stolen access token alone cannot delete an account (S-7).
Usernames are 2–25 characters, refuse control, bidi and zero-width characters, and pass an English
banned-word filter (Hebrew list: H11). Passwords longer than bcrypt's 72 bytes are refused with a
clear message (app and server share the rule). Nothing reveals whether an email exists (S-1):
signing up with an address that already has an account looks exactly like a normal sign-up (the
owner of the address gets a notice instead of a code, and a decoy pending row answers verify and
resend exactly as for a new address); a social-only account gets the same sign-in reply as a wrong
password; a taken username is refused whoever asks. Signing out ends only this device's session
(L-8); before an intentional sign-out the app syncs queued learning and warns when that fails, and
a forced sign-out (session revoked elsewhere) is announced once (M-5). Account deletion revokes
the Sign in with Apple grant once the Apple key exists (H12). Token and code rules: §11.2.

### 4.4 Where a guest is invited to register

No artificial blocks and no native `Alert`. Today: the Profile tab's "Save your progress" card, the
Play tab's sign-in screen, and an invite link (room or friend) opened while signed out, which
returns the learner to the lobby after sign-in. **Not built:** the PRD's "Save your progress"
prompt after the third lesson.

### 4.5 Guests in private rooms **[REJECTED]**

Letting a guest join a room by code, as Kahoot does, was rejected: a room with anonymous users
needs separate moderation, and without an identity nobody can be blocked or reported. Instead, an
invite link opened by a guest leads to quick sign-up and returns them straight to the lobby.

---

## 5. Learning features

### 5.1 Onboarding — Live

First launch only, no sign-up asked. Five screens (§3.1): welcome with the waving mascot, a
language switch and "I have an account"; "How much JavaScript do you know?" (sets the default Play
track, mentions the jump test); one real item answered at once; weekly goal of 3, 5 or 7 practice
days; practice reminder (allow or skip). The OS notification permission is asked only after the
last step. **PRD intent not built:** an optional placement test inside onboarding (L10) is covered
by the jump test on the map instead.

### 5.2 Skill map: tracks, units, lessons — Live

Structure: **track → unit → lesson → item.** 4 tracks, 28 units, 112 concepts
(`content/concept-catalog.json`, four per unit, with prerequisites). A lesson is 8 slots, about
5 minutes. The early topic order (values, operators, control flow, functions, arrays, objects) is
agreed across javascript.info, MDN, freeCodeCamp and Eloquent JavaScript; the split into four
tracks is our synthesis **[RECOMMENDATION]**.

| Track | Units | Items per unit | New items per lesson |
|---|---|---|---|
| Beginner | 8 | 24 | 6 |
| Intermediate | 8 | 24 | 6 |
| Advanced | 7 | 20 | 5 |
| Expert | 5 | 16 | 4 |

**Units:**

- **Beginner:** 1 values and types (numbers, strings, booleans, `typeof`); 2 variables (`let`,
  `const`, assignment); 3 operators and comparisons (`===` versus `==`, truthy and falsy);
  4 conditionals (`if`, `else`, ternary); 5 loops (`for`, `while`, `break`); 6 functions
  (definition, parameters, `return`); 7 arrays (index, `length`, `push`, looping); 8 objects
  (properties, access, update).
- **Intermediate:** 1 array methods (`map`, `filter`, `reduce`, `find`); 2 objects in depth
  (destructuring, spread, reference versus copy); 3 scope and hoisting (block, function, TDZ);
  4 closures; 5 `this` and classes; 6 errors (`try`/`catch`, error types); 7 basic async
  (callbacks, Promise, `async`/`await`); 8 DOM and events **[REQUIRED]** — the sandbox has no DOM,
  so this unit is taught with prediction, line ordering and concept questions against a drawn DOM
  tree, with no executed code writing.
- **Advanced:** 1 promises in depth (chaining, combinators, error handling); 2 event loop (call
  stack, microtasks, macrotasks); 3 prototypes and inheritance; 4 iterators and generators;
  5 modules (A20: module behaviour shown with executable module-pattern code; `import`/`export`
  only in prose); 6 `Map`, `Set`, `WeakMap`, `Symbol`; 7 performance and memory (debounce,
  memoization, leaks).
- **Expert:** 1 type coercion and language edge cases; 2 `Proxy`, `Reflect` and metaprogramming;
  3 debugging (a bug in longer code); 4 code analysis (complexity, refactoring, reading unfamiliar
  code); 5 patterns and architecture — **through code only**, never definition recall (the old
  Senior "SOLID definitions" block was rewritten as code analysis).

**Lessons and states:**

- A unit has 4 teaching lessons (one concept each) plus a **summary lesson**.
- A teaching lesson is 8 slots (`LESSON_SLOTS`): an ungraded **concept card** (worked example,
  body of at most 60 words), the lesson's new items in PRIMM order (predict, trace, fill or
  reorder, fix or write), then review items from earlier finished lessons to fill the rest (due
  concepts first, then weakest, one item per concept) (A8).
- The summary lesson draws 8 items from the whole unit, least-mastered concepts first.
- An item answered wrongly on its first visit comes back once at the end of the lesson.
- Lesson states: `locked`, `available`, `inProgress`, `completed`, `mastered` (every concept of the
  lesson at mastery 80 or more); a state updates as soon as a lesson ends.
- Unlocking **[RECOMMENDATION]**: the first track is always open; a unit opens when the previous
  unit of its track is completed; a track opens when the previous track is completed or by a jump
  test (§5.11). Completed lessons can be replayed, and revision (§5.10) covers any reached unit —
  the "free practice" that avoids removing choice from the learner (S6).
- Home's **Continue** opens the lesson left half-way, else the first available lesson in map order.
  A lesson left half-way resumes on the same item (synced for accounts).
- **No timer** anywhere in lessons, review, revision or the jump test.
- Gentle parallax on the map's background layers while it scrolls (§9.8). **Not built:** the Unit Sheet (§3.12).

### 5.3 The seven question formats — Live

Every choice item has exactly 3 options and exactly one is right (three options are reported as
optimal, S38, and save space). Code: at most 12 lines of at most 36 characters (fits a 360-point
screen without scrolling).

| Format | What the learner does | Suits | In games |
|---|---|---|---|
| `PREDICT_OUTPUT` | Reads code, picks which of 3 outputs it prints | All tracks | Yes |
| `TRACE` | Picks the value a variable holds right after a given line runs | Beginner, Intermediate (used in every track's lessons) | No |
| `PARSONS` | Drags shuffled lines (at most 8) into a working program; variant `ORDER_OUTPUT` orders the printed lines (main format of async units). No distractor lines (S32, S33) | Beginner, Intermediate | Yes |
| `FILL_BLANK` | Fills 1–3 blanks from 3–6 token chips | All tracks | Yes |
| `FIX_BUG` | Taps the buggy line, then picks the replacement line | Intermediate and up | Yes |
| `CODE_WRITE` | Writes an expression or short function body on a code keyboard; judged on the server against test cases. Replaced the old Code Puzzle screen (A13) | Intermediate and up (Beginner with chips) | No |
| `CONCEPT_MCQ` | Answers an understanding question, always anchored in a code snippet | All tracks | Yes |

Game items have a time limit of 15–45 s each (default 30 s when an item sets none). The PRD's
option to type a short value for `PREDICT_OUTPUT` is not used: it is always pick 1 of 3.

### 5.4 Lesson structure — Live

PRIMM order (predict, run, investigate, modify, make). The PRD's template for an 8-item lesson:
item 1 a concept card with a worked example (not graded); 2–3 `PREDICT_OUTPUT`; 4 `TRACE` with the
execution player; 5–6 `FILL_BLANK` or `PARSONS`; 7 `FIX_BUG` or `CODE_WRITE` (by track); 8 a review
item from an earlier concept. The built recipe (§5.2, A8, `content/README.md` "Lesson recipes")
keeps the card and PRIMM order and fills the slots after the new items with review items, because
units have 24/20/16 items rather than 40. Difficulty never falls between a lesson's first and last
item (content rule).

### 5.5 Feedback, hints, reveal — Live

- **Right:** a green mark, success haptic, a sheet with why it is right; optional "see it run".
- **First wrong answer:** the explanation of the option the learner chose ("You assumed `var` is
  block-scoped. It is function-scoped."); the right answer stays hidden; "try again".
- **Second wrong answer:** the right answer and full explanation are revealed (a flip card), with
  the execution player; the item's concept goes to review the next day and counts as not mastered.
- **Hints:** 3 per item, on request: (1) where to look ("Look at line 3"), (2) the concept
  ("`const` prevents reassignment, not changes to the object's contents"), (3) rules out one wrong
  choice. Hints never cost XP, but a hinted answer does not count as a clean first attempt. Hints
  are offered everywhere, tests included (A39). Per-format hint rules: `content/README.md`.
- **Item feedback (accounts):** a vote (helpful / not helpful) and a report (wrong answer, unclear,
  typo, other) (C5). Reports from 3 different users within 7 days set the item to `FLAGGED`, which
  removes it from lessons and games at once; it returns only as a new version released by a clean
  verification run.
- **`CODE_WRITE` judging:** test cases decide, not text comparison; messages for a timeout ("The
  code ran too long. Check the stopping condition."), a syntax error, a runtime error, or the first
  failing test. Sandbox limits: §11.7. 20 judge requests per minute per IP, and at most 4 judges at
  once per process (503 when busy; the app says the server could not check the code right now).

### 5.6 Execution player — Live

Shows the "notional machine": what the computer does on each line. The code on top with the
current line marked; a variables table whose values update; an output strip; for async code the
call stack, microtask and macrotask queues (an event-loop view inspired by Loupe, which has no
license, so none of its code is used, S39). Previous / next / auto-play at 3 speeds (1,400, 800,
400 ms per step) — the PRD's speed slider became three fixed speeds. The trace is generated once by
the content pipeline by executing the snippet (no code runs on the device; everyone sees the same
view), at most 60 steps (A7). Under Reduce Motion steps change instantly. Code, variables and
output stay left-to-right in Hebrew; only the surrounding labels follow the UI language.

### 5.7 XP, level, streak, freezes, goals — Live (goal settings partly built)

XP (`XP_REWARDS` in `packages/xp-constants`) **[RECOMMENDATION, built]**:

| Action | XP |
|---|---|
| Item right on the first attempt (once per item, ever) | 10 |
| Item right on the second attempt (once per item, ever) | 5 |
| Lesson completed (first time) | 20 |
| Lesson with no mistake (first time) | +10 |
| Review item right (once per due concept per review cycle) | 5 |
| Daily challenge (once a day; its items pay nothing themselves) | 30 |
| Multiplayer game: taking part / win or first place | 10 / +20 |
| Jump test, wrong answers | 0 |

- **Level:** reaching level `n` needs `50 × n × (n+1) / 2` XP in total: level 2 at 150 XP, level
  10 at 2,750. (Replaced "250 XP = one level", Appendix B.)
- **XP is paid once per item**; re-solving pays only through review. This closed the repeat-solve
  loophole. A review answer pays only when its concept was due on the server's snapshot before the
  answer and the answer moves the concept's review date, so a concept pays once per due cycle and a
  forged batch of review answers earns nothing (G11, 2026-12-06; `applyAttempt` in
  `packages/learning-logic`).
- **Three separate measures** (after Codewars' rank versus Honor split, S16, S17): XP and level
  (activity and persistence: Home, profile, league); mastery (understanding per concept: map,
  profile); duel rating (competitive skill: Play, profile).
- **Streak:** one qualifying action per calendar day extends it: a right answer (not in a jump
  test), a finished lesson or a finished daily challenge. Review counts (avoids Sololearn's
  complaint, S13). Multiplayer games do not count.
- **Freezes:** one earned on every 7th consecutive day, at most 2 held; a held freeze covers a
  missed day automatically. Best streak is never lowered.
- **Weekly goal (R3):** 3, 5 or 7 practice days a week (`WEEKLY_GOAL_DAYS_CHOICES`), chosen in
  onboarding and changed in Settings; Home shows the week's days. A guest's goal lives on the
  device; an account's only on `User.weeklyGoalDays` (Settings saves it with `PATCH
  /user/preferences`). The guest's choice is sent with every sign-up (email, Google, Apple, GitHub)
  and with the guest merge on sign-in (§4.2). Fixed 2026-12-06 (G1).
- **Daily goal:** 1 lesson a day (`dailyGoalLessons`, fixed; no setting). It only decides whether
  today's reminder is sent. *PRD intent not built:* a choice of 1, 2 or 3 lessons a day (§15.3).
- The server never trusts a client number or a client verdict: every attempt carries the learner's
  answer, which `/progress/attempts` and the guest merge judge again with the shared checker
  (`checkItemAnswer`; the sandbox for `CODE_WRITE`, at most 50 code answers per request); the
  device's `correct` is ignored, and a lesson's "no mistakes" bonus needs the server's verdicts
  (G10, 2026-12-06) on every attempt of that play of the lesson: those in the batch and those
  stored since the lesson was last completed, so a mistake sent in an earlier batch still cancels
  it (G12, 2026-12-06; `storedLessonPlayAttempts`). It recomputes XP, mastery, review dates and streak from those attempts, with shared pure functions (`packages/learning-logic`, `packages/streak-logic`), and
  accepts a client date at most one day from its own. Each attempt carries its device day and counts
on it when that day matches the answer time within a day and is at most 7 days old
(`trustedAttemptDate`), so offline days keep their streak (M-4). `User` is the only store of XP and
streak.

### 5.8 Mastery and review (SM-2) — Live

- **Mastery** (separate from XP): 0–100 per concept from clean first attempts (right at once, no
  hint) over the last 10 different items of the concept; fewer than 5 items scale the score down.
  80 or more is "mastered".
- **Review scheduling** is per concept, not per item, so the learner meets a different item on the
  same idea and does not memorise an answer. SM-2 (published formula, S40) with ease starting at
  2.5 (never below 1.3); intervals 1 day, 6 days, then interval × ease (A12; FSRS was not chosen:
  `ts-fsrs` needs Node 24, S41, Q2). A wrong answer, a reveal, or a right answer on the second
  attempt is a failed recall: the concept is due the next day.
- Home shows a Review card only when concepts are due; a review session is up to 8 items from due
  concepts, one item per concept first. Review counts toward streak; it pays XP once per due
  concept per cycle (§5.7). SM-2 intervals are capped at 365 days.

### 5.9 Daily challenge — Live (L8)

5 items a day from lessons the learner has finished (a newcomer gets items of the first two
lessons). The date picks the items, so they are the same all day. One attempt per item, no timer
(A25; the PRD allowed a timer here). Pays 30 XP once a day. The result is a grid of right/wrong
squares that does not reveal the questions, shareable as an image card. Last 31 results are kept.

### 5.10 Revision mode — Live (L9)

From the skill map: pick one or more units and a length of 10 or 20 items; one mixed session,
weakest concepts first, including units not finished yet. Items pay their one-time XP if never paid
before. Meant for exam revision.

### 5.11 Jump test — Live

Every track after Beginner has a jump-test card on the map. 10 items: the first item of each
teaching lesson of the previous track, taken unit by unit in turn. One attempt per item.
**8 of 10** right opens that track and every track before it. Pays no XP and does not change
mastery or the streak. For accounts the server decides the pass from stored attempts of the last
24 hours; the app can only report answers. Novices are not overwhelmed and experienced users are
not bored.

### 5.12 Pedagogical principles

| Principle | Research basis | In the product |
|---|---|---|
| Read and trace before writing | Novices are weak at predicting output; tracing and explaining correlate with writing ability (S27, S28) — correlation, not causation | Every concept opens with prediction and tracing; writing comes last |
| PRIMM | PRIMM learners outperformed a control group, 493 students in 13 schools (S29) | Item order inside a lesson |
| Elaborated feedback | Effect size 0.49, versus 0.05 for right/wrong only (S30) | An explanation per wrong option |
| Misconception-based distractors | Each distractor should encode one real misconception (S31) | A `misconception` per wrong option |
| Parsons without distractors for novices | Faster than writing with similar gains (S32); distractors cut completion by 26% with no transfer benefit (S33) | Line ordering with no extra lines |
| Retrieval and spacing | The only two techniques rated "high utility" (S34); in programming courses the effect is modest, about 1–2% on exam scores (S35) | Review; no promise of miracles |
| Avoid seductive details | Appealing but irrelevant details hurt learning, mostly for novices (S36, snippet) | The mascot is off screen while solving |
| Time pressure | Evidence mixed; no study of novices found (S37) | **No timer in lessons**; timers only in games |
| AI tutoring | Unrestricted LLM access harmed performance once removed; a hint-only tutor reduced the harm but did not beat control (S85, snippet) | No free chat, no "solve it for me" (§5.13) |

Adaptive learning is the light version only: review by mastery and jump tests; no per-user path
engine (§14.3).

### 5.13 "Explain my mistake" (AI) — Behind a flag (R5, D6)

- **First layer, no live AI, always on:** the three hints and the per-option explanations, written
  in advance and verified.
- **Second layer, live AI:** only on a wrong `CODE_WRITE` answer, where the answer is free code. An
  account taps "Explain my mistake"; the backend sends **only** the item, the reference solution
  and the learner's code (no personal identifiers) to an OpenAI-compatible chat endpoint described
  by configuration (base URL, key, model), trying a primary then a secondary provider (A34:
  Cloudflare Workers AI, then Groq); 8 s timeout. The mascot shows `think` while waiting.
- The reply is at most 80 words, in the UI language with code left as is, and is dropped if it
  contains the reference solution or any meaningful line of it (whitespace-normalised) or is too
  long.
- **Limits:** registered users only; 10 explanations per user per day (the limiter answers "no
  explanation", not an error).
- **Silent fallback:** flag off, no provider, quota out, provider error, timeout, a failed check or
  the daily limit → nothing extra is shown; the pre-written explanation stays. No error message.
- Mastery, review scheduling and jump tests never call a model, free or paid (D6).
- Unlocked by `AI_EXPLAIN_ENABLED=true` plus provider settings (H4). Provider choice and limits:
  A19; free-tier limits were read on 14 November 2026 and must be re-read before launch. The privacy
  policy must say the learner's code goes to the provider.
- The button shows only when the server reports the feature available (`explainMistakeAvailable`
  on `GET /content/map`: flag on and a provider configured). Fixed 2026-12-06 (G4).

---

## 6. Retention, profile and social

### 6.1 Achievements — Live (P1)

Principle: badges for **demonstrated skill**, not presence; few and meaningful; a clean geometric
emblem style, not cartoon stickers. 25 badges in 5 groups; earned ones in colour, the rest as
silhouettes with their rule; each can be shared as an image card. Learning badges are computed from
progress; game and social badges are recorded by the server.

| Group | Badges |
|---|---|
| Mastery (10) | 1 / 5 / 15 units mastered; 10 / 25 / 50 concepts mastered; each of the 4 tracks completed |
| Persistence (5) | Streak of 7 / 30 / 100 days; 7 / 30 daily challenges |
| Competition (4) | 10 / 50 ranked wins; reaching the Rapids tier; winning a room of 4 |
| Social (1) | A 14-day Friend Streak |
| Rare (5) | Passed a jump test; 10 / 50 flawless lessons; a flawless lesson in every unit of a track; every track completed |

The PRD's example "50 `FIX_BUG` items right on the first attempt" was not built as a badge.
Pinning up to 6 badges to the profile: **Not built** (`User.pinnedAchievementCodes` exists, unused).

### 6.2 Reminders and push notifications

- **Smart local reminder — Live (R2, A27).** A local notification at 19:00 for each of the next
  7 days, rescheduled when the app opens or a lesson ends; none today once the daily goal (1 lesson)
  is met. Works for guests. On/off in Settings. The OS permission is asked when the first reminder
  is scheduled, never at launch.
- **Server push — Live behind `PUSH_ENABLED`** (S5). Delivery to phones waits on H6 (an `eas init`
  `projectId`, APNs and FCM keys, and an EAS build); `EXPO_ACCESS_TOKEN` is optional (only for Expo's
  "Enhanced push security"). The app registers its Expo push token and time zone
  (`POST /api/push/tokens`) once an account is signed in and the OS permission is already granted;
  `GET`/`PATCH /api/push/settings` read and change the four per-kind switches in Settings (game
  invitations, friend requests, streak at risk, league results). The package
  `@project/push-notifications`, used by the backend and `io/`, sends through Expo in batches of 100,
  reads the receipts after 15 minutes and forgets devices Expo no longer knows.
  - **Events:** an invitation to a friend who is not in the app; a friend request and its
    acceptance; a streak at risk, or else the longest Friend Streak at risk, at 21:00 learner time;
    last week's league place on Monday at 10:00.
  - **Rules:** nothing from 22:00 to 08:00 on the learner's clock (time zone from the device);
    nothing about a user either side blocked; each kind can be switched off; at most one retention
    push a day (streak, Friend Streak, league), claimed before sending; text in the recipient's
    stored language (A10, Q13). Tokens are removed on sign-out and on account deletion. The app
    never asks for the OS permission by itself: it is asked with the first local reminder or when a
    kind is turned on in Settings. A tap opens the matching screen (play, home, friends, league,
    a profile). Push needs a development build, not Expo Go on Android (S81).
  - **OPEN OWNER CHOICE:** the 21:00 streak push and the 19:00 local reminder can both arrive on the
    same day. Keep both, or have the server push replace the local reminder for signed-in learners?
- **In-app:** a game invitation shows as a banner on any tab while the app is open, and in the Play
  tab's invitations.

### 6.3 Profile — Live (accounts only; S1)

- **Own profile (Profile tab):** avatar, username, GitHub link if connected; three measures (XP and
  level, duel rating and tier — "n ranked games to go" during placement — and current and best
  streak with freezes); achievements summary ("n of 25 badges"); a 12-week activity map (GitHub
  style, one cell per practice day); per-track progress; three strongest and three weakest concepts
  (owner only); games (wins, losses, draws, last 10: place, players, points, opponents) — this is
  the match history (M7). Settings sit behind the gear. A guest sees the "Save your progress" card.
- **Another learner's profile:** username and avatar, level, rating, bio, GitHub, subject to their
  privacy; buttons to add or remove a friend, invite to a duel, Friend Streak, block, report.
- **Not built:** editing a bio (up to 160 characters; shown, but no screen or API sets it); a
  presence badge in the profile header; pinning up to 6 badges; friends count and mutual friends;
  showing public repository and follower counts (stored with consent, §6.9).
- **Account deletion:** the deleted participant of a past game becomes anonymous and the game is
  kept for the others (`MatchParticipant.userId` set to null); friendships, blocks, identities and
  push tokens are deleted.

### 6.4 Privacy, block, report and filtering — Live (S3)

**Privacy settings** (Settings; defaults in bold):

| Setting | Options |
|---|---|
| Who sees my profile | **Everyone** / friends only / nobody (friends-only shows a non-friend just username and avatar) |
| Who can send me a friend request | **Everyone** / only people with my code |
| Appear in search | **Yes** / no |
| Show online status | **To friends** / to nobody |
| Who can invite me to a game | **Friends** / nobody |
| README badge | on / **off** |

No API response about another user ever contains an email (one function filters every route that
returns another user by privacy and block).

- **Block** removes the friendship and stops profile views, requests, invitations, room entry and
  matchmaking both ways; open invitations across a block are hidden and refused when answered.
  Blocking mid-game applies from the next game. **Unblock — Live:** Settings → Privacy → Blocked users
  lists the users the learner blocked (usernames only), each with Unblock after a confirmation
  (`GET /api/social/blocks`, `DELETE /api/social/blocks/:id`, `BlockedUsersScreen`). It lifts only
  the learner's own block, and the friendship does not come back.
- **Report** a username, avatar, bio or in-game behaviour: stored for a manual review queue; no
  moderation tool or owner yet (H3, Q5) — **Partly built**. (Item reports, §8.11, count only from
  learners who answered the item.)
- **Filtering:** an English banned-word list for usernames (`packages/user-credentials`), applied
  on register and on change. **Not built:** the Hebrew list and where it may live (H11, Q13); bio
  filtering waits for bio editing; no avatar filtering or moderation.
- **No free chat** anywhere **[RECOMMENDATION]**; in-game communication is 6 preset reactions.

### 6.5 Friends and Friend Streak — Live (S2)

- Your 8-character friend code (fixed, survives a username change), a share link
  (`platyko.com/f/<code>`) and a QR code; search by username prefix (at least 3 characters, up to
  20 results; hidden and blocking users never appear; a lower-case prefix index, no search engine);
  add by code; incoming and outgoing requests; "played recently" (opponents of your last 10 games).
- Requests: send, accept, decline (silent: the sender is not told; a new request inside the 30-day
  cooldown is answered "sent" but not delivered), cancel. Two users requesting each other: the
  second request accepts the first.
- Limits: 20 pending outgoing requests, 200 friends **[ASSUMPTION]**, 30 days before asking again
  after a decline; 30 searches a minute, 60 requests and 20 reports an hour.
- The friends list is sorted by presence (online, in a game, offline) with an invite button for
  online friends.
- **Friend Streak [RECOMMENDATION, S4]:** turn it on per friend (at most 5 at once): consecutive
  days on which both practised; no shared activity needed.
- **Not built:** mutual friends; a Profile-tab dot for a new request (no in-app dot; the push
  notification is Live, §6.2); Friends inside the Play tab (§15.3).

### 6.6 Presence and invitations — Live (S4, S5 in-app part)

- **Presence:** online (an active `/play` connection) / in a game (match or lobby) / offline, sent
  to friends only, checked every 3 s. (The PRD said "only on change"; the server checks every 3 s
  and sends to friends only.)
- **Duel invitation:** one open invitation per sender; expires after 60 s; both must be online and
  not in a game ("@user is in a game right now" otherwise); allowed only if the recipient allows
  invitations and neither blocked the other. **Room invitation:** valid 10 minutes (the PRD said
  "while the lobby is open").
- Online recipient: an in-app banner and the invitations list (measured 11–38 ms on a local
  network). Offline recipient: push, Live behind `PUSH_ENABLED` (delivery needs H6).

### 6.7 Weekly league — Live (accounts only; R4, A35)

Monday to Sunday by the learner's calendar day. The first XP of the week (lesson or game) enrols
the learner in a group of up to 30, among learners in the same activity band by last week's XP
(under 150, under 600, under 1,500, or more). Ranked by weekly XP; equal XP shares a rank. Home
shows a league card; the league can be left (and rejoined) in Settings, which removes the learner
from this week's group at once and hides it from Home. The game server credits match XP by the
UTC date; XP merged from a guest snapshot does not count. No promotion or relegation between weeks
(Brilliant uses 10 tiers, S9; not adopted). Hard precondition, met: the trustworthy XP model
(§5.7). Risk: no independent study of leaderboard pressure was found, hence the opt-out.

### 6.8 Share cards — Live (A37)

A 1080 × 1350 image drawn on the device with Skia (logo, headline and line in the UI language,
squares for the daily challenge, site name) and shared through the system sheet: daily challenge
result, game result, an achievement. Android, and any drawing failure, share the same content as
text. Friend codes and room codes share as text. No direct social-network integration.

### 6.9 GitHub and the README badge (P2)

**GitHub — Behind a flag.** Sign in with GitHub, link GitHub to an existing account (Settings),
show the GitHub username on the profile, disconnect (deletes all stored GitHub data; refused when it
is the only sign-in). Scopes `read:user` and `user:email` only (S76). The code-for-token exchange
happens on the server (GitHub requires `client_secret` even with PKCE, S77); the app uses PKCE and
holds no secret. GitHub has no ID token: the server calls `/user` and `/user/emails` and uses only a
primary, verified address. The GitHub token is not stored after the profile is read (so expiring
tokens, S78, do not matter). Identities live in `AuthIdentity` (several providers per account).
App Store 4.8 asks for a privacy-preserving option beside third-party sign-in; Sign in with Apple
exists **[ASSUMPTION: no new obligation]** (S80). Unlocked by `GITHUB_SIGN_IN_ENABLED=true`,
`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` (H7); until then the button and setting are hidden.
Public repo and follower counts are stored with consent but not shown (**Not built** in the UI).
**[REJECTED]:** any repository access; writing to GitHub (gist, commit).

**README badge — Live.** When turned on in Privacy, `GET /api/badge/<username>.svg` returns an
image with username, track, tier and streak; otherwise 404. Off by default; shows only what the
user approved.

---

## 7. Multiplayer — Live (accounts only)

### 7.1 One engine, three modes

One engine (`packages/match-engine`, `io/src/socket/play`) supports 2 to 4 players; every mode is a
configuration of it **[RECOMMENDATION, built]**. The server owns the clock, checks answers and
reveals the right answer only when a round ends. Each player sees the options in their own order.

| | Ranked duel (M1) | Friends duel (M2) | Private room (M3) | Ghost practice (M6) |
|---|---|---|---|---|
| Players | 2 | 2 | 2–4 | 1 + a recording |
| How to enter | Matchmaking queue | Invitation to a friend | Code, link or invitation | Offer after 25 s in the queue |
| Rated | Yes (Glicko-2) | No | No | No |
| Rounds | 5 | 5 | 5, 7 or 10 (host's choice) | As recorded (5) |
| Track | Chosen on the Play tab | The inviter's | The host's | The queue's |
| XP | Yes | Yes, daily cap | Yes, daily cap | Participation only, daily cap |

**Rules common to every game:**

| Rule | Value |
|---|---|
| Countdown before round 1 | 3 s, from one absolute server timestamp |
| Time per round | the item's limit (15–45 s, default 30 s); Output Race 15 s |
| Attempts per round | 2 (down from 3 in the old duel, to stop guessing) |
| Points for a right answer | `round(1000 × (1 − time/limit ÷ 2))`: 1,000 instant, 500 at the buzzer |
| Second attempt | half points; wrong or no answer: 0; never negative |
| Latency credit | half the player's ping as the server measures it, at most 250 ms (§7.2) |
| Pause between rounds | 3.5 s (answer, own time and points, standings in a sheet; the PRD said 4 s) |
| Tie-breakers | points, then right answers, then less time on right answers; still equal = shared place |
| Disconnect | seat kept 20 s, the game does not pause; on return the full state is resent |
| Leaving | ranked last; the game goes on while 2 players remain |
| Items | duel-eligible `LIVE` items of the chosen track, unseen in each player's last 20 games first |
| Reactions | 6 presets (wave, nice, wow, think, oops, gg), at most one per 2 s |
| Answer faster than 400 ms | stored as an anti-cheat flag for review |

### 7.2 Scoring **[REQUIRED: fair and transparent]**

One system for every mode, after Kahoot's documented formula (S23). Each player answers on their
own; a round ends when everyone has answered or the timer runs out. Time is measured on the
server, from sending the question to receiving the answer; the client's own time is never used.
**Latency credit** (fixed 2026-12-06, G8): the io server sends its own `play:ping` on every `/play`
connection (at once, then every 5 s) and times the app's echo; a player's ping is the median of the
last 5 round trips, capped at 500 ms (`measuredPingMs`), and is read for every seat when a game
starts. The client never reports a number; delaying the echo gains at most the 250 ms cap.
**[ASSUMPTION]**: no primary source on latency compensation for quiz scoring was
found; the value needs real-world testing (Q12). **Transparency:** after each round every player
sees their own time and points; the "How scoring works" screen explains the formula with examples
computed by the engine's own `pointsForAnswer`. **Tie-breakers [REQUIRED]** as in §7.1; in a rated
game a shared place is a draw, which is a valid Glicko-2 result. Only who has already answered is
shown during a round, never whether they were right.

### 7.3 Ranked duel: rating, matching, tiers **[REQUIRED]**

- **Rating:** Glicko-2 for ranked duels only (public domain, two-player, S59): rating 1500,
  deviation 350, volatility 0.06. Rooms of 3–4 are unrated: Glicko-2 does not support them, and
  TrueSkill (S60) adds complexity not justified among friends.
- **Placement:** the rating is hidden until 5 rated games ("n ranked games to go").
- **Tiers** (river-themed): Stream < 1300, Creek 1300, River 1450, Rapids 1600, Delta 1750,
  Ocean 1900.
- **Matching:** same track; never across a block; rating gap within 100 points either way,
  widening by 50 every 5 s of waiting; both players must be inside each other's window. *Conflict
  (§15.3):* the PRD's criterion M1 applies the window "after 5 placement games"; the code applies
  the same window to placement players too.
- **Ghost offer** after 25 s with no opponent (§7.4).
- **Limits:** the same two players are rated at most 3 times a day. **Leaver cooldown** (A32):
  from the 3rd ranked game left within 24 hours, the queue refuses for 5 minutes, doubling with
  each further leave (values to be calibrated, Q12). Leaving a rated game counts as a loss.
- A game nobody scored in is a draw that pays participation XP only (A32).

### 7.4 Ghost practice — Live (accounts only)

After 25 s in the ranked queue the app offers a game against a recording of another player's
latest real ranked game on that track (same items, their answers and times), after QuizUp (S26).
Labelled "Practice against a recording of {name}"; nothing is hidden. Unrated, not counted as a win
or loss, participation XP only. It replaced the old self-play "solo" duel that inflated wins
(Appendix B). *Conflict (§15.3):* the PRD let guests play it.

### 7.5 Friends duel — Live

Invite an accepted friend from their profile, the friends list or the results screen (only if they
allow invitations and neither blocked the other). 1 v 1, 5 rounds, the inviter's track, unrated.
One open invitation per sender; it expires after 60 s; both must be online and not in a game.
Decline and expiry are not told apart for the inviter, to avoid awkwardness.

### 7.6 Private room and lobby — Live

- **Create** with track, variant, 5 / 7 / 10 rounds and 2–4 players.
- **Code:** 6 characters from a 31-letter alphabet without look-alikes (no 0, O, 1, I, L),
  generated on the server and checked against active rooms, always shown left-to-right. Shareable
  as `https://platyko.com/r/<code>`: opens the lobby when the app is installed, otherwise the store;
  needs a verified domain plus `associatedDomains` and `intentFilters` configuration (S82, H8); the
  app scheme works today.
- **Lobby:** player list with host mark and Ready state; everyone marks Ready; the host starts with
  at least 2 players, all ready; the host can remove a player; if the host leaves the
  longest-present player takes over; an idle lobby closes after 10 minutes; a disconnected player
  keeps their lobby seat 15 s. Friends can be invited into the room (invitation valid 10 minutes).
- **Countdown [REQUIRED]:** one start timestamp 3 s ahead; every device counts to that instant.
- **Live leaderboard [REQUIRED]:** standings after each round. **Not built:** the PRD's
  place-swap animation and per-player avatars and levels in the lobby list.
- **End:** a podium with the top three, a full table, "Play again" and "Back to lobby"; the same
  room reopens for those who stayed. Unrated.
- **Not built:** a per-user limit on room-join attempts (the general event limit applies);
  refusing to create a room when the track's eligible pool is smaller than the rounds (the pool is
  filled with already-seen items instead).

### 7.7 Disconnect, reconnect and leaving **[REQUIRED]**

| Situation | Behaviour |
|---|---|
| Disconnect mid-game | 20 s grace; the game does not pause; timers keep running |
| Return within the grace | The server resends the full state (round, item, time left, scores, attempts left); a missed round scores 0 |
| No return, 2-player game | Ranked last: the opponent wins |
| No return, room of 3–4 | Marked "left", ranked last; the game continues; it ends if one player remains |
| Deliberate leave | Same as no return, at once (the app asks for confirmation) |
| Disconnect in the lobby | Removed after 15 s |
| One socket of several closes | Nothing happens while another socket of the user is connected: disconnect handling runs only when the user's last socket closes, and an old grace timer is cleared before a new one (H-2) |
| The game ended during a drop | `play:sync` carries the last game, so the app shows its real result; a player removed after the grace is told so (M-9) |
| io restart or crash | Games live in memory and end; every `/play` connection gets `play:sync` and the app drops what the server lost, says so, and rejoins a queue it was in (A29). A failing handler, loop or timer is caught and logged and the request answered `unavailable`; an unhandled rejection is logged, never fatal (H-1) |

Socket.IO's Connection State Recovery is an optimisation only (the docs say it "will not always be
successful", S61); the source of truth is the state the server sends on every reconnect. Grace
values are calibration values (Q12). **Partly built:** the PRD's graceful shutdown that waits up to
6 minutes for running games — the io process closes sockets with a 10 s cap and relies on
`play:sync` recovery instead.

### 7.8 Anti-cheat and synchronisation **[REQUIRED]**

| Threat | Measure | Status |
|---|---|---|
| Reading the answer off the network | The right answer is sent only at round end (tested); a round carries an opaque round token, never the item id, so the item cannot be looked up during the round (H-3) | Live; residual risk §12.6 |
| Faked time | Time measured on the server only | Live |
| Memorising questions | Pool of at least 200 items (386 eligible); unseen in last 20 games first; options shuffled per player on the server | Live |
| Answering too fast | A right answer under 400 ms is stored as a flag; review above a threshold | Flag Live; review tool Not built |
| XP farming between two accounts | 5 XP-paying unrated games a day; a pair rated at most 3 times a day | Live |
| Several connections for one user | One active game per user ("You are already in a game or a room"): entering a room or game leaves the ranked queue and withdraws the user's own duel invitations, and a second game is refused (S-4); every socket of the user receives the game; at most 5 sockets per user | Live; no "you continued on another device" message |
| Expired or revoked token | Expiry and `tokenVersion` checked on every connection; every socket keeps its token version, re-checked every 15 s and at queue join, room create and join, invite accept and every game start; a revoked or deleted session is disconnected (S-2). The app renews an expired token before the handshake (M-6) | Live |
| Outside help (search, AI) | Cannot be fully prevented; short timers and code-reading items reduce it | By design |
| Event flooding | A minimum interval (150 ms) per event on every socket; reactions one per 2 s; at most 5 sockets per user; 10 wrong room codes in 10 minutes lock joining and peeking for a while (L-7) | Live (interval per socket, bounded per user by the socket cap) |

**Synchronisation:** all players get the same item in the same emit; the app shows time left from
the server's timestamps on its monotonic clock, and a deadline that looks past on arrival (a phone
clock ahead of the server) counts as a full round (M-20); the server is the only authority (S64).
An answer is acknowledged and idempotent per attempt, resent after a reconnect, and a missing ack
clears the spinner with a notice (M-8). An app in the background for 5 s counts as disconnected
and opens a fresh socket on return (M-7). Every socket payload is
type-checked and malformed input is ignored.

### 7.9 Variants and extra modes (M8; rooms only)

A game whose track holds too few items for its rounds is refused (`pool-too-small`) at room
create and start, queue join, duel invite and ghost; `play:pools` tells the app the pool size per
track and variant, and the app offers only variants and round counts the track can fill (C-1).

**Reverse (A33).** The seed derives rounds from `CODE_WRITE` items checked in the sandbox that judges
learners: an item qualifies when one of its tests is passed by the reference and failed by two wrong
solutions, so exactly one of three functions produces the shown result. The test and the two wrong
solutions are stored in `Item.reverseTestIndex` and `Item.reverseWrongSolutions`; nothing is
authored by hand, and the precheck rejects a hand-written `REVERSE` item. The player sees the call
and its result and picks one of three functions: 45 s a round, two tries (like every round), options
in a per-player order, round tokens as in every game. Pools on the current bank: Beginner 16,
Intermediate 26, Advanced 23, Expert 5 (so Expert only in 5-round rooms).

| Mode | Description | Status |
|---|---|---|
| Classic | Mixed items of the track | Live |
| Bug Hunt | `FIX_BUG` items; everyone sees the same buggy code; only the buggy line is asked; fastest scores most | Live |
| Output Race | `PREDICT_OUTPUT` items, 15 s each | Live |
| Reverse | Only input and output are shown; pick which function produces them (after Clash of Code, S25) | Live (A33) |

**[REJECTED]** Weekly tournaments: they need many simultaneous players, which do not exist at
launch; the weekly league gives the same motivation. **[REJECTED]** Study Groups: rooms, the friends
list and the league cover a course group's needs without membership, permissions and moderation.

### 7.10 Game XP and the Play tab

**XP from games:** 10 for taking part, +20 for first place with points (not for ghost games, not
for leavers). Unrated games (friends, rooms, ghost) pay XP for at most 5 games a day. Game XP counts
toward the weekly league but not the streak.

The Play tab is one component that shows what the server says the player is in (results, game,
lobby, queue, waiting invitation, start) (A28), so a relaunch or reconnect lands on the right
screen; a game that starts opens the Play tab unless a lesson is open; the tab bar hides during a
game. A round shows the lesson's answer inputs through a redacted view of the item, and the answer
and standings sit in a bottom sheet between rounds (A30). Historical games: the profile shows the
last 10; full replay of past games is **Not built**.

---

## 8. Content: the question bank

### 8.1 Principles

- **Agent-authored and agent-verified [DECIDED, D4].** The AI agent writes every item and runs the
  verification (§8.6–8.7) and originality checks (§8.10).
- **One bank (C1).** Lessons, the daily challenge, revision, jump tests and multiplayer draw from
  the same items.
- **Written from a unit specification** (concepts, prerequisites, misconceptions, references),
  never from a source's wording.
- **Written in English.** Item text (prompts, options, explanations, hints) is authored and verified
  in English; a Hebrew translation per unit is served where it exists (§9.10, Q10).
- Only behaviour defined by the ECMAScript specification is used.

### 8.2 Item data structure **[REQUIRED]**

Implemented in `packages/content-model` (types, shared answer checker; A3) and validated by Zod in
`tools/content`. The PRD outline, kept as the contract:

```ts
type Item = {
  id: string;                 // stable and readable, e.g. "int.closures.loop-var.predict-01"
  track: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT";
  unit: string;  concept: string;  prerequisites: string[];
  format: "PREDICT_OUTPUT" | "TRACE" | "PARSONS" | "FILL_BLANK" | "FIX_BUG" | "CODE_WRITE" | "CONCEPT_MCQ";
  difficulty: 1 | 2 | 3 | 4 | 5;
  prompt: string;
  code?: string;              // up to 12 lines of up to 36 characters (stored as an array of lines, A1)
  options?: { text: string; correct: boolean; feedback: string; misconception?: string }[];
  solution: {
    expectedOutput?: string;  // PREDICT_OUTPUT, TRACE (for TRACE also the probed value, A21)
    lineOrder?: number[];     // PARSONS
    blanks?: string[][];      // FILL_BLANK: accepted answers per blank
    bugLine?: number;         // FIX_BUG
    tests?: { input: unknown; expected: unknown }[]; // CODE_WRITE
  };
  explanation: string;
  hints: [string, string, string];
  trace?: TraceStep[];        // generated by execution, never hand-written (stored apart, A2)
  reference: { title: string; url: string; source: "MDN" | "ECMA-262" };
  duelEligible: boolean;
  timeLimitSec?: number;      // duel-eligible items only
  status: "DRAFT" | "LIVE" | "FLAGGED" | "RETIRED";
  provenance: { author: string; version: number;
    originality: { result: "PASS" | "FAIL"; maxSimilarity: number; checkedAt: string };
    verificationRunId: string }; // the clean run that made this version LIVE
};
```

Before launch an item id may change when its format must change (the format slug is part of the
id); after launch ids are frozen (A31).

### 8.3 Bank size and current bank (C6)

| Track | Units | Items per unit | Target | Authored |
|---|---|---|---|---|
| Beginner | 8 | 24 | 192 | 192 |
| Intermediate | 8 | 24 | 192 | 192 |
| Advanced | 7 | 20 | 140 | 140 |
| Expert | 5 | 16 | 80 | 80 |
| **Total** | 28 | | **604** (at least 200 duel-eligible) | **604** (386 duel-eligible) |

By format: 144 `PREDICT_OUTPUT`, 96 `CONCEPT_MCQ`, 82 `CODE_WRITE`, 80 `FIX_BUG`, 78 `FILL_BLANK`,
64 `TRACE`, 60 `PARSONS`. 28 unit files under `content/units/<track>/`; 112 concept cards. Every
item has 3 hints, per-option feedback, an MDN or ECMA-262 reference (C4), and a trace generated by
executing it (`content/generated/traces/`). The 121 items of the old app (90 exercises, 21 puzzles,
10 duel questions) were converted into the units they belonged to and passed the same gates (A9);
the legacy map and `legacyKeys` were removed on 2026-12-06 together with the old tables.

### 8.4 Authoring (summary; rules in `content/README.md`)

1. **Unit specification:** concepts, prerequisites, common misconceptions, MDN and specification
   references. No peer-reviewed study of JavaScript-specific misconceptions was found, so the list
   comes from teaching experience and is corrected from distractor data after launch
   **[ASSUMPTION]**.
2. **Drafting** from the specification, with an explanation per wrong option. Rules: every snippet
   is new (own names, values, structure); banned in snippets: `Math.random`, the current date and
   time, locale-dependent formatting, `Intl`, error-message text, engine-specific APIs, timer races
   that depend on exact delays; at most 12 lines × 36 characters; `PARSONS` at most 8 lines so every
   ordering can be executed.
3. **Verification** (§8.6–8.7) and **originality** (§8.10).
4. The exact prompts for the author, the solver and the reviewers are stored in
   `content/verification/prompts/` (A23).

The full authoring rules — per-format rules, lesson recipes, the difficulty table and "how to
count", the four testable rules of A40, per-format hint rules, the canonical console format (A5),
the execution model — live in **`content/README.md`** and are not repeated here.

### 8.5 Storage and lifecycle

- Items are files in the repository (`content/units/<track>/<nn>-<unit>.json`: unit
  specification, source ledger, four lessons with concept card and item ids, the items; A1),
  checked in CI and loaded into the database by the seed. No content-management system. Run logs
  sit beside them.
- **Lifecycle:** `DRAFT` → `LIVE`; `FLAGGED` (5 counted reports in 7 days, §8.11); `RETIRED` (removed from the
  files; never deleted, so history resolves). Production serves only `LIVE`; development serves
  `DRAFT` too (`content.serveDrafts`).
- An item's version changes with its content; old attempts stay tied to the old version and are
  left out of the new version's analysis.

### 8.6 Verification gates (C2)

Commands: `npm run content:verify` (`tools/content`). CI runs the pre-check and Gate A on every
change; Gates B, C and D run in the verification loop.

| Gate | Nature | What it checks |
|---|---|---|
| **Pre-check** | Mechanical | Schema (three hints, a reference, size limits); banned constructs; duplicates (normalised-code hash and text similarity across the bank); reference URL returns 200; originality against the source ledger (§8.10); trace length ≤ 60 steps (A7); further rules added during the passes (e.g. `misconception-unused`, `parsons-output-unnamed`, difficulty never falls within a lesson) |
| **Gate A — execution** | Mechanical | Every snippet is executed and the result decides. `PREDICT_OUTPUT`/`TRACE`: output equals the stated answer, every distractor differs, exactly one option right. `PARSONS`: the stated order gives the output and **every** ordering is executed (other correct orders are accepted or the item is rewritten). `FILL_BLANK`: each accepted fill gives the output, each distractor fill differs or throws. `FIX_BUG`: the bug gives a wrong result, the fix the right one, each wrong fix still fails. `CODE_WRITE`: the reference passes every test and deliberately wrong solutions each fail one. `CONCEPT_MCQ`: the snippet shows the behaviour the right option states. Traces are generated from this execution (A6). Snippets run in `node:vm` in a worker with a wall-clock limit, virtual timers and V8's own microtasks (A4); trusted authored code, so not isolated-vm |
| **Gate B — logic** | Mechanical comparison | A blind solver agent gets the item without the answer, the correct flag or the explanation, derives the answer and states output and final values; compared mechanically with Gate A (A22) |
| **Gate C — clarity** | Independent review | A reviewer who has not seen the authoring reasoning or the solver's work checks ambiguity, more than one defensible answer, trick wording, outdated or engine-specific behaviour, misleading explanations, the accuracy of every wrong-option explanation, hints that give away or mislead |
| **Gate D — difficulty and fit** | Independent review + scan | Belongs in its unit, matches its difficulty, relies only on declared prerequisites; a construct scan flags constructs outside the prerequisites |

Gates B, C and D run as fresh sub-agents that receive only exported, redacted item files; their
findings are written to files and compared by `tools/content` (A14); each agent takes a batch of
units, about 100 items for B and C and about 200 for D, 15 agents a pass (A24).

### 8.7 Release rule (current, changed 2026-12-06)

- A **full pass** runs the pre-check and every gate over the **entire** bank (a fix can create a
  duplicate or break a prerequisite elsewhere). Gates B, C and D use fresh agent contexts on every
  pass.
- **Gate C and D findings are claims of one reviewer.** Each claim goes to an independent
  confirmer agent (`content/verification/prompts/confirmer.md`) that sees the claim and the same
  input but not the severity given, and tries to refute it. A claim **counts unless the confirmer
  rejects it**; a claim with no valid confirmer verdict counts as BLOCKING. Pre-check, Gate A and
  Gate B findings are mechanical: they always count and are always BLOCKING.
- Every counted finding is classed:
  - **BLOCKING** — any correctness or quality issue: a wrong answer, a revealing or wrong hint, a
    difficulty error, an originality problem, and the like. When the reviewer and the confirmer
    disagree on severity, the stricter one wins. Any doubt is BLOCKING.
  - **MINOR** — wording or style only; the content is correct and nothing is revealed or
    misleading. Nine categories are always BLOCKING (`ambiguous-prompt`,
    `multiple-defensible-answers`, `trick-wording`, `outdated-or-engine-specific`,
    `misleading-explanation`, `wrong-unit`, `difficulty-mismatch`, `undeclared-prerequisite`,
    `recipe-mismatch`); only `bad-hint`, `inaccurate-option-feedback` and `other` may be MINOR.
- **The bank is releasable after three consecutive full passes over the same bank content hash,
  each with zero counted BLOCKING findings and run with `--complete`.** MINOR findings are allowed
  and logged. Passes 1-29, written before severities existed, count every finding as BLOCKING.
- The run log of the releasing pass records the bank content hash; the seed loads items as `LIVE`
  only when the hash of the content being loaded equals it, and the run logs are committed.

This replaces the PRD's rule ("repeat until a full pass has zero findings, then at least two more
consecutive clean passes; any finding restarts the count"), which 29 passes showed to be
unreachable as designed (§8.12). The procedure details (how confirmation is recorded, how
MINOR fixes affect the hash) live in `content/README.md`, "Severity and confirmation".

### 8.8 Run log and seed

- Stored under `content/verification/runs/<runId>.json`: run id, start and end time, pass number,
  bank content hash, model and agent ids per gate, a result per item per gate, every finding with
  its resolution, `completeBank`.
- The seed (`npm --prefix backend run prisma:seed`; in production the `seed` compose job, built from
  `tools/content/seed.Dockerfile`, `DEPLOY.md`) refuses to mark items `LIVE` unless the hash
  matches the latest releasing run; otherwise every item loads as `DRAFT`. Any edit to any item
  invalidates the run.
- A `LIVE` item's provenance: author, `PASS` originality, verification run id, reference link
  that returns 200.

### 8.9 What verification proves, and residual risk

| Gate | Nature | What it establishes |
|---|---|---|
| Pre-check, A | Mechanical | Proven for the engine used: the stated answer is what the code produces, distractors are wrong, exactly one option is right |
| B | Mechanical comparison of a blind derivation | Disagreement is always caught; agreement is strong evidence the item reads as it runs |
| C, D | Review | Lowers the risk of ambiguity, misleading explanations and poor level fit; **cannot prove their absence** |

**Residual risk:** correlated blind spots (author, solver and reviewers are AI agents, likely of
one model family; fresh contexts reduce, not remove, this); one engine (Gate A proves V8; other
engines are covered by rule, not execution); explanations and hints are prose (reviewed, not
executed); pedagogical quality is not correctness (only learner data shows it).
**Mitigations:** report-and-remove and item analysis (§8.11); **[RECOMMENDATION]** a human
spot-check of a random 5% per track and a learner pilot of each unit before launch (H9, Q11) — the
only checks that do not share the agents' blind spots; not part of the release rule.

### 8.10 Originality and licensing **[DECIDED]** (C3)

Not legal advice: a lawyer confirms the position before commercial launch (H1, Q1).

- **Rule:** every question is original and safe to publish commercially; the style matches real
  university and quiz-style questions; content is never copied or closely paraphrased.
- **Authoring rules:** sources are used for topic coverage and ordering only, never for wording; no
  snippet is taken from any source, even a permissive one; every item has its own identifiers,
  values and program shape; items are written from the unit specification, not from an existing
  question; short universal idioms (e.g. `typeof null`) are facts, not protected expression (S42,
  U.S. law), but the surrounding prompt, code and explanation are fresh; the reference link is a
  pointer, not a text source.
- **Similarity check:** every source consulted is recorded in the unit's source ledger (URL,
  retrieval date, hash of the fetched text); source text is cached locally in `content/.cache/` and
  never committed; prose (prompt, explanation, hints, feedback) is compared by overlapping word
  sequences; code is compared after normalising whitespace and renaming identifiers; the same
  comparison runs against every other item. Each item records `PASS`/`FAIL` and its highest score;
  `FAIL` blocks it in the pre-check. Thresholds **[ASSUMPTION]** were set in phase 0 from
  known-original and known-copied samples (calibration: Q12).
- **Limits:** compares only against ledger sources and the bank; an AI author can reproduce trained
  text without consulting a source (the authoring rules are the main defence, the check the
  backstop); short common questions on a language fact will resemble others — the check targets
  copied expression, not shared facts.

| Source | Teaches JavaScript? | License | Use |
|---|---|---|---|
| MDN Web Docs and Curriculum (S43, S44) | Yes | Prose CC BY-SA; code samples CC0 | Coverage, ordering, reference links |
| ECMA-262 (S45) | The specification | Permissive notice on the living draft | Authority for behaviour; reference links |
| MIT 6.102 (S46) | TypeScript, not a JS course | CC BY-SA 4.0 | Coverage only |
| javascript.info (S47) | Yes, most complete outline | Based on CC BY-NC | Ordering only |
| Eloquent JavaScript 4th ed. (S48) | Yes | Text CC BY-NC; code MIT | Ordering only |
| The Odin Project (S49) | Yes | CC BY-NC-SA 4.0 | Ordering only |
| freeCodeCamp (S50) | Yes | All rights reserved (no open license in the README) | Ordering only |
| Harvard CS50x (S51) | Week 8 only | CC BY-NC-SA 4.0 | Ordering only |
| CS50 Web (S52) | Yes, weeks 5–6 | CC BY-NC-SA 4.0 | Ordering only |
| Full Stack Open (S53) | Yes, React and Node first | CC BY-NC-SA 3.0 | Ordering only |
| Stanford CS193X (S54) | Yes | All rights reserved; 2023 site | Ordering only |
| You Don't Know JS Yet (S55) | Yes | CC BY-NC-ND 4.0 | Inspiration for depth only |
| Exercism JavaScript (S21) | Yes | MIT | Inspiration for item structure only |

Almost every academic source forbids commercial use, which is why wording and snippets are never
taken from any of them.

### 8.11 Post-launch monitoring (C5)

- **Report** ("something is wrong with this question", four reasons) and **vote** (helpful / not
  helpful) on every item — Live (§5.5).
- **Automatic removal:** 5 reports within 7 days from different learners who answered the item,
  with accounts older than 3 days → `FLAGGED`, out of lessons and the game pool at once, no manual
  action (after Codewars, S19), and an alert is logged for review; one learner may report at most 10
  items a day (S-8, 2026-12-06). A `FLAGGED` item returns only
  as a new version released by a clean run — Live.
- **Item analysis — Live (backend only, A36):** a minute after the backend starts and then daily,
  items with at least 100 first answers (each learner's first answer to the current version) get a
  difficulty index (too hard below 0.2, too easy above 0.95), a discrimination index (top vs bottom
  27% of learners ranked by share of right first answers; non-discriminating at or below 0.2) and a
  weak-distractor flag (a wrong option picked by under 5%). Results go to `ItemAnalysis` for review
  and never change an item's status. Thresholds come from medical education (S58) and are
  recalibrated once data exists **[ASSUMPTION]**. **Not built:** a review screen or owner for these
  flags (with H3).

### 8.12 Verification history

29 full passes have run over the complete 604-item bank (pass 1 on 2026-11-14, pass 29
`run-20261125-230122` on 2026-11-25); consecutive clean passes under the old rule: 0.

| Pass | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Findings | 329 | 123 | 57 | 44 | 20 | 55 | 29 | 22 | 17 | 32 | 30 | 16 | 13 | 21 | 6 |

| Pass | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Findings | 12 | 5 | 9 | 37 | 11 | 11 | 12 | 17 | 12 | 15 | 7 | 21 | 17 | 24 |

Notes: pass 2 had 70 item defects among 123; pass 4 had a clean Gate B; pass 6 had 30 tooling or
non-defect findings; pass 19 was all hints. **What the loop taught** (summary of the work log):
each pass found a new handful of real defects no earlier reviewer flagged, reviewers applied rules
a little more strictly each time, and every fix round introduced a few slips. The response was to
turn recurring finding kinds into testable rules both writers and reviewers apply alike (A40), to
add pre-check rules, to sweep whole formats against a rule (wrong-option beliefs run as programs:
all 400 `PREDICT_OUTPUT`/`TRACE` wrong options matched at commit `fde3a4b`; every format's hints
swept against per-format rules), and to have fresh reviewers check every changed item after each
fix round. Counts stayed between 7 and 24 from pass 22, so three passes with zero findings from
15 sampled reviewers looked unreachable; this led to the rule in §8.7. Next step: pass 30 under the
new rule.

---

## 9. Design system (B1)

### 9.1 Direction: "the river at night" — Live

Drawn from the brand assets (navy, orange, yellow) and the platypus's world, replacing the old
"CYBERDECK" hacker-terminal look (Appendix B): a deep navy background like river water at night
(the splash colour); warm orange — the mascot's bill — for the primary action; JavaScript yellow
for XP and achievements; glowing cyan for special moments only (the platypus's biofluorescence);
rounded surfaces, gentle depth, plenty of air. Dark only: light mode is not planned at this stage
(the app is dark in `app.json`, a dark code view is what the audience expects, and all colours are
semantic tokens, so a light palette later needs no component changes). Tokens:
`mobile/src/theme/tokens.ts`; a lint rule rejects colour literals anywhere else.

### 9.2 Colours — Live

| Token | Value | Use |
|---|---|---|
| `bg.base` | `#080930` | Main background (the splash colour) |
| `bg.surface` | `#12143F` | Cards |
| `bg.raised` | `#1B1E55` | Sheets, raised components |
| `bg.code` | `#0B0C2A` | Code area |
| `bg.deep` | `#04051C` | Far stop of background gradients |
| `brand.primary` | `#FF8A3D` | Primary button, emphasis (deep `#C4571A`) |
| `brand.js` | `#F7DF1E` | XP, stars (deep `#B8A30B`) |
| `brand.glow` | `#21E6F5` | Glow moments, information (deep `#0FA3AE`) |
| `state.success` | `#4ADE80` | Right answer (deep `#1E8A49`) |
| `state.danger` | `#FF4D6D` | Wrong answer (deep `#B3243F`) |
| `text.primary` | `#F4F3FF` | Primary text |
| `text.secondary` | `#B6B8DE` | Secondary text |
| `text.muted` | `#8F92C4` | Labels (A15: the PRD's `#7C7FB0` measured 4.05:1 on `bg.raised`) |
| `text.onBright` | `#080930` | Text on bright fills |

A `scene` group holds drawn scenery and mascot artwork colours. Every text and background pair
meets 4.5:1 (56 pairs tested in `tokens.test.ts`). **Colour never carries meaning alone:** right and
wrong also carry an icon and text.

### 9.3 Typography — Live

| Use | Font | Size / weight / line height |
|---|---|---|
| Display | Rubik | 34 / 800 / 40 |
| Screen title | Rubik | 28 / 800 / 34 |
| Card title | Rubik | 20 / 700 / 26 |
| Body | Rubik | 16 / 500 / 24 (strong: 600) |
| Label | Rubik | 13 / 600 / 18 |
| Button | Rubik | 17 / 700 / 22 |
| Code | JetBrains Mono | 15 / 500 / 24 (small: 13 / 20) |
| Numbers | JetBrains Mono | 17 / 700 / 22 |

One UI family for both languages: Rubik is a rounded sans with Latin and Hebrew glyphs, matching
the rounded wordmark. Fonts load through `@expo-google-fonts` (OFL-1.1; the PRD's open point on
license and Hebrew coverage is settled by use). System text size scales up to 130%
(`MAX_FONT_SCALE`); beyond that the layout is capped so code does not break.

### 9.4 Spacing, radii and depth — Live

- Spacing scale of 4: 4, 8, 12, 16, 24, 32, 48. Horizontal screen margins of 20.
- Radii: chip 8, button 14, card 20, sheet 28 (and pill).
- Depth: three levels only. The primary button has a dark 4 px "bottom lip" that presses in.
- Minimum touch target 48 × 48.
- Direction-aware by default: start and end, never left and right, so screens mirror in RTL.

### 9.5 Code on mobile **[REQUIRED: special emphasis]** (L5)

**Display — Live:** JetBrains Mono 15, line numbers, `bg.code`; syntax highlighting by a small
in-house JavaScript lexer (keywords, strings, numbers, comments, operators, function names; A11,
Q3); the bank rule of at most 36 characters × 12 lines means no wrapping and no horizontal scroll on
a 360-point screen (a horizontal scroll view remains as a fallback); the code area fits its content;
code is always left-to-right in both languages **[DECIDED]**. Tapping a line highlights it where the
format uses lines. **Pinch zoom — Live:** a pinch scales every snippet from its fitted size up to 2× (a longer line then scrolls sideways); one value for the whole app, kept on the device.

**Input — three tiers:**

| Tier | When | Status |
|---|---|---|
| No keyboard | Most items: five of seven formats need no typing (tap, drag, chips) | Live |
| Token chips | `FILL_BLANK`; insert at the cursor, delete chip | Live |
| Code keyboard | `CODE_WRITE`: the system keyboard forced to Latin, left-to-right, no autocorrect, with a token bar: `{ } ( ) [ ] ; = => ' " . , + < > !`, keywords (`return const let if for of === && \|\|`), up to 8 identifiers from the snippet and the entry's parameters, delete, cursor moves, undo (50 steps) | Live |

Research on code input on mobile is thin: the main precedent is TouchDevelop's tap-selected tokens
and custom keypads (S99); no controlled study of chips against a keyboard was found, so this must be
tested with users **[ASSUMPTION]**.

### 9.6 Components — Live

Design-system kit: `AppText`, `LipButton`, `OutlineButton`, `Surface`, `ProgressSegments`,
`Screen` with `AmbientRiver`, `CodeView`, `PressableScale`, `SegmentedChoice`, `TextField`.

| Component | States |
|---|---|
| Primary button | Default, pressed (lip sinks), disabled, loading |
| Secondary button | Outline, no fill |
| Option card | Default, selected (orange border), correct (green with a tick), wrong (red with a short shake), disabled |
| Token chip | Available, placed, returned |
| Parsons line | Rest, dragged (raised with a shadow), drop target |
| Feedback sheet | Correct, wrong on first attempt, solution reveal |
| Map node | Locked, available (pulsing), in progress (progress ring), completed, mastered (glow) |
| Presence badge | Online, in a game, offline |
| Language switch | English, Hebrew |

### 9.7 Motion, haptics, sound **[REQUIRED]**

**Master rule:** every animation illustrates a concept, confirms an action, directs attention, or
celebrates an achievement; anything else does not go in. One prominent animation per screen at a
time.

| Type | Duration | Use |
|---|---|---|
| Micro | 120 ms | Press, selection |
| Transition | 220 ms | Card entering, sheet |
| Emphasis | 360 ms | Right answer, a value updating in the player |
| Celebration | Up to 1,200 ms | Lesson end, win; skippable with a tap |

Springs only where a finger is involved (settle and snap-back 400 ms, sheet 300 ms). **Haptics
— Live:** light on selection, success on a right answer, error on a wrong answer. **Sound —
Live:** three short original sounds (right, wrong, finish), synthesized WAV files, preloaded at
startup and played with `expo-audio`; they follow the phone's silent switch and mix with the
learner's own audio. A Settings switch turns them off; **on by default [DEFAULT the owner can change]**. **Removed:** Matrix rain, the
typewriter greeting, the decorative `system.log`.

### 9.8 3D: where yes and where no **[REQUIRED]**

| Place | Decision | Status |
|---|---|---|
| Mascot | 2.5D from the logo artwork **[DECIDED, D5]**; a real-time 3D model replaces it when a rigged GLB is supplied (§10) | 2.5D Live; GLB Not built (H10) |
| 3D backgrounds and scenes | **[REJECTED]**: no learning value; performance cost | — |
| Buttons with a pressing lip | Yes | Live |
| Cards that flip (solution reveal) | Yes | Live |
| Gentle three-layer parallax on the skill map | Yes | Live (since 2026-11-14; still when reduced motion is on) |
| Badges that tilt with device motion | **[REJECTED]**: decoration only, battery cost | — |

### 9.9 Accessibility and performance **[REQUIRED]**

- **Reduce Motion — Live:** Reanimated animations follow the system setting (S74); press
  transitions dropped; colour changes stay as fades; mascot loops never start and each state has a
  static pose; pulse and shake skipped.
- **Screen reader — Live:** a role and translated label on every interactive control ("Line 2: …",
  "Blank 1, empty", "Chip: %", "Add: …", "Code answer", labelled keyboard keys, option selected
  state, "Hint", "Check"); code is read line by line. An audio pass with VoiceOver itself has not
  been done.
- **Alternative to dragging — Live:** in every drag item the learner can tap a line and then a
  target.
- **Performance budget:** 60 fps on a weak reference device (H5, Q7; unmeasured); animations on the
  UI thread only; at most one animated mascot per screen; mascot loops pause when the app or screen
  is inactive; the mascot ships as a few layer images plus code (no image sequence, no baked
  animation); an optional GLB is loaded only when present.

### 9.10 Language and direction **[DECIDED, D1]** (I1)

English and Hebrew, with full RTL in Hebrew; the learner chooses; code always left-to-right.

- **Choice:** first launch follows the device language when it is Hebrew, otherwise English; the
  switch is on the welcome screen and in Settings (guests and accounts), with a confirmation and an
  app restart (`I18nManager.forceRTL` + `reloadAppAsync`, A17); state is flushed to disk before the
  restart, so lesson position, progress and sign-in survive. Stored on the device for guests and on
  the account for registered users (adopted at sign-in; decides push language).
- **Translated:** all UI chrome (navigation, buttons, labels, settings, onboarding, errors and empty
  states, accessibility labels), achievement names and descriptions, push text, mascot
  speech bubbles; question content where a translation exists (below, Q10). **Not translated:**
  code, printed output and answer text; usernames, room codes and JavaScript terms (`closure`,
  `Promise`), which stay English inside Hebrew sentences.
- **Question content — Being built (2026-12-07, Q10):** one translation file per unit,
  `content/locales/he/<unit>.json` (unit title and summary, lesson titles, concept cards, and per
  item the prompt, explanation, hints and option feedback; option text only for `CONCEPT_MCQ`,
  where it is not the answer). Each item translation names the item version it was written for;
  the seed stores only translations of the current version, so an item whose English changed is
  shown in English until its translation is updated. The app sends its interface language
  (`Accept-Language`) and the server answers with the translation where one exists, English
  otherwise; bank text aligns by its own language. Translations pass the pre-check's structural
  check only, not Gates A–D. Multiplayer stays English. First unit: `values-and-types`.
- **Resource files — Live:** all UI text from `packages/locales` (`en.json`, `he.json`, same keys,
  enforced by a test; used by app and server, A10); no string written in a component (lint rule); a
  missing key fails the build and falls back to English at runtime. The Hebrew files under a
  `locales` folder (`packages/locales/he.json`, `content/locales/he/`) are the only places in the
  repository where Hebrew is allowed (`.githooks/pre-commit`, `.githooks/commit-msg`,
  CI job `language`). Server messages are still English strings mapped to translations in one place
  (`mobile/src/i18n/localizedMessage.ts`); the PRD's server error codes are **Not built**.
- **RTL behaviour — Live:**

| Element | In Hebrew |
|---|---|
| Screen layout, tab order, back arrows, lists | Mirrored |
| Progress bars, lesson segments, map path | Fill and flow from right to left |
| Text alignment | To the start (right) |
| Code blocks, execution player, Parsons lines, token chips, code input | Stay left-to-right, left-aligned (`LtrView`) |
| Option cards whose content is code | Content left-to-right inside a mirrored card |
| Numbers, scores, timers, room codes, usernames | Left-to-right |
| Mixed sentences (Hebrew with an English term or `code`) | Punctuation kept in place: a sentence opening with a Latin word starts with a right-to-left mark (tested); a number with a Latin unit is isolated |
| Mascot | Not mirrored; its position follows the layout |
| Gestures | Horizontal "back" follows the mirrored layout; vertical Parsons drag unchanged |

Screens that mix directions (lesson player, feedback sheet, execution player, match round, lobby,
leaderboard, profile) were walked through in Hebrew on the simulator. The native Sign in with Apple
button follows the device language, not the app's (iOS draws it).

### 9.11 Wireframes (condensed)

English layout; in Hebrew the layout mirrors and labels translate while code stays as drawn.

```
HOME                              PREDICT_OUTPUT ITEM            FEEDBACK (wrong, 1st try)
Hi, Noa            🔥 12  ⚡ 340   ✕   ▓▓▓▓░░░░                     (platypus)  Almost.
      (platypus, idle)            What does this print?          You added 1+2+3. The loop
Week: ● ● ● ○ ○ ○ ○   3/5         1 let count = 0;               starts at i = 0, so it adds
CONTINUE                          2 for (let i=0; i<3; i++){     0+1+2.
Closures · Lesson 2 of 4          3   count += i;                [ Try again ]   [ Hint ]
▓▓▓▓▓▓▓░░░░░  [ Continue ▶ ]      4 }
Review due: 6 items   [Start]     5 console.log(count);
Daily Challenge · ends 14h        [ 3 ]  [ 6 ]  [ 2 ]
Play: [Ranked] [Friends] [Room]   💡 Hint        [ Check ]

EXECUTION PLAYER                  LOBBY                          GAME ROUND
  1 let count = 0;                Room K7M3PQ        [ Share ]   Round 3/7            ⏱ 0:18
▶ 3   count += i;      step 5     Intermediate · 7 rounds        (N✓) (O✓) (D…) (Y…)
Variables                         ★ Noa (host)        ✓ Ready     Which line has the bug?
  count   1 → 3                     Omer              ✓ Ready     1 function sum(arr) {
  i       2                         Dana              … Waiting   2   let total;
Output: (empty)                     + Invite friend               3   for (const n of arr)
◀ Prev    ▶ Play    Next ▶        [ Ready ]  Waiting for all…    4     total += n;
                                                                 5   return total;
                                                                 Tap a line. 2 attempts.
```

The built Home differs slightly: the Play shortcut row is not on Home (Play is a tab), and the
league card sits between Review and the daily challenge.

### 9.12 Empty and error states

| State | Specified | Today |
|---|---|---|
| No friends | Mascot peeks (`hide`); "quiet here so far"; "find a friend" and "share my code" | "No friends yet. Share your code or search for a username." (no mascot) — Partly built |
| No review due | "Nothing to review today" | The Review card is simply not shown — Partly built |
| No network in a lesson | The lesson continues from the cache; attempts sent when the network returns | Live (`CODE_WRITE` offers "Skip for now") |
| No network on Play | Mascot in a paused `dive`; "no connection"; "practise against a recording" if one is cached | "Connecting to the game server…"; no mascot, no cached ghost — Partly built |
| Search with no results | "We could not find @xyz"; offer to share a friend code | "No one found." — Partly built; a failed search says it could not load |
| A screen or card that cannot load | A stated state, never a blank | Spinner, then "Could not load" with Retry (`RemoteStatus`, `useRemoteData`): Friends, a user profile, the league, the Friend Streak card, the Settings profile load and the lesson player; a 404 or 403 shows the screen's own "not available" text where it has one — Live (M-11, M-16) |
| Wrong or expired room code | "The room was not found or has closed" | Live (`room-not-found`) |
| Map with no content | — | "No lessons yet. Pull to refresh when you are online." |

---

## 10. Mascot (B2)

### 10.1 What the research says

No controlled study of a mascot's effect on retention was found, and neither Duolingo nor Brilliant
publishes one. The one hard number: Duolingo's new streak animation raised new users' 7-day
retention by 1.7% (S5) — a celebration moment, not constant presence. Pedagogical agents: a small
learning benefit, 2D (0.38) over 3D (0.11) (S66, snippet). The persona effect improves *perceived*
learning, not measured learning (S67, snippet). Irrelevant appealing details hurt learning, mostly
for novices and in lessons under 5 minutes (S36, snippet). **Conclusion:** the mascot is a tool for
emotion and brand, not a teaching tool; its place is the moments before and after thinking, never
during. D5 (identical to the logo, 3D in feel) is a brand decision; §10.5 keeps it away from the
moments where it could distract.

### 10.2 Decision D5 and how it is built — Live (2.5D)

**[DECIDED, D5]** The mascot looks identical to the logo platypus (`mobile/assets/splash-icon.png`
and the app icon) and feels 3D. It replaced the earlier flat-vector decision (D3: animated by the AI
agent, keeping all 12 states).

| Option | Decision | Reason |
|---|---|---|
| Logo artwork cut into layers, Reanimated + Skia (2.5D) | **Chosen** | Pixel-identical at rest; the agent can cut it from the render; depth from parallax, a depth-map warp and moving light |
| Rigged real-time 3D model (GLB), rendered natively | **Supported, model not included** | The truest 3D; needs an artist (H10) |
| Flat SVG vector | Replaced by D5 | Would not look like the logo |
| Rive state machine | Not achievable by the agent | Made in a visual editor; possible future source for the same interface |
| Lottie | Rejected | Fixed clips, no interactive state machine |
| Image sequence | Rejected | Heavy, no interactivity |

**How it is built (A16):** a reproducible script (`tools/mascot-art/cut_layers.py`, Python with
`rembg` and OpenCV) cuts the render into layers — body, head, tuft, brows, eye whites, irises, bill
(upper and lower) — plus generated eyelids textured with sampled fur, filling the area behind each
moving layer. Each layer has its own depth (nearer layers travel further when the head turns); a
depth-map shader shifts pixels so a tilt reads as a volume turning; a soft light moves across the
fur with the head; the head casts a shifting shadow on the chest; the logo's warm halo sits behind
(cyan in `glow`). Values per layer (position, rotation, scale, opacity, shader inputs) are driven by
Reanimated on the UI thread and drawn in one Skia canvas. The state machine is plain TypeScript.
Idle life comes from independent loops of different periods (breathing, blinking, head drift, tuft
sway), as Duolingo describes (S69). **One component** (`components/mascot/Mascot.tsx`) takes a
state and two inputs (`streakLength`, `mood`) and nothing else.

**Honest limits:** it is a bust (no legs, no tail, arms only hinted), so states needing limbs are
adapted; it is 2.5D, so only small head angles before the illusion breaks (large turns, a back view
and walking need the model); the mouth is the logo's smile (the bill can open slightly and tremble);
the agent judges through simulator screenshots, without an artist's eye. **Open defect:**
recomposition at rest has a mean colour error of 0.85 and 97.6% of pixels within 2 levels, but up to
114.8 on the feathered rims of the bill, brows and irises; fix by keeping the original pixels in the
head layer where overlays are not fully opaque, then regenerate (needs the script's dependencies).

### 10.3 Behaviours from a real platypus

Every trait is documented by the Australian Museum (S70), except the glow (S71, snippet; a small
sample of specimens, function unknown — design inspiration, not a scientific claim in the product).

| Real trait | Behaviour | Where | Status |
|---|---|---|---|
| Electro-sensing bill | "Bug sense": bill trembles with sparks | Wrong `FIX_BUG` feedback (A38); Bug Hunt | Feedback Live; not in Bug Hunt (no mascot in rounds) |
| Dives with eyes, ears, nostrils closed (30–140 s) | Dive below the water line, surface with the result | Opponent search; loading | Search Live |
| Cheek pouches | Cheeks puff with the lesson's XP and release it | Lesson summary | Not built (summary uses `cheer`) |
| Tail that stores fat | Warm halo and tuft height grow with the streak; a freeze shown beside | Home | Halo and tuft Live |
| Lives in a burrow | Peeks from, hides in and sleeps in the burrow | Streak at risk, late night, empty states | Home and onboarding Live; empty states Not built |
| Glows green-cyan under UV | Cyan rim light, cyan halo | Milestones: perfect lesson, unit mastered, tier promotion | Perfect lesson Live; unit mastered and tier promotion not wired |
| Webbed front feet | Greeting is a head tilt and bob (wave needs the model) | Welcome, win | Live |

### 10.4 The 12 states — Live

| State | Trigger (built) | Description |
|---|---|---|
| `idle` | Default (Home) | Breathing, blinking, slow head drift, light tuft sway |
| `wave` | Onboarding welcome; first Home visit of the day | Adapted: head tilt, two quick bobs, raised brows, happy squint |
| `think` | Waiting for "Explain my mistake" | Head tilted, eyes up and aside, one brow raised, bill moving |
| `sense` | Feedback sheet of a wrong `FIX_BUG` answer, where the hint is offered (A38) | Bill trembling with sparks, eyes on the bill |
| `cheer` | Right answer (short); lesson end (full); shared first place | A hop with squash and stretch |
| `comfort` | Reveal after two wrong attempts; failed jump test | Soft eyes, kind brow, slow nod — never sad or disappointed |
| `dive` | Opponent search | Sinks below the water line, eyes shut, bubbles |
| `glow` | Flawless lesson | Cyan rim light, cyan halo, sparkles |
| `hide` | Streak at risk in the evening; onboarding reminder step | Peeks over the burrow edge, eyes looking around |
| `sleep` | 23:00–05:00 on Home | Low in the burrow, eyes closed, slow breathing |
| `victory` | Game won; jump test passed | Adapted: side-to-side dance with hops, happy eyes, sparkles |
| `defeat` | Game lost | A sporting shrug, the smile stays |

**Inputs:** `streakLength` (halo and tuft, standing in for the tail) and `mood` (from the run of
answers; Brilliant's character reacts differently to a struggling and a breezing learner, S10).

### 10.5 Appearance and tone rules **[REQUIRED: natural, not in the way]**

**Appears:** onboarding; Home (top, state reflects the streak); the feedback sheet (small, in the
corner, after Check); the lesson summary (full); opponent search; win and loss. Specified, **not
built:** empty states and network errors; the in-game reaction emoji as mascot art (reactions are
text presets).

**Never appears:** while an item is being solved; in the execution player; during a game round; in
settings, forms and sign-in screens. Caveat: the sheet after a first wrong answer sits above an item
the learner will retry and stays mounted under the execution-player modal.

**Tone:** never blames, never guilt-trips over a broken streak, no long sentences; speech bubbles at
most 8 words in the learner's language; warm and a little dry, right for an experienced developer
too. Speech bubbles are **Live**: 12 lines, one per mascot state, each at most 8 words (a test counts them in both languages), shown briefly under the mascot on onboarding, Home, the lesson summary, opponent search and game results, announced once to a screen reader.

### 10.6 The real-time 3D path — Not built (H10)

Specified: if a rigged model exists at `mobile/assets/mascot/platyko.glb`, the same component
renders it with a native 3D renderer in place of the layers, with no screen changes; one animation
clip per state named exactly as the 12 states; a neutral pose facing the camera; a triangle and
texture budget that holds 60 fps on the reference device; a missing clip falls back to `idle`; a
model that fails to load falls back to the layers. The model contract `docs/mascot-3d-model.md` is
**not in the repository** (to be written with the artist). An expo-gl 16 + three.js (0.166/0.187)
attempt on 15 November parsed sample GLBs and ran the render loop, but the iOS 26 simulator
presented nothing once a model was in the scene; it was reverted (it needed shims for
`FinalizationRegistry`, `navigator.userAgent` and embedded textures). Next candidate: a Metal
renderer (`react-native-filament`), validated against the artist's model.

---

## 11. Technical architecture

Principle: no architecture replacement; every change extends what existed (Express, Prisma,
PostgreSQL, Socket.IO, isolated-vm, the token model, guest mode, shared streak logic).

### 11.1 Layers

| Layer | Path | Technology |
|---|---|---|
| Mobile app | `mobile/` | React Native 0.81, Expo 54, Redux Toolkit (`session`, `profile`, `learning`, `play`), React Navigation 7, Skia, Reanimated |
| HTTP API | `backend/` | Express 5, Node 22, Prisma 6, Zod; routers `/api/auth`, `/user`, `/content`, `/progress`, `/social`, `/league`, `/badge`, `/webhooks` |
| Game server | `io/` | Socket.IO 4, namespace `/play` only; games, queue, rooms, invites, presence in memory |
| Database | `packages/db/` | PostgreSQL 16, multi-file Prisma schema, one init migration (`20261206000000_init`, the 7 earlier migrations squashed) |
| Shared logic | `packages/` | `content-model`, `learning-logic`, `match-engine`, `xp-constants`, `streak-logic`, `api-contract`, `code-sandbox`, `locales`, `auth-jwt`, `user-credentials`, `server-kit`, `push-notifications` |
| Content | `content/`, `tools/content` | Unit JSON files, generated traces, run logs; verification CLI |
| Email / storage | Resend, S3 | Code emails and bounce webhook; avatars (JPEG through the backend) |
| Production | `docker-compose.prod.yml`, `infra/` | Caddy (HTTPS) → backend + io, Postgres, nightly S3 backups; runbook `DEPLOY.md`; migrations are an explicit `migrate` service |

### 11.2 Key technical decisions

- **Auth:** JWT HS256; access token 15 min, refresh token 30 days, stored hashed, rotated on every
  use; reusing a spent refresh token revokes every session (a short grace covers a lost reply); of
  two concurrent refreshes with one token exactly one succeeds and the copy gets 409 (L-1). Tokens
  carry only the user id and the token version (no email). Logout deletes only this device's
  refresh-token family (L-8); `User.tokenVersion` is bumped on password change or reset and deletion
  to kill all tokens, and the game server re-checks it (§7.8). Tokens live in `expo-secure-store`
  (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`), never in the persisted Redux snapshot; the persisted
  snapshot also leaves out the email. Codes: 6 digits,
  hashed, 10 min, 5 tries, 60 s resend cooldown. Google, Apple and GitHub identities are verified on
  the server and stored in `AuthIdentity` (replacing per-provider columns).
- **One store of progress:** `User` holds XP, level, streak, rating and settings; attempts,
  completions, mastery, practice days and challenge results have their own tables. The server
  replays attempts with the same pure functions the app uses; client XP is never accepted. Attempts
  carry an idempotency id (`expo-crypto`), so two devices merge by unique id. Every attempt is
  recorded, right or wrong (needed for mastery, review and item analysis); attempts are sent in
  batches, applied in one serialisable transaction.
- **Answer checking [RECOMMENDATION, built; server judging since 2026-12-06, G10]:** in lessons the
  app checks answers with the shared checker for instant feedback and offline use, and sends each
  attempt with the learner's answer. The server judges every answer again (`judgeAttempts`: the
  shared `checkItemAnswer`, or the sandbox for `CODE_WRITE`, at most 50 code answers per request) and
  ignores the device's verdict; XP, mastery and streak follow only the server's verdict. In games
  only the server checks.
- **Server-timed games:** the io process owns every clock, checks every answer, sends no answer
  before a round ends, and type-checks every socket payload (malformed input is ignored). Games live
  in memory: an io restart ends running games; the app is told (`play:sync`) and recovers.
- **Sandbox:** `CODE_WRITE` runs in `isolated-vm` on the backend; the app never executes code
  (traces are precomputed). Running code on the device for scoring is **[REJECTED]**: its result
  cannot be trusted.
- **i18n:** one locale package for app and server; RTL owned by the app; code always LTR.
- **Errors never leak:** request ids on every response, redacted logs (emails, passwords, tokens,
  answers), generic client messages. Production refuses to boot on weak secrets, dev database
  credentials or open CORS.

### 11.3 Mobile app

Four tabs: Home, Learn, Play, Profile (Code Puzzle folded into `CODE_WRITE`, A13, Q9). One shared
lesson player for all sessions (lesson, review, daily challenge, revision, jump test). Redux slices
`session`, `profile`, `learning` (with offline cache and sync), `play`; the PRD's planned `social`,
`match`, `review`, `settings` slices were folded into these. `GestureHandlerRootView` at the root;
fonts and language applied before first render (splash held by `expo-splash-screen`, at most 5 s
on a cold start; preferences load after the app opens, M-12). Persisted state is split into three
AsyncStorage rows (core, cached lessons, guest history; `redux/persisted-snapshot.ts`) to stay under
Android's row limit; a row that cannot be read is retried, copied to a backup row, and never written
over before that copy exists (M-1, M-14). Queued learning syncs on foreground and on reconnect, in
requests within the server's caps (`redux/learning-sync-batches.ts`); a rejected request stays
queued and is shown on Home (M-2, M-15). Interpolated values are isolated from the surrounding bidi
text (U+2068 … U+2069, M-19). Simulator
automation uses the `agent-device` CLI (A18). New dependencies: §16.5.

### 11.4 HTTP API

The real contract is typed in `packages/api-contract`. Areas: auth (sign-up with code, sign-in,
Google, Apple, GitHub behind a flag, refresh, reset, set and change password), user (profile,
username, photo, language, privacy, league opt-out, deletion with a fresh proof and its emailed
code), content (map, lessons, items, judge
for `CODE_WRITE`, item feedback, "explain my mistake"), progress (attempts, lesson completion,
resume, guest merge, jump test, daily challenge), social (search, public profiles, friend requests,
friends, blocks, reports, Friend Streaks, played recently), league (current group), badge (public
SVG), webhooks (Resend bounces and complaints). The PRD's route outline (`/api/content/map`,
`/api/progress/attempts`, `/api/review/due`, `/api/users/search`, `/api/friends…`, `/api/blocks`,
`/api/reports`, `/api/user/matches`, `/api/push-tokens`, `/api/auth/github`,
`/api/public/badge/:username.svg`, `/api/rooms`, `/api/league/current`, `/api/items/:id/explain`)
was a plan; rooms live on the socket, not HTTP. The push routes are `/api/push/tokens` and `/api/push/settings`. **Not built:**
server error codes instead of English messages.

### 11.5 Database

Models: `User`, `RefreshToken`, `PendingRegistration`, `PasswordReset`, `AuthIdentity`, `Item`,
`ContentUnit`, `ContentBank`, `ItemFeedback`, `ItemAnalysis`, `ItemAttempt`, `LessonCompletion`,
`LessonResume`, `ConceptMastery`, `PracticeDay`, `DailyChallengeResult`, `Achievement`,
`LeagueGroup`, `LeagueMembership`, `Friendship`, `Block`, `Report`, `Match`, `MatchParticipant`,
`GameInvite`, `AntiCheatFlag`, `PushToken`. `User` holds XP, level, streak (current, best,
freezes), language, privacy settings, Glicko-2 rating, deviation and volatility, GitHub login,
friend code, weekly goal days (settable), bio (not settable). Username search uses `usernameLower` with a
prefix index. `MatchParticipant.userId` is nullable (set to null on deletion; others' games kept).
The legacy tables (`UserProgress`, `Exercise`, `ExerciseOption`, `CodePuzzle`, `DuelQuestion`,
`DuelSession`) and their data-conversion migrations were removed on 2026-12-06; there is no
production data to convert (production was never deployed).

`User.startingTrack` was dropped on 2026-12-06 (G13): nothing wrote it, and the onboarding level is
kept on the device as the Play tab's default track (§3.1). `ItemAttempt.localDate` holds the day an
attempt counted on; `User.lastSignInAt` and `guestMergedAt` gate the one guest merge (§4.2).

**Columns for the v1 features:** `User.timeZone` (from the device, sets push quiet hours and the
learner's evening), `lastRetentionPushDate`, `notifyGameInvites`, `notifyFriendRequests`,
`notifyStreakRisk`, `notifyLeagueResults` and the `PushToken` model (push, §6.2);
`Item.reverseTestIndex` and `Item.reverseWrongSolutions` (Reverse, §7.9; set by the seed, null or
empty for every other item) with the `REVERSE` value of `MatchVariant`. **Waiting:**
`User.pinnedAchievementCodes` (badge pinning, §6.1).
Dropped on 2026-12-06 as obsolete: `queueCooldownUntil` (the leaver cooldown is computed from match
history), `termsAcceptedAt` (no terms-acceptance feature is specified; add it back with one), and
`aiExplainDateKey`, `aiExplainCount` (the daily quota is the route's rate limiter).

### 11.6 Game server

One namespace, `/play`, for presence and games; one room per user so a reconnect on a new socket
keeps receiving their game. Event names are shared through `packages/api-contract` and
`packages/content-model` (the PRD's separate `packages/realtime-contract` was folded in). The PRD's
planned events (client: `queue_join`, `queue_leave`, `invite_send`, `invite_respond`, `room_join`,
`room_leave`, `room_ready`, `room_start`, `room_kick`, `answer_submit`, `match_leave`,
`rematch_request`, `reaction_send`; server: `presence_update`, `invite_received`, `invite_result`,
`queue_status`, `room_state`, `match_countdown`, `round_start`, `answer_result`, `round_result`,
`match_end`, `participant_status`, `match_snapshot`, `ghost_offer`) were built as namespaced events
(`room:join`, `room:ready`, `room:kick`, `room:start`, `match:answer`, `match:leave`, `match:react`,
`invite:duel`, `invite:room`, `invite:cancel`, `round:end`, `play:sync`, `presence:snapshot`, …). Match
state is generalised to N participants. Matchmaking, a room janitor and a presence sweep run on
timers. State is in memory (the PRD's swappable `MatchStore` interface is not a separate
abstraction). Tests: the engine (`packages/match-engine`) covers scoring, ties, placements and
ranked rules; `io/` has socket-level tests since 2026-12-06 (`playNamespace.test.ts`,
`liveMatch.test.ts`: pool too small, round tokens, late disconnects, a deleted account mid-game,
revoked sessions, room removal, blocks and code scanning, the socket cap, acknowledged answers and
results across a drop; timers that fail are logged, not thrown). Not yet a test: a 4-player game with a disconnect and reconnect.

### 11.7 Code sandbox

`@project/code-sandbox`: isolated-vm, a fresh isolate per test case, 32 MB, 100 ms for an expression
and 250 ms for a function body **[ASSUMPTION, Q12]**; `Date`, `Intl`, `eval`, `WebAssembly`,
`console` and shared memory removed; no call back into the host; does not block the event loop.
At most 4 judges run at once in a process (`MAX_CONCURRENT_JUDGES`, each holds an isolate of up to
32 MB): the public judge route answers 503 when all are busy, and batch judging waits for a slot
(S-10).
Risk: isolated-vm is in maintenance mode, supported "as long as is technically feasible" (S83).
Fallback: `quickjs-emscripten` (no host access, memory and time limits, not security-audited,
S84); the sandbox sits behind one interface so a swap is possible. Gate A uses `node:vm` for trusted
authored code (§8.6).

### 11.8 Push notifications — Live behind `PUSH_ENABLED`

`expo-notifications` serves the local reminder and registers the device. The shared package
`packages/push-notifications` (`@project/push-notifications`) is used by `backend/` and `io/`: it
checks the learner's switches, quiet hours, blocks and the one-retention-push-a-day budget, writes
the text in the stored language, sends through Expo's push service in batches of 100, reads receipts
after 15 minutes and deletes unknown devices. Both servers read `PUSH_ENABLED` (default off) and the
optional `EXPO_ACCESS_TOKEN` (`DEPLOY.md`). The backend sweeps every 15 minutes for the 21:00 and
Monday 10:00 pushes. Delivery to phones needs H6; details in §6.2.

### 11.9 Security and privacy

| Topic | Rule | Status |
|---|---|---|
| Another user's data | One function filters every route that returns another user by privacy and block (`publicUsersFor`; the league standings pass through it too, S-11); email never exposed; no exact registration date or internal id in a public profile; game seats carry no level | Live |
| Search | Rate limited per user; at least 3 characters; up to 20 results; hidden or blocking users never appear | Live |
| User enumeration | Sign-up, sign-in, verify, resend and username checks answer alike whether or not an email or account exists (§4.3, S-1) | Live |
| Server judging | Every lesson, review, challenge and merge answer is judged again on the server; the device's verdict is ignored (§5.7, §11.2, G10); review XP only for due concepts (G11); the "no mistakes" bonus on the whole play (G12) | Live |
| Daily challenge | Pays only for a date within a day of the server's, once per date (checked against the table), only with its own attempts; the grid is rebuilt from the server's verdicts (H-4) | Live |
| Live game answers | Sent only at round end; a round carries an opaque round token instead of the item id (H-3) | Live; residual risk §12.6 |
| Socket sessions | Token version kept per socket, re-checked every 15 s and at queue join, room create and join, invite accept and every game start; revoked or deleted sessions disconnected (S-2); at most 5 sockets per user | Live |
| Room codes | 6 of 31 characters; idle rooms close after 10 minutes; a host removes only members of their own room, who cannot come back (S-3); a block with any member hides the room; 10 wrong codes in 10 minutes lock joining and peeking for a while (L-7); a room link opens a preview and joins only on a tap, and the link parser is anchored (M-18) | Live |
| Public badge | Off by default; shows only approved fields | Live (caching not verified) |
| GitHub | Secret on the server only; token not stored; verified email only | Behind a flag |
| Account deletion | Needs `DELETE` plus the password, or an emailed code for an account without one (S-7); deletes friendships, blocks, identities, push tokens; match participant becomes anonymous; revokes the Apple grant | Live (Apple revoke needs H12) |
| Rate limiting | In memory (single instance). Credential routes keyed on address **and** email (sign-in 8 and production registration 8 per 15 minutes), with a looser per-address cap of 200 (60 for code routes and social sign-in), so a classroom or carrier NAT is not locked out (S-9); code emails 5 an hour per email address and flow (sign-up, reset); social routes per user; the public code judge per address plus the process-wide cap of 4 judges (503 when busy, S-10) | Live |
| Item reports | Count only from learners who answered the item, with accounts older than 3 days; 5 in 7 days flag it and log an alert; 10 reports a day per learner (S-8) | Live |
| Avatars | Only whole JPEGs (segments walked, sides 32–4096 px), stored without EXIF, XMP, IPTC and comments; earlier uploads never set as the avatar are deleted (L-4) | Live |
| Passwords and usernames | Passwords over 72 bytes refused (bcrypt limit, L-3); usernames refuse control, bidi and zero-width characters (L-2) | Live |
| Logs | Keys matching email, password, token (so push tokens), authorization, answer, explanation, names, `friendCode`, `codeVerifier`, and the exact key `code` are masked; email addresses inside error text are masked | Live; a key named `roomCode` is not masked (room codes expire with their room) |
| Dependencies | engine.io 6.6.13 and ws 8.23.1 on the game server (H-5); cross-spawn 7.1.2 (L-12) | Live; remaining upgrades §12.6 |
| Deployment | Production compose passes the Apple, AI and GitHub settings (L-10); `infra/backup/pg-restore-test.sh` restores a dump into a throwaway Postgres and checks the core tables, a pre-launch and monthly step (L-11) | Live (restore test to be run before launch) |
| AI | Only item, reference solution and the learner's code go to the provider; must be stated in the privacy policy | Behind a flag |
| Minors | A minimum age and legal requirements must be set before the social layer launches **[ASSUMPTION]** | Open (H2, Q4) |
| User content | Username, bio, avatar only; no chat; avatar metadata stripped, no image moderation | Partly built (H3) |
| Repository language | Pre-commit and commit-msg hooks reject Hebrew outside `packages/locales/he.json` and Hebrew branch names; user-entered Hebrew lives only in the database | Live |

### 11.10 Performance

The skill map loads without item content; a lesson loads on demand and is cached on the device.
Traces are capped at 60 steps. Presence goes to friends only, not the whole namespace. Attempts are
sent in batches. One animated mascot per screen; idle loops pause off-screen.

### 11.11 Scalability

**Position: no infrastructure before it is needed.** Backend: one almost-stateless instance;
in-memory rate limiting blocks a second instance (move limits to the database or Redis then). io:
one instance with in-memory state; when needed, in order: (1) the Redis Streams adapter for
broadcasts across instances (it supports Connection State Recovery, S61, S62); (2) move queue, room
and presence state to Redis (the adapter syncs broadcasts only); (3) sticky sessions or WebSocket
only (the app already uses WebSocket only) because of HTTP long-polling (S63). Postgres: one
instance on the same server; a managed service when load justifies it. Trigger to scale
**[ASSUMPTION]**: sustained io CPU above 60% or a need for zero-downtime updates; no citable
single-instance Socket.IO capacity figures exist, so measure with a load test.

### 11.12 Technology trade-offs

| Decision | Benefits | Drawbacks | Risk |
|---|---|---|---|
| Unified `Item` model | One source of truth; a large game pool at once | Migration of four tables (done) | Medium |
| N-player game engine | One engine for all modes | Rewrite of most of `io` | Medium — `io` socket tests cover the audit fixes only (§11.6) |
| Layered logo mascot (2.5D) | Identical to the logo; no external artist; honours Reduce Motion | A bust; small head angles only | Medium — cut quality and frame rate |
| User-level XP | A meaningful level; a trustworthy league | Migration; shared-package changes | Medium |
| `AuthIdentity` | Several providers per account, linking | Migration of identities | Low |
| Two languages with RTL | Serves the primary audience | Direction testing on every screen; restart on switch | Medium |
| No Redis at this stage | Operational simplicity | Single instance; a restart interrupts games | Low, with `play:sync` recovery |

---

## 12. Edge cases

Every case below is **Handled** in the code; the mechanism is named. Checked against the code
after the audit of 2026-12-06 (§12.6).

### 12.1 Learning

| Case | Behaviour and mechanism |
|---|---|
| Leaving mid-lesson | Position and attempts saved on every step and synced (`saveResume`); Continue returns to the same item; a stale server resume is dropped (M-15) |
| An item becomes `FLAGGED` or `RETIRED` mid-lesson | Online, a lesson is fetched fresh and an item missing from the fetch is skipped; offline, the cached lesson keeps it until the network returns; earlier attempts are kept |
| An item's version changed | Each attempt stores the version it answered, never above the bank's (`answeredVersion`, L-6); analysis counts first answers to the current version |
| `CODE_WRITE` with an infinite loop | The sandbox stops at the limit: "The code ran too long. Check the stopping condition." |
| Many `CODE_WRITE` checks at once | At most 4 judges per process; the public route answers 503 and the app names it (S-10, M-16) |
| A right `CODE_WRITE` not in any answer list | Test cases decide, not text comparison |
| `PARSONS` with more than one correct order | Gate A executes every ordering; all correct ones are accepted |
| Device clock changed | A batch date is accepted only within one day of the server's; each attempt counts on its own device day when it matches the answer time within a day and is at most 7 days old (`trustedAttemptDate`, M-4); a date before the last activity never rewinds the streak |
| Two devices on one account | The server is the source of truth; attempts merge by unique id; a lesson finished on another device clears the stale resume (M-15) |
| Offline | Cached lessons work; XP computed on the server at sync; `CODE_WRITE` can be skipped; the queue syncs on foreground and reconnect in requests within the server's caps, and a rejected request stays queued and is shown on Home (M-2) |
| Signing out with unsynced work | The app syncs first and warns when that fails (M-5) |
| Forged answers, review or challenge claims | Judged on the server (G10); review XP only for due concepts (G11); the "no mistakes" bonus on the whole play (G12); challenges only for today with their own attempts (H-4) |
| Stored app state that cannot be read | Retried, copied to a backup row, never overwritten before that copy exists; state split into three rows below Android's limit (M-1, M-14) |

### 12.2 Language and direction

| Case | Behaviour and mechanism |
|---|---|
| A key missing from the Hebrew file | The build fails (locale parity test); at runtime English is the fallback |
| A Hebrew sentence with a code term or English word | Punctuation kept in place: interpolated values are wrapped in first-strong isolates, U+2068 … U+2069 (§9.10, M-19) |
| A username in Hebrew letters | Allowed as user data in the database; never written into the repository |
| English user invited by a Hebrew user | Each sees the app in their own language; the username as stored |
| Device language neither English nor Hebrew | The app starts in English |
| Language switched mid-lesson | Position saved before the restart |
| A long Hebrew label | Buttons size to their text; no fixed widths (a device pass with the longest labels belongs to H5) |

### 12.3 Social

| Case | Behaviour and mechanism |
|---|---|
| Two users send each other a request | The second request accepts the first |
| Blocking a friend | The friendship is deleted in the same transaction; open invitations across the block are hidden from the inbox and refused when answered; rooms with a blocked member look like no room (S-5) |
| Blocking mid-game | The game continues; the block applies from the next game (matchmaking skips blocked pairs) |
| Deleting an account with pending requests | Everything is deleted; the user disappears from others' lists |
| Deleting an account mid-game | The game finishes; the seat is saved without a user id; the others' result is saved and sent (H-1) |
| Changing username | Old profile links stop working; the friend code stays |
| Friend-request flooding | At most 20 pending; rate limit per user; 30 days after a decline |
| An offensive username | Refused by the word list on register and change (English only, H11), and control, bidi and zero-width characters are refused; can be reported |
| Inviting a user already in a game | Refused ("in a game right now"); not sent |
| A blocked or hidden user in the league | Left out of the viewer's standings; ranks still count every member (S-11) |

### 12.4 Multiplayer

| Case | Behaviour and mechanism |
|---|---|
| Two players answer in the same millisecond | Irrelevant: each is scored on their own time |
| An answer after the timer | Rejected; the server decides |
| A player disconnects during the countdown | The 20 s grace applies as in a round; a player who does not return is ranked last |
| The host leaves the lobby | The longest-present player becomes host |
| The host leaves mid-game | The game continues; the role matters only in the lobby |
| Everyone leaves | The game closes and is saved with what was played |
| The app goes to the background mid-round | 5 s in the background counts as a disconnect and the grace starts; the return opens a fresh socket and the server resends the state (M-7) |
| Server restart or crash | Games end; clients are told by `play:sync`; no rating effect for an unfinished game; handler and timer failures are logged, never fatal (H-1) |
| Eligible pool smaller than the rounds | Refused with `pool-too-small` at room create and start, queue join, duel invite and ghost; the app offers only variants and round counts the track can fill (C-1) |
| One user on two devices | Both sockets receive the game; closing one keeps the player in the game while another socket is connected (H-2); at most 5 sockets per user (L-7) |
| A rematch while in another queue | Every entry into a game passes the "one active game" check; entering a room or game leaves the queue and withdraws own duel invitations (S-4) |
| A connection drop while answering | The answer waits for an ack, is resent on reconnect and counted once; a game that ended during the drop shows its real result (M-8, M-9) |
| A phone clock ahead of the server | The countdown runs on the monotonic clock; a deadline that looks past on arrival counts as a full round (M-20) |
| A revoked session mid-play | Disconnected within 15 s, and at the next queue join, room entry, invite accept or game start (S-2) |
| A draw in a rated game | A Glicko-2 draw; both players get participation XP |
| A room-code collision | Codes are generated on the server and checked against active rooms |
| Room-code scanning | 10 wrong codes in 10 minutes lock joining and peeking for a while (L-7) |

### 12.5 Security and privacy

- Minimum information in a public profile: no email, exact registration date or internal id; game
  seats carry no level.
- Minors **[ASSUMPTION]**: users under 18 are possible; a minimum age and legal requirements must be
  set before the social layer launches (H2, Q4).
- User-generated content is username, bio and avatar only; no chat; avatars are re-encoded without
  metadata; no image moderation (H3).
- Disconnecting GitHub deletes all stored GitHub data.
- AI: the learner's code goes to the model provider; state it in the privacy policy; no personal
  identifiers are sent; the chosen provider does not train on content.
- Logs redact emails, passwords, tokens (push tokens included), answers, friend codes and PKCE
  verifiers (§11.9).
- The repository language rule is enforced by hooks and CI.

### 12.6 Security and edge-case audit of 2026-12-06

A read-only audit of the backend, the game server, the shared packages, the app and the deployment
found **50 issues: 1 critical, 9 high, 21 medium, 19 low**. **All 50 were fixed on 2026-12-06**;
the mechanisms are in §11.9, §12.1–12.5, §7.7–7.9 and §4.2–4.3. In short:

- **Critical C-1:** a Bug Hunt room on a track without Bug Hunt items crashed io; games that the
  pool cannot fill are refused (`pool-too-small`) and the app offers only fillable variants.
- **High:** io exiting on any rejection (H-1); a late disconnect of an old socket forfeiting a
  connected player (H-2); live answers readable through the item id (H-3, opaque round tokens);
  daily-challenge XP re-claimable for past dates (H-4); engine.io and ws advisories (H-5);
  overwriting unread app state (M-1); an unsyncable queue over 200 attempts (M-2); a guest merge
  impossible past 31 challenges (M-3); offline attempts all counted on the sync day (M-4).
- **Medium:** user enumeration (S-1); socket tokens checked only at connect (S-2); a host removing
  anyone from any lobby (S-3); "one active game" not enforced everywhere (S-4); blocks and removals
  not keeping users out (S-5); a repeatable backdated guest merge (S-6); deletion with a bearer
  token alone (S-7); three accounts flagging any item (S-8); per-address auth limits locking out
  classrooms (S-9); an unbounded code judge (S-10); league and seats exposing hidden users and levels
  (S-11); and app issues M-5 to M-14 (sign-out losing work, reconnect with an expired token,
  backgrounding, fire-and-forget answers, lost results, stuck invites, silent load failures, a long
  cold start, a destructive merge dismissal, one oversized storage row).
- **Low:** L-1 to L-12 (concurrent refresh, username characters, bcrypt's 72 bytes, avatar
  validation and orphans, the handshake ping, item versions, room-code scanning, logout on every
  device, the email in tokens, production settings, an untested backup restore, build-time
  advisories) and app items M-15 to M-21 (sync triggers, lesson-load retry, storage hygiene, deep
  links, bidi isolation, a phone clock ahead, small items). Logs now also mask friend codes and
  PKCE verifiers.

Follow-up fixes the same day: review XP only for due concepts (G11), the "no mistakes" bonus on the
whole lesson play (G12), the unused `User.startingTrack` dropped (G13), and the Friend Streak card
and the Settings profile load given a Retry state.

**Residual risks (accepted until acted on):**

1. **Bank scraping.** Duel-eligible items are also lesson items, and lesson content is public
   (`/api/content/items`, `/api/content/lessons`, used by guests), so a determined player can
   download the bank with its answers and look an item up by its text during a game; the opaque
   round token only stops a lookup by id. Closing it needs a **duel-only item pool** that lessons
   never serve — **an owner product decision** (it costs authored items and the C6 target counts).
2. **Breaking dependency upgrades** (H13; CI's audit job fails until they are done or allowlisted):
   **Prisma 7** (the Prisma CLI chain advisories), **vitest 5**, **tar v8** under `@expo/cli`,
   **image-size v2** under `metro`, and **socket.io-client and ws in `mobile/`**. Each needs a
   major version its parent does not accept yet, or a migration; the affected code is build-time
   or the migration CLI, not request handling, except the mobile socket client.

## 13. Acceptance criteria and evidence

From a read-only audit of code, tests and run logs on 15 November, updated since. Status: **Met**,
**Met (code only)** (wiring read, not exercised by a test or a device run), **Partly met**,
**Not met**, **Blocked** (on an H item). Screenshots cited by the old evidence lived in
`docs/screenshots/` and were deleted on 2026-12-06; those walk-throughs were done on the iPhone
16e and iPhone 17 Pro simulators and are now recorded here only as text. Ids are permanent.

### 13.1 Learning

| Id | Criterion | Status | Evidence |
|---|---|---|---|
| AC-L01 | L1: each of the seven formats is displayed, answered and checked correctly, including with a screen reader | Met | All formats through `lesson/ItemAnswerArea.tsx`; checking tested (`content-model/src/answer.test.ts`, `answerDraft.test.ts`); iOS accessibility tree captured for every format on an iPhone 16e (roles and labels, §9.9). No audio pass with VoiceOver |
| AC-L02 | L2: a first wrong answer shows the chosen option's explanation and does not reveal the right answer | Met | `learning-logic/src/learningLogic.test.ts` (retry on first wrong); `lessonAnswerText.ts` `feedbackMessage` (falls back to hint 1); right option marked only on reveal (`ItemAnswerArea.tsx`, `FeedbackSheet.tsx`) |
| AC-L03 | L2: a second wrong answer reveals the answer and full explanation and the item enters review | Met | `learningLogic.test.ts` (reveal on first and return visit); `progress.test.ts` (concept due tomorrow after a reveal) |
| AC-L04 | L2: three hints on every item; a hint does not reduce XP | Met | All 604 items have 3 hints (`tools/content/src/precheck/itemRules.ts`); hint panel in every session incl. tests (A39); XP unaffected (`learningLogic.test.ts`, `progress.test.ts`) |
| AC-L05 | L3: the execution player shows line, variables and output matching a real execution at every step | Met | Traces from instrumented execution (`tools/content/src/trace/generateTrace.ts`, 30 tests); instrumented and plain output must match (A6); all 604 items and 112 cards have a stored trace; `runGateA.test.ts` detects a stale trace; `execution-player/ExecutionPlayer.tsx` |
| AC-L06 | L4: every lesson shows one of the five states, updated at once when a lesson ends | Met | `learning-logic/src/skillMap.ts`; `learningLogic.test.ts` ("updates as soon as a lesson ends"); `mobile/src/redux/learning-slice.test.ts`; `LessonNode.tsx` |
| AC-L07 | L4: "Continue" on Home opens the next uncompleted item with no screen between | Met (code only) | `HomeScreen.tsx` navigates straight to `LessonPlayer`; resume in `useLessonPlayer.ts`; `nextLessonId` tested |
| AC-L08 | L5: no snippet needs horizontal scrolling at 360 points | Met | `CODE_MAX_LINE_LENGTH = 36` (`content-model/src/item.ts`, enforced by `precheck/codeLimits.ts`); longest bank line is 36; `CodeView/codeLayout.test.ts` "fits the longest allowed line on a 360-point screen" |
| AC-L09 | L6: accuracy = first-attempt right / total; one mistake never shows 100% | Met | `learningLogic.test.ts` (7 of 8 → 87, 199 of 200 → 99; flawless lesson) |
| AC-L10 | L7: a wrong item reappears in review within 3 days, as a different item on the same concept when one exists | Met | Wrong, reveal and second-try success are failed recalls, due next day (`spacedReview.ts`, tests "brings a failed concept back the next day"); review picks due, weakest, unseen items (`learningLogic.test.ts`) |
| AC-L11 | No timer on any lesson or review screen | Met (code only) | No timer in `components/lesson`, `learn`, `home`; the only timeout is the player's auto-play |
| AC-L12 | R5: AI flag off, no provider, quota out or provider failing → pre-written text, no error | Met | `backend/src/services/content/explainMistake.test.ts` (flag off → null, no provider asked; failing provider → next); quota answers `{explanation:null}` (`routers/content.ts`); app adds nothing on null (`ExplainMistake.tsx`) |
| AC-L13 | R5: an AI reply containing the reference solution is rejected and replaced | Met | `explainMistake.test.ts` (whole solution or any meaningful line, any spacing) |
| AC-L14 | Mastery, review scheduling and jump tests call no AI model | Met (code only) | `explainMistake` imported only by `contentHandlers.ts`; mastery, SM-2, jump test in pure `learning-logic` and `jumpTestPass.ts` |

### 13.2 Content verification and originality

| Id | Criterion | Status | Evidence |
|---|---|---|---|
| AC-C01 | An item whose output differs from the stated answer fails Gate A and is not loaded `LIVE` | Met | `runGateA.test.ts` ("output-mismatch"); any blocking finding makes the bank unreleasable (`runLog.ts`, `runLog.test.ts`); seed loads `LIVE` only with a release run (`seedContent.ts`) |
| AC-C02 | Zero or more than one correct option fails | Met | Pre-check rule `precheck/formatRules.ts`, tested in `structure.test.ts`; every choice item has exactly one right option |
| AC-C03 | A distractor equal to the real output fails Gate A | Met | `runGateA.test.ts` ("distractor-equals-output"); `gateA/itemChecks.ts` |
| AC-C04 | Every `PARSONS` item had every ordering executed | Met | `itemChecks.ts` runs all permutations; `runGateA.test.ts` |
| AC-C05 | Every trace was generated by execution | Met | Only `writeTraces` writes traces; 604 of 604; the bank hash covers them (`bankHash.test.ts`) |
| AC-C06 | Gate B's solver gets no answer, correct flag or explanation | Met | `agentGates/agentGates.test.ts`; prompt `gate-b-solver.md` |
| AC-C07 | Gate C's reviewer gets no authoring reasoning or solver output | Met | `agentGates.test.ts`; prompt `gate-c-reviewer.md` |
| AC-C08 | A fix to any item is followed by all gates over the entire bank | Met | A pass records `completeBank` and the hash; a changed hash restarts the count (`runLog.test.ts`); all 29 runs are complete-bank passes over 604 items |
| AC-C09 | Release: the final run is the third consecutive pass that meets the release rule (PRD wording: "zero findings"; now: zero confirmed BLOCKING findings, §8.7) | Not met | 29 passes, last with 24 findings; consecutive clean passes 0; the new rule is being implemented |
| AC-C10 | Run logs committed under `content/verification/runs/` | Met | Every pass's log (1–29) committed with its fixes |
| AC-C11 | The seed refuses `LIVE` when the bank hash differs from the latest releasing run | Met | `seedContent.ts` via `releaseStatus`; hash check `runLog.ts`, tested ("changed since the latest pass"); the seed itself has no test |
| AC-C12 | Every `LIVE` item has provenance: author, `PASS`, run id, reference link returning 200 | Partly met | Built (`seedContent.ts`; `precheck/referenceLinks.ts`, tested; originality per item in the run log); no item is `LIVE` yet |
| AC-C13 | No source text committed; the ledger holds URLs and hashes only | Met | Unit `sources` hold `url`, `retrievedAt`, `sha256`; text in ignored `content/.cache/` (`sourceCache.test.ts`) |
| AC-C14 | No snippet contains a banned construct | Met | `precheck/bannedConstructs.ts` (10 tests); construct scan (`constructScan.test.ts`) |
| AC-C15 | Reports from different users in 7 days remove an item from lessons and games with no manual action | Met; changed 2026-12-06 to 5 reports from learners who answered the item, accounts older than 3 days (S-8) | `backend/src/services/content/itemFeedback.ts`, `itemFeedback.integration.test.ts`; production serves only `LIVE` (`contentCatalog.ts`, `io/src/socket/play/playItems.ts`, `serveDrafts:false`) |
| AC-C16 | At least 600 items `LIVE`, at least 200 duel-eligible | Partly met | Authored 604 / 386 eligible; `LIVE` 0 (no release run); production cannot seed (§15.3) |

### 13.3 Language and direction

| Id | Criterion | Status | Evidence |
|---|---|---|---|
| AC-I01 | Every UI string from the locale files; none written in a component | Met | `t()` everywhere; a lint rule rejects lettered JSX text (`eslint.config.js`) |
| AC-I02 | English and Hebrew hold the same keys; a missing key fails the build | Met | `packages/locales/src/locales.test.ts` (parity, placeholders, no empty message) in CI; `t` typed on the dictionary |
| AC-I03 | Language changeable in Settings by guests and accounts; survives a restart | Met (code only) | `settings/LanguageSwitch.tsx`; `i18n/languagePreference.ts`; account language adopted on sign-in |
| AC-I04 | In Hebrew every screen is mirrored and text right-aligned | Met | `languagePreference.ts` `alignLayoutDirection`; simulator walk-through of every screen; no automated RTL test |
| AC-I05 | In Hebrew code, player, Parsons, chips and code input are left-to-right | Met (code only) | `LtrView` used by `CodeView`, `LineOrderBoard`, `BlankChips`, `CodeWriteAnswer`, `ExecutionPlayer` |
| AC-I06 | Numbers, timers, scores, room codes, usernames read left-to-right | Met | Room codes and code pinned LTR (`play/PlayLobby.tsx`); bidi keeps digit runs and Latin usernames; numbers with Latin units isolated (`league.weeklyXp`) |
| AC-I07 | A Hebrew sentence with an inline code term keeps punctuation right | Met | Right-to-left mark rule tested in `locales.test.ts`; simulator checks of auth and league screens |
| AC-I08 | A registered user receives push in their chosen language | Built; delivery blocked (H6) | `@project/push-notifications` sends in the stored language (`notifyUser.test.ts`); not yet delivered to a real phone |
| AC-I09 | No Hebrew outside the locale file; pre-commit rejects one | Met | `node .githooks/scan-repository.cjs` clean; hooks and CI job `language`; the hook is not unit-tested |

### 13.4 Users and permissions

| Id | Criterion | Status | Evidence |
|---|---|---|---|
| AC-U01 | A guest completes a lesson, a review and a daily challenge with no blocking registration request | Met (code only) | Content routes public (`backend/src/routers/content.ts`); guest paths in `useLessonPlayer.ts`; no sign-in gate in `AppNavigator.tsx` |
| AC-U02 | A guest who registers or signs in by any method keeps every completed item | Met | Server replays attempts for any method (`mergeGuestProgress.ts`); prompt `GuestMergePrompt.tsx`; rules tested in `progress.test.ts`; the merge endpoint tested in `progressIntegrity.integration.test.ts` and `progressVerdict.integration.test.ts`; the learner may decline |
| AC-U03 | Guest XP computed on the server from the item list; a client XP number is not accepted | Met | Merge and submit accept attempts only; sign-up bodies drop progress numbers (`authValidators.ts`, tested) |
| AC-U04 | A guest who opens a room link reaches the lobby after registering, without retyping | Met | `play/useOpenedLinks.ts` keeps the link through sign-in and the language restart (`appShellPersistence.ts`, `hydrateStore.ts`); verified on a simulator; the `https://platyko.com` form needs H8 |

### 13.5 Social

| Id | Criterion | Status | Evidence |
|---|---|---|---|
| AC-S01 | A 3-character search returns up to 20 results, never hidden or blocking users | Met | `backend/src/routers/social.integration.test.ts` (CI `migrations` job); `SEARCH_MIN_LENGTH=3`, `SEARCH_MAX_RESULTS=20`; the cap itself is not asserted |
| AC-S02 | A blocked user cannot view the profile, request, invite, or be matched | Met | `social.integration.test.ts`; invites `io/src/socket/play/gameInvites.ts` (code only); matching `matchEngine.test.ts`, `rankedQueue.ts` |
| AC-S03 | A "friends only" profile shows a non-friend only username and avatar | Met | `services/social/publicUsers.ts`; integration test |
| AC-S04 | Email in no API response about another user | Met | `PUBLIC_USER_SELECT` has no email; search asserts no "@"; no `email` in `io/src` or league and game services |
| AC-S05 | An invitation reaches an online recipient within 2 s, an offline one as push | Online Met; offline built, delivery blocked (H6) | Socket delivery measured 11–38 ms between two simulators on a local network |
| AC-S06 | Deleting an account removes the user from every friends list; others' games are kept | Met (code only) | `onDelete: Cascade` on both friendship sides; `MatchParticipant.userId` nullable with `SetNull`; no deletion test |

### 13.6 Multiplayer

| Id | Criterion | Status | Evidence |
|---|---|---|---|
| AC-M01 | M1: after 5 placement games, matching within a range that starts at 100 and widens by 50 every 5 s | Met (see conflict §15.3) | `match-engine/src/ranked.ts`; `matchEngine.test.ts` (`[100,100,150,350]`); queue loop code only |
| AC-M02 | M3: 2 to 4 join by code or link; a game starts only when all are Ready | Met | `match-engine/src/rooms.ts`; `io/src/socket/play/privateRooms.ts`; links `useOpenedLinks.ts`; rooms tested in `io/src/socket/play/playNamespace.test.ts` |
| AC-M03 | M3: the countdown ends on all devices within 300 ms | Met (code only) | One absolute `startsAt` (`liveMatch.ts`); each device counts to it (`usePlayClock.ts`), clamped if a clock is far off; spread equals device clock difference; no real-device measurement (H5) |
| AC-M04 | M4: the score shown equals the formula on server-measured time | Met | `match.test.ts` (server times from round start), `matchEngine.test.ts`; points in the `round:end` payload |
| AC-M05 | M4: equal scores ranked by the tie-breakers in order | Met | `matchEngine.test.ts`; `scoring.ts` `placements` |
| AC-M06 | M5: disconnect and return within 20 s continues the same game with right score, round and time | Met (code only) | `liveMatch.ts` (20 s grace, full state resent) |
| AC-M07 | M5: in a room of 4, one player leaving does not end the game | Met (code only) | `liveMatch.ts` ends only below two players; engine tested with two players only |
| AC-M08 | M6: a ghost game is labelled practice, unrated, not counted in wins | Met (code only) | Label `PlayMatch.tsx`, `play.ghostLabel`; rating only for ranked (`persistMatch.ts`); wins exclude `GHOST` (`backend/src/services/play/gameRecord.ts`) |
| AC-M09 | The correct answer is in no payload before the round ends | Met | `content-model/src/play.test.ts` ("send nothing that gives the answer away"); reveal only at `round:end` |
| AC-M10 | No item seen in the last 20 games while the pool allows | Met (code only) | `io/src/socket/play/playItems.ts` |
| AC-M11 | Historical solo games not counted in wins | Met | Wins exclude `GHOST`; the old self-play history was converted to `GHOST` by the redesign migration, which was squashed away with the legacy tables on 2026-12-06 (no production data existed) |

### 13.7 Design and mascot

| Id | Criterion | Status | Evidence |
|---|---|---|---|
| AC-D01 | No screen uses a colour or font outside the tokens | Met | Every colour from `theme/tokens.ts` (`scene` group for artwork); a lint rule rejects colour literals elsewhere; fonts from `typography` |
| AC-D02 | Every text and background pair meets 4.5:1 | Met | `theme/tokens.test.ts`, 56 pairs |
| AC-D03 | With Reduce Motion: no animation beyond a fade; mascot static pose per state | Met (code only) | Reanimated `ReduceMotion.System` default; `usePressTransition`; `useMascotRig.ts`, `mascotStates.test.ts`; pulse and shake skipped (`LessonNode.tsx`, `OptionList.tsx`) |
| AC-D04 | The mascot is not shown while solving, in the player or in a game round | Met (code only) | `<Mascot>` only in Home, FeedbackSheet, LessonSummary, Onboarding, PlayQueue, PlayResults; caveat in §10.5 |
| AC-D05 | Each of the 12 states is triggered by its trigger | Met (code only) | §10.4; states and poses tested in `mascotStates.test.ts` |
| AC-D06 | At rest the mascot is pixel-identical to the logo; recomposed layers reproduce it | Partly met | `tools/mascot-art/recomposition.json`: mean error 0.85, 97.6% within 2 levels, max 114.8 on feathered rims; fix in §10.2 |
| AC-D07 | The mascot reads as 3D: depth parallax, light and shadow follow the head | Met | `MascotCanvas.tsx` (per-layer parallax, light), `mascotVolumeShader.ts`; a visual judgment |
| AC-D08 | `platyko.glb` rendered natively through the same component, with the layered fallback | Blocked (H10) | Fallback holds (no `.glb`); renderer code does not exist (attempt reverted, §10.6); `docs/mascot-3d-model.md` not written |
| AC-D09 | The mascot interface is 12 state names and two inputs only | Met | `components/mascot/Mascot.tsx` (`state`, `streakLength`, `mood`); `mascotStates.test.ts` |
| AC-D10 | 60 fps on the reference device: mascot, skill map, Parsons drag, leaderboard | Blocked (H5) | Simulator only; UI-thread animation; loops pause when inactive |

### 13.8 Profile and GitHub

| Id | Criterion | Status | Evidence |
|---|---|---|---|
| AC-G01 | The GitHub permission request is `read:user` and `user:email` only | Met (code only) | `packages/api-contract/src/auth.ts` `GITHUB_SCOPES`, used by `useGitHubAuthorization.ts`; live OAuth waits on H7 |
| AC-G02 | GitHub's `client_secret` is not in the app bundle | Met | Exchange on the server (`githubOAuth.ts`, `githubOAuth.test.ts`); PKCE in the app |
| AC-G03 | Disconnecting GitHub deletes all the user's GitHub data | Met | `githubAccount.integration.test.ts` (identity, login, repos, followers, consent cleared; refused when it is the only sign-in) |
| AC-G04 | The README badge returns 404 unless turned on | Met (code only) | `backend/src/routers/badge.ts`, `services/badge/readmeBadge.ts`; `badgeSvg.test.ts` tests the image, not the route |

Product success measures (PRD 20.9) have no pass/fail criteria: §2.8.

---

## 14. Decisions log

### 14.1 Standing rules and owner decisions

| # | Rule or decision | Reason / where |
|---|---|---|
| R1 (rule) | **Scope:** no "later" bucket; everything specified is in scope; phases are a dependency order; only **[REJECTED]** items are out | Owner, 14 Nov; §15.2 |
| R2 (rule) | **Language:** no Hebrew anywhere in the repository (code, comments, docs, commit messages, branch names, PR text) except the Hebrew UI locale file; enforced by hooks and CI | Owner; `CLAUDE.md` §9, §9.10 |
| R3 (rule) | **File length:** the 80-line limit of `CLAUDE.md` is waived for this work where needed | Owner |
| D1 | English and Hebrew with RTL; chosen in settings; code always LTR | §9.10 |
| D2 | The name stays Platyko; the platypus mascot stays | §2.1, §10 |
| D3 | The mascot is animated by the AI agent, keeping all 12 states | §10 |
| D4 | The question bank is written and verified by the AI agent under a strict standard | §8 |
| D5 | The mascot looks identical to the logo platypus and feels 3D: layers from the logo artwork, Reanimated + Skia, with a path for a rigged 3D model; replaces the flat-vector plan | §10.2 |
| D6 | "Explain my mistake" uses a free model behind a provider-agnostic interface and a flag, with a silent fallback; learning personalisation is algorithmic and never depends on a paid AI | §5.13 |
| Owner, 14 Nov | At most two sub-agents in parallel; sub-agents default to Sonnet (`CLAUDE_CODE_SUBAGENT_MODEL=sonnet` in `.claude/settings.local.json`), Opus only for hard engineering; show the owner each change to usage settings before making it | §17.1 |
| Owner, 6 Dec | Release rule: second-reviewer confirmation, BLOCKING versus MINOR, three consecutive passes with zero confirmed BLOCKING findings | §8.7 |
| Owner, 6 Dec | `SPEC.md` is the single source of truth; legacy code, tables and documents removed | This file |

The PRD's requirement ids R1–R5 (retention) are a different series from the standing rules R1–R3;
both are kept as they were.

### 14.2 Implementation decisions A1–A40

| # | Decision | Reason |
|---|---|---|
| A1 | Content lives in `content/units/<track>/<nn>-<unit>.json`: unit specification, source ledger, four lessons (concept card + item ids) and the items. Code is stored as an array of lines | PRD 7.4 (files in the repository); line arrays make the 36-character and 12-line limits trivially checkable and keep diffs readable without a YAML dependency |
| A2 | Generated traces are stored apart in `content/generated/traces/<unit>.json` and covered by the bank hash | A trace is never hand-written; authors cannot edit generated data, and CI can prove regeneration is byte-identical |
| A3 | Shared types and pure logic in `@project/content-model` (no runtime dependencies); Zod validation in `tools/content` | The app needs the types and the answer checker without a schema library in the bundle |
| A4 | Gate A runs snippets in `node:vm` contexts inside a worker thread with a wall-clock limit; timers are a deterministic virtual queue ordered by (delay, insertion); microtasks are V8's own (`microtaskMode: "afterEvaluate"`) | Real task ordering without wall-clock flakiness; executing every Parsons ordering (up to 8! = 40,320 runs) stays fast |
| A5 | One canonical console format (compact, browser-style: `[1, 2, 3]`, `{a: 1}`, nested strings in single quotes; an uncaught error prints `Uncaught <ErrorName>`) | `console.log` formatting is host-defined; one format makes answers, distractors and the player agree mechanically |
| A6 | Traces come from source instrumentation (acorn) plus V8 promise hooks, not the inspector; an instrumented run must print exactly what the plain run prints | Deterministic and testable; the equality check proves instrumentation did not change behaviour |
| A7 | A trace longer than 60 steps is a pre-check finding, not a truncation | The 60-step cap and "the player matches real execution" would otherwise conflict |
| A8 | A lesson is a concept card, the unit's new items for that lesson, then review items from earlier concepts up to 8 slots; the summary lesson draws 8 items from the unit, least-mastered first | 5 lessons of 8 items per unit versus 24/20/16 items per unit: the extra slots must be interleaved review |
| A9 | Legacy exercises, puzzles and duel questions were converted into the unit files they belonged to and counted toward the quotas, with a legacy-key map | PRD 7.3 step 4 and 15.3. *Superseded 2026-12-06:* the map, `legacyKeys` and legacy tables were removed |
| A10 | Translations in one package, `packages/locales` (`en.json`, `he.json`), used by the app and the server | Q13 recommendation; keeps the Hebrew exception to one path |
| A11 | Syntax highlighting by a small in-house JavaScript lexer | Q3; avoids a dependency for about 150 lines; fully testable |
| A12 | Review scheduling uses SM-2 at concept level | Q2; FSRS needs Node 24, the backend targets Node 22 |
| A13 | Code Puzzle folded into `CODE_WRITE`; the separate screen removed | Q9 recommendation |
| A14 | Gates B, C, D run as fresh sub-agents on exported, redacted item files; findings written to files and compared by `tools/content` | Blind derivation and independent review with fresh contexts on every pass |
| A15 | `text.muted` is `#8F92C4`, not `#7C7FB0` | `#7C7FB0` on `bg.raised` measured 4.05:1; the new value is at least 5.19:1 on every background |
| A16 | Superseded by D5: the mascot is the logo render cut into layers by a reproducible script, drawn in one Skia canvas, driven by Reanimated; depth-map shader, parallax and moving light; the 12-state machine and two inputs unchanged; `streakLength` drives halo and tuft (no tail in the bust) | D5; PRD 13.2–13.4 rev. 3 |
| A17 | Language switching uses `I18nManager.forceRTL` plus `reloadAppAsync` | Native stack gestures and controls follow only the direction set at launch |
| A18 | Simulator automation uses the `agent-device` CLI (global on the dev machine, not a project dependency) | The earlier CDP fiber driver could not tap native UI; `agent-device` drives real taps through XCTest |
| A19 | Free AI provider: Cloudflare Workers AI (Workers Free plan) through its OpenAI-compatible endpoint; Groq's free plan second; then the pre-written hints. Read 14 Nov from the providers' pages: Cloudflare gives 10,000 Neurons a day free, fails with an error once exceeded, and does not train on customer content; ~600 input + 120 output tokens cost ~6–14 Neurons, so ~700–1,500 explanations a day. Groq retains no inference requests by default (logs up to 30 days only for abuse or reliability), offers zero data retention, limits free use per organisation (~30 requests a minute, 1,000 a day). Gemini free tier rejected (third-party summaries: free-tier content may be used for product improvement and human review; quotas unpublished); OpenRouter free models capped at 50 requests a day with mixed training terms (S102) | D6; official pages for the chosen providers, third-party figures marked (S102); re-read limits before launch; the fallback makes changes harmless |
| A20 | The `modules` unit shows module behaviour with executable module-pattern code; `import`/`export` only in prose | Snippets run as scripts so Gate A can execute and trace them |
| A21 | For `TRACE`, `expectedOutput` is what the snippet prints and the correct option is the probed value; Gate A checks both | `expectedOutput` means the same in every format |
| A22 | Gate B compares the answer, the printed output and the final value of every global binding with a defined printed form (quotes around text ignored; only values the solver states), against Gate A. Source-line attribution was compared in passes 1–2 and removed | Line attribution raised 31 findings in two passes, all solver numbering slips; globals of undefined printed form raised 158, all noise |
| A23 | The exact author, solver and reviewer prompts are stored in `content/verification/prompts/` | Provenance; each pass is reproducible after a context reset |
| A24 | Each gate agent takes a batch of units (~100 items for B and C, ~200 for D); each unit keeps its own files and rules | 15 agents a pass instead of 84 keeps usage within the owner's limits; blindness and independence unchanged |
| A25 | Daily challenge: 5 items a day from finished lessons (newcomers get the first lessons), one attempt, 30 XP once a day, no timer | The PRD gave only "daily challenge, 30 XP"; items already met keep it a retention tool |
| A26 | Progress reset is guest-only; an account keeps its history and can be deleted instead | A server reset would erase data leagues and badges rely on; deletion covers "start over" |
| A27 | The smart reminder is local (a week of dated notifications, none today once the goal is met) until server push exists | Meets "no reminder to someone who met the goal" for guests and accounts without APNs |
| A28 | The Play tab is one component showing what the server says the learner is in; a game that starts opens the tab except over a lesson; the tab bar hides during a game | The server owns the game, so state, not navigation history, decides the screen |
| A29 | Every `/play` connection receives `play:sync`; the app drops what the server lost, says so, and rejoins a queue it was in | Games live in memory; a deploy or crash would otherwise leave a stuck screen |
| A30 | A round shows the lesson's answer inputs through a redacted `PlayItem` view; answer and standings in a bottom sheet between rounds | One set of inputs for lessons and games (DRY); the reveal stays visible within the 3.5 s pause |
| A31 | Before launch an item id may change when its format must change; after launch ids are frozen | No learner progress exists on the bank yet; the format slug is part of the id |
| A32 | Leaving ranked games: from the third leave in 24 hours the queue refuses for 5 minutes, doubling per further leave; a shared first place with no points pays participation XP only | PRD 11.8 starting values; an idle 0–0 draw must not pay the win bonus to both |
| A33 | Reverse mode is built as a derived item type (rounds computed by the seed from verified `CODE_WRITE` items, never authored); Bug Hunt and Output Race ship as variants of the one engine | The round reuses an item already verified and a sandbox proof that exactly one choice fits, so no unverified item type enters the bank |
| A34 | "Explain my mistake" uses two configured slots (Cloudflare, then Groq) of an OpenAI-compatible endpoint, off by default, limited per user per day by the route's rate limiter, which answers "no explanation" rather than an error | D6; configuration only, no provider SDK; in-memory limiting fits a single backend instance |
| A35 | Weekly league: Monday–Sunday by the learner's calendar day; groups of up to 30 per week and activity band (last week's XP under 150, 600, 1,500, or more); first XP of the week enrols; leaving takes effect at once; the game server credits match XP by the UTC date; guest-merged XP does not count; equal XP shares a rank | One shared week boundary compares like with like; bands follow the XP model (a lesson pays about 100–130 XP) |
| A36 | Item analysis runs in the backend a minute after start and then daily, over each learner's first answer to an item's current version once 100 learners answered; learners ranked by share of right first answers for the 27% discrimination index; results and flags go to `ItemAnalysis` and never change status | A single backend instance needs no scheduler; flagged items are reviewed, automatic removal is the report rule |
| A37 | Share cards drawn on the device with Skia into a 1080×1350 PNG in the cache folder (logo, headline and line in the UI language with system fonts shaping Hebrew, the daily challenge's squares, site name); iOS shares the image; Android and any failure share text | No new native module; `expo-file-system` already linked through Expo |
| A38 | Mascot triggers: `dive` during the opponent search, `victory`/`defeat` on results (a shared first place cheers), `think` while "explain my mistake" runs, `sense` in the feedback sheet of a wrong `FIX_BUG` answer | PRD 13.4 ties `sense` to a `FIX_BUG` hint but 13.5 keeps the mascot off while solving; the retry sheet is where the hint is offered |
| A39 | The three hints are offered in every session, jump test and daily challenge included; a hinted first answer is not clean for mastery | L2 and AC-L04 ask for three hints on every item, with no exception for tests |
| A40 | Four bank rules stated as tests writers and reviewers apply alike (`content/README.md`): wrong-option feedback names a thought that really gives that value and states only the fact it missed; hint 3 may point at the exact line or rule but not state the result, chip or option; "taught" means a lesson card or an earlier unit, never a hint; a track's lower and upper difficulty steps are told apart by the ideas combined and the state changes to follow. Gate C and D prompts cite them; all units swept after pass 10 | Ten passes levelled at 17–55 findings, each sampling new cases of the same four kinds; a rule both sides read alike removes the population, not the sample |

### 14.3 Feature ranking and what was rejected

Ranking of the ideas from the owner's brief (1–5 per dimension; for complexity and upkeep, 5 means
cheap):

| Idea | Learning | Experience | Complexity | Upkeep | Total | Decision |
|---|---|---|---|---|---|---|
| Revision mode | 5 | 3 | 5 | 5 | 18 | Yes — cheap, strong fit for students |
| Code execution visualisation | 5 | 5 | 3 | 4 | 17 | Yes — core |
| Skill tree (skill map) | 4 | 5 | 4 | 4 | 17 | Yes — core |
| Spaced repetition | 5 | 3 | 4 | 5 | 17 | Yes — core |
| Learning analytics (strengths and weaknesses) | 4 | 3 | 5 | 5 | 17 | Yes — from attempt data |
| Daily challenges | 3 | 4 | 5 | 4 | 16 | Yes |
| Achievements and badges | 2 | 4 | 4 | 5 | 15 | Yes, limited |
| Adaptive learning | 4 | 4 | 3 | 4 | 15 | Yes, light: review by mastery and jump tests |
| Personalised learning path | 3 | 3 | 3 | 4 | 13 | Merged into adaptive learning |
| AI tutor | 3 | 3 | 3 | 4 | 13 | Yes, limited, on a free model |
| Weekly league | 2 | 4 | 3 | 3 | 12 | Yes, after the XP fix |
| Weekly tournaments | 1 | 3 | 2 | 2 | 8 | **[REJECTED]** — the league covers it |
| Study groups | 2 | 2 | 2 | 2 | 8 | **[REJECTED]** — rooms and friends cover it |

**Rejected, with reasons:** a flat vector mascot (replaced by D5); hearts or energy (documented user
resistance; contradicts real learning); a timer in lessons (no research basis for novices); free
chat (heavy moderation, no learning value); guests in private rooms (an anonymous user cannot be
blocked or reported); access to GitHub repositories and writing to GitHub (no need; harms trust);
tournaments and study groups (covered by league and rooms); running code on the device for scoring
(untrustworthy); 3D backgrounds and motion-tilting badges (no learning value, cost); Lottie and
image-sequence mascots; light mode (not at this stage; tokens are ready).

---

## 15. Done and remaining

### 15.1 Requirements register

Priority: **P0** — the redesign is not achieved without it; **P1** — completes the experience.
Everything is in scope (R1 rule).

| Id | Requirement | Origin | Pri. | Status | Where |
|---|---|---|---|---|---|
| L1 | Seven question formats | Required + recommendation | P0 | Live | §5.3 |
| L2 | Explanation per wrong answer, three-level hints, reveal after two attempts | Required | P0 | Live | §5.5 |
| L3 | Visual execution player (variables, line, output, event-loop queues) | Required | P0 | Live | §5.6 |
| L4 | One skill map with five lesson states | Required | P0 | Live | §5.2 |
| L5 | Readable code display and a mobile code keyboard | Required | P0 | Live (no pinch zoom) | §9.5 |
| L6 | Real accuracy and mastery per concept | Recommendation | P0 | Live | §5.7, §5.8 |
| L7 | Spaced review | Required | P0 | Live | §5.8 |
| L8 | Daily challenge | Recommendation | P1 | Live | §5.9 |
| L9 | Exam revision mode | Recommendation | P1 | Live | §5.10 |
| L10 | Optional placement test in onboarding | Recommendation | P1 | Partly built: the jump test on the map; onboarding only offers it | §5.1, §5.11 |
| C1 | One item model for lessons, puzzles and games | Recommendation | P0 | Live | §8.2 |
| C2 | Strict verification, gates A–D, release rule | Decided | P0 | Built; bank not releasable | §8.6–8.8 |
| C3 | Originality check and licensing record per item | Decided | P0 | Live (H1 legal sign-off open) | §8.10 |
| C4 | A learning reference for every item | Required | P0 | Live | §8.3 |
| C5 | Report and vote on every question, automatic removal | Recommendation | P0 | Live | §8.11 |
| C6 | ≥ 600 items, ≥ 200 duel-eligible | Recommendation | P0 | Authored 604 / 386; 0 `LIVE` | §8.3 |
| S1 | Public profile with privacy settings | Required | P0 | Live (bio editing Not built) | §6.3, §6.4 |
| S2 | Search, friend requests, friends list | Required | P0 | Live | §6.5 |
| S3 | Report and block, username filtering (App Store) | Recommendation | P0 | Live; unblock screen Live; Hebrew list, moderation queue Not built | §6.4 |
| S4 | Presence | Required | P0 | Live | §6.6 |
| S5 | Push notifications and game invitations | Required | P0 | In-app invitations Live; push Live behind `PUSH_ENABLED` (delivery H6) | §6.2, §6.6 |
| M1 | Ranked duel with rating-based matching | Required | P0 | Live | §7.3 |
| M2 | Friends duel by invitation | Required | P0 | Live | §7.5 |
| M3 | Private room 2–4, code, link, lobby, Ready | Required | P0 | Live (universal links need H8) | §7.6 |
| M4 | Transparent scoring, live leaderboard, tie-breakers | Required | P0 | Live (latency credit fixed 2026-12-06) | §7.2 |
| M5 | Reconnect grace and leaver handling | Required | P0 | Live | §7.7 |
| M6 | Ghost opponent instead of self-play | Recommendation | P0 | Live (accounts only) | §7.4 |
| M7 | Match history | Required | P1 | Partly built: last 10 games on the profile | §6.3 |
| M8 | Extra game modes | Required, separate | P1 | Bug Hunt, Output Race Live; Reverse Live | §7.9 |
| B1 | Design system matching the brand | Required | P0 | Live; feedback sounds, pinch zoom, map parallax Live | §9, §9.5, §9.7 |
| B2 | Animated mascot identical to the logo, 3D in feel, 12 states | Decided | P0 | Live 2.5D; speech bubbles Live; GLB Not built | §10 |
| I1 | English and Hebrew UI with RTL; code LTR | Decided | P0 | Live | §9.10 |
| P1 | Achievements and badges | Required | P1 | Live (pinning Not built) | §6.1 |
| P2 | GitHub sign-in and linking | Recommendation | P1 | Behind a flag (H7) | §6.9 |
| R1 | User-level XP and level model | Recommendation | P0 | Live | §5.7 |
| R2 | Streak freeze and smart reminders | Recommendation | P1 | Live (local reminder) | §5.7, §6.2 |
| R3 | Weekly goal (practice days a week) | Recommendation | P1 | Live (sync and setting 2026-12-06) | §5.7 |
| R4 | Weekly league | Recommendation | P1 | Live | §6.7 |
| R5 | "Explain my mistake", free AI, behind a flag | Decided | P1 | Behind a flag (H4) | §5.13 |

### 15.2 Phases 0–6

The PRD's phases are a dependency order (phases 1 and 2 ran in parallel). Each phase's PRD success
conditions are listed with their outcome.

| Phase | Scope | Done | Remaining |
|---|---|---|---|
| 0 — Foundations and trust | Unified `Item` model and migration; `ItemAttempt`; user-level XP and streak; verification pipeline (pre-check and Gate A in CI) and originality check; CI; the old bug fixes; design tokens and fonts; localisation foundation | All built: content model, XP model, executor and trace generator, bank tooling (538 tooling tests at the time), code sandbox (33 tests), 26 new models and 17 enums (since squashed into one init migration, legacy tables dropped), design tokens with contrast test, locales with parity test, lexer, fonts, app root, design kit; old bugs fixed (Appendix B). Success conditions: the 121 old items passed pre-check and Gate A; gates green; language hook active | Docker image build with the sandbox package not yet confirmed (earlier registry timeouts); server error codes instead of English messages; CI audit job fails (H13) |
| 1 — Learning core | Lesson player and 7 formats; feedback and hints; code view and keyboard; execution player; skill map; Home; onboarding with language switch; mascot states `idle wave cheer comfort sense glow think hide sleep` and the 3D path; every screen EN + HE | Done, plus Profile, Settings and auth screens in the new design; Hebrew walk-through of every screen | 3D path (H10); 60 fps and "first item within 30 s" unmeasured on a device (H5); cheek-pouch summary (§15.4) |
| 2 — Building the bank | 604 items in 28 units; migration of old content; rewrite of the Senior block; full verification loop | 604 items authored (386 eligible), old content converted, 29 passes | Release under the new rule (§8.7); H9 human spot-check and pilot (production seed job done 2026-12-06) |
| 3 — Retention | Review and SM-2; daily challenge; revision; weekly goal; freeze; push and smart reminders; achievements; strengths and weaknesses; report and vote | Done, with server push built behind `PUSH_ENABLED`. Success conditions met: a wrong item returns within 3 days; no reminder to someone who met the goal | Server push delivery to phones (H6); daily goal choice (weekly goal sync and setting done 2026-12-06) |
| 4 — Social foundation | Profile and privacy; search; friendship; block and report; username filtering; presence; invitations inbox; `AuthIdentity` and GitHub; README badge; Friend Streak; App Store items | Done (GitHub behind H7); integration tests prove blocked or private users are not exposed | Bio editing; mutual friends; Hebrew word list (H11); moderation queue owner (H3); legal age (H2); Apple revoke key (H12) |
| 5 — Multiplayer | Contract; N-player engine with tests; scoring; Glicko-2 and matching; ghost; friends duel; rooms, lobby, codes, links; reconnect; match history; mascot `dive victory defeat` | Done: engine, `/play`, Play tab, invitations, presence, reconnect and restart recovery, rooms reopening, podium, leaver cooldown, room links, reactions, "how scoring works"; a friends duel played between two simulators (iPhone 17 Pro in Hebrew, iPhone 16e in English): same item each round, clocks in step, draw as a shared first place | A 4-player game with a disconnect and reconnect not yet run as a test (`io/` socket tests exist since 2026-12-06, §11.6); graceful shutdown wait (latency credit done 2026-12-06); universal links (H8) |
| 6 — Depth | Weekly league; three extra modes; "explain my mistake"; share cards; item analysis | League, item analysis, share cards, Bug Hunt, Output Race, AI explain (behind a flag) done. Success conditions met: AI reply never contains the solution; flag off or failing → pre-written text; the league can be turned off | AI live (H4) |

### 15.3 Bugs, gaps and conflicts found 2026-12-06

**Bugs and gaps (to fix):**

| # | Issue | Effect | Fix direction |
|---|---|---|---|
| G1 | Weekly goal from onboarding is kept on the device only; the server returns its default 5 to an account, which replaces it; no setting to change it later | A learner who chose 3 or 7 sees 5 after signing in | **Done 2026-12-06:** sent with every sign-up and the guest merge, stored on `User`, Settings → Weekly goal (§5.7) |
| G2 | Daily goal fixed at 1 lesson (`dailyGoalLessons`); the PRD offers 1, 2 or 3 | No choice; the reminder logic assumes 1 | Add the choice, or decide it stays fixed (owner) |
| G3 | Bio shown on profiles but no screen or API sets it | Always empty | Build editing (160 characters, word-list filter) or remove it |
| G4 | "Explain my mistake" button visible to accounts while `AI_EXPLAIN_ENABLED` is off | A button that does nothing | **Done 2026-12-06:** `explainMistakeAvailable` on the map; hidden unless true (§5.13) |
| G5 | Unused database columns and types: `User.queueCooldownUntil`, `lastRetentionPushDate`, `termsAcceptedAt`, `pinnedAchievementCodes`, `notifyGameInvites`, `notifyFriendRequests`, `notifyStreakRisk`, `notifyLeagueResults`; the `PushToken` model; the `REVERSE` value of `MatchVariant` | Dead schema (CLAUDE.md rule 1) | **Done 2026-12-06:** `queueCooldownUntil`, `termsAcceptedAt`, `aiExplainDateKey`, `aiExplainCount` dropped (init migration edited, `prisma migrate diff` clean); push and Reverse fields are now used (§6.2, §7.9); only pinning stays unused (§11.5) |
| G6 | The production `migrate` image has no `content/` and no `tools/content` | The seed cannot run in production | **Done 2026-12-06:** one-off image `tools/content/seed.Dockerfile` and compose `seed` service (profile tools); built and run against a scratch database; `DEPLOY.md` §3 |
| G7 | The bank is not releasable | Production would serve no items: no lessons, no games | Release under §8.7, then seed |
| G8 | Latency credit reads `socket.handshake.query.ping`, which the app never sends (found while merging this file) | Every player gets 0 ms credit; the "half the ping, up to 250 ms" rule is not in effect | **Done 2026-12-06:** measured by the server (`play:ping` echo, median of 5, capped), §7.2 |
| G9 | Server messages are English strings mapped to translations in the app | String coupling between server and app | Server error codes (PRD 15.2) |
| G10 | `/progress/attempts` and the guest merge trusted the device's right/wrong flag (found 2026-12-06) | A forged "correct" earned XP, mastery and streak | **Done 2026-12-06:** answers judged again on the server with the shared checker and the sandbox; a forged claim earns nothing (`progressVerdict.integration.test.ts`), §5.7 |
| G11 | A review answer paid 5 XP every time, due or not | A forged batch of review answers farmed XP | **Done 2026-12-06:** pays only when the concept was due and the answer reschedules it, once per due cycle (`progress.test.ts`, `progressIntegrity.integration.test.ts`), §5.7 |
| G12 | The "no mistakes" bonus checked only the current batch | A mistake sent in an earlier batch of the same lesson was forgotten | **Done 2026-12-06:** judged on every attempt stored since the lesson's last completion plus the batch (`progressVerdict.integration.test.ts`), §5.7 |
| G13 | `User.startingTrack` was read (README badge) but never written | Dead schema | **Done 2026-12-06:** dropped (SPEC keeps the onboarding level on the device only, §3.1); the badge falls back to Beginner before a first lesson, §11.5 |

The 50 findings of the security and edge-case audit (C-1, H-1…H-5, S-1…S-11, M-1…M-21,
L-1…L-12) are recorded in §12.6; all were fixed on 2026-12-06.

**PRD versus code — owner decisions needed:**

| # | PRD said | Code does | Question for the owner |
|---|---|---|---|
| K1 | Guests may play ghost practice (§4.1) | All of Play needs an account | Keep accounts-only, or open ghost practice to guests? |
| K2 | The rating window applies "after 5 placement games" (AC-M01) | The same 100 + 50-per-5 s window applies to placement players too | Keep, or give placement players a wider (or different) window? |
| K3 | Friends reachable from Play (Play → Friends → invite) and a Profile-tab dot for requests | Friends only from Profile (and links); no dot | Add Friends to Play and a request badge, or keep? |
| K4 | Daily goal of 1, 2 or 3 lessons | Fixed at 1 | See G2 |
| K5 | Minor differences: 4 s between rounds (code 3.5 s); room invitation valid while the lobby is open (code 10 min); presence sent on change (code checks every 3 s, friends only); speed slider in the player (code 3 speeds); onboarding level picks a track (code uses it only for Play's default track) | — | Accept as built, or align |

### 15.4 Specified, not built

Grouped; each item has its section.

- **Learning:** placement test inside onboarding (§5.1); the Unit Sheet (§3.12);
  typed short-value answers for `PREDICT_OUTPUT` (§5.3); the "50 FIX_BUG
  first try" badge (§6.1).
- **Retention:** daily goal
  choice (G2); "save your progress" after the third lesson
  (§4.4).
- **Social:** bio editing (G3); pinning up to 6 badges; friends count and mutual friends; presence
  badge in the profile header; GitHub repo and follower counts in the UI (§6.3, §6.9); moderation queue and anti-cheat review tool (H3); Hebrew word list (H11); avatar
  moderation; request badge on the Profile tab (K3); universal `https://platyko.com/...` links
  (built, need H8; the app scheme works).
- **Multiplayer:** guests in ghost practice (K1); place-swap animation and avatars and levels in
  the lobby; "continued on another device" message; graceful shutdown wait (§7.6–7.8); full match
  replay (§7.10); a 4-player disconnect test in `io/`.
- **Design and mascot:** cheek-pouch XP, mascot in empty and error states, mascot reaction art (§10.3, §10.5, §9.12);
  `glow` on unit mastered and tier promotion (§10.3); real-time 3D mascot and its model contract
  (§10.6, H10).
- **Platform:** analytics for the success measures (§2.8); server error codes (G9); room-code log
  redaction (§11.9); a duel-only item pool (owner decision, §12.6).

**Built on 2026-12-06 (owner decision for v1):** the unblock screen (§6.4), Reverse mode (§7.9),
server push (§6.2, §11.8), the three feedback sounds with a Settings switch, mascot speech bubbles
(§9.7, §10.5) and pinch zoom on code (§9.5). Map parallax was already live (§9.8).

---

## 16. Road to production

### 16.1 Ordered checklist

1. **Release rule in tooling** — finish implementing §8.7 in `tools/content` and `content/README.md`
   (in progress 2026-12-06).
2. **Release the bank** — pass 30 onward under the new rule until three consecutive passes with zero
   confirmed BLOCKING findings; commit the run logs (G7).
3. **Seed in production** — done 2026-12-06 (G6): `seed` compose job, command in `DEPLOY.md` §3.
4. **Human check** — H9: a 5% spot-check per track and a learner pilot (recommended before launch).
5. **Fix the gaps** — G1, G4, G5, G6, G8, G10–G13 and all 50 audit findings (§12.6) done
   2026-12-06; G2, G3 and G9 remain; decide K1–K5.
6. **v1 features** — unblock screen, Reverse mode, server push, feedback sounds, mascot speech
   bubbles and pinch zoom are built (2026-12-06, §15.4); H6 now also unlocks push delivery; set
   `PUSH_ENABLED=true` once it is done, and settle the open owner choice in §6.2.
7. **Build and CI** — confirm the backend Docker image builds with `@project/code-sandbox`
   (isolated-vm); resolve H13 (Prisma 7, vitest 5, tar v8 under `@expo/cli`, image-size v2 under
   `metro`, socket.io-client and ws in `mobile/`, §12.6) so CI's security job passes; keep `typecheck:all`, `lint`, `test:all`,
   `knip` green.
8. **Apple and stores** — H6 (Apple Developer account, APNs key, EAS credentials, store assets),
   H12 (Sign in with Apple key and token encryption key for revoke on deletion), H14 (device
   signing); then deliver server push through APNs (§6.2).
9. **Duel-only pool** — the owner decides whether duel items leave the lesson pool, which closes
   bank scraping (§12.6 residual risk 1).
10. **Links** — H8 (`platyko.com` ownership, `apple-app-site-association`, Android intent filters).
11. **Legal and safety** — H1 (originality and licensing), H2 (minimum age), H3 (report-queue owner
   and response time, and a moderation tool); privacy policy covering AI code sharing, push, GitHub
   data; terms acceptance if required (its column was dropped 2026-12-06; add it back with the feature).
12. **Optional features** — H4 (AI provider keys; re-read free-tier limits), H7 (GitHub OAuth app),
    H11 (Hebrew word list), H10 (3D model).
13. **Performance** — H5 reference device: 60 fps criteria and first-item-in-30-s.
14. **Business model** — Q8 (§2.7), before store listing and AI quota settings are final.
15. **Measurement** — analytics for §2.8 from day one.
16. **Deploy** — per `DEPLOY.md` (Caddy, backend, io, Postgres, backups); migrations are an explicit
    step; run the backup restore test (`infra/backup/pg-restore-test.sh`) before launch and monthly.
    Production was never deployed, so there is no old app or legacy data to migrate.

### 16.2 Owner items H1–H14

| # | Needed | Blocks |
|---|---|---|
| H1 | Legal sign-off on the originality and licensing position (Q1) | Commercial launch |
| H2 | Minimum age and legal requirements for the social layer (Q4) | Social launch |
| H3 | Owner of the report queue and response time (Q5) | Social launch |
| H4 | A free Cloudflare account, its account id and a Workers AI API token (optionally a free Groq key) for "explain my mistake"; ships behind a flag with the pre-written fallback | Live AI explanations only |
| H5 | Reference device for the 60 fps criteria (Q7); simulators until then | Performance sign-off |
| H6 | Apple Developer account, APNs key, EAS credentials, App Store assets | Store submission, real push |
| H7 | A GitHub OAuth app with callback `com.idoyahav.platyko://oauth/github`; its client id and secret in the backend environment with `GITHUB_SIGN_IN_ENABLED=true` (see `backend/.env.example`). Sign-in, linking, profile link and disconnect are built and tested against stubs; hidden until then | GitHub sign-in and linking |
| H8 | Confirmation of `platyko.com` ownership and the `apple-app-site-association` deployment (Q14) | Universal invite links |
| H9 | Human spot-check of a 5% item sample per track and a learner pilot (Q11) | Recommended before launch |
| H10 | A rigged 3D GLB of the logo platypus at `mobile/assets/mascot/platyko.glb`, one clip per state, by a 3D artist (model contract to be written) | Real-time 3D mascot; the 2.5D mascot ships without it |
| H11 | The Hebrew banned-word list for usernames and bios, and where it may live under the language rule (Q13); the English list ships in `packages/user-credentials` | Hebrew username filtering |
| H12 | Sign in with Apple key (team id, key id, .p8) and a token encryption key in the backend environment, so deletion revokes the Apple grant (see `.env.example`); part of H6 | App Store guideline 5.1.1(v) |
| H13 | Remaining advisories whose fixes are breaking upgrades (§12.6): the Prisma CLI chain (`prisma`, `@prisma/config`, `deepmerge-ts`, `effect`; fixed only by Prisma 7; affects the migration CLI's config loader, not request handling), vitest 5, tar v8 under `@expo/cli`, Metro's `image-size` v2 (build-time only, own assets), and socket.io-client and ws in `mobile/`. engine.io, ws on the game server and cross-spawn were upgraded on 2026-12-06. Decide: upgrade to Prisma 7, or approve a reviewed allowlist with an expiry date for CI's audit step (an attempt to add one was blocked by the permission system as weakening a security gate). Critical `shell-quote`, `postcss`, `source-map-js` are patched by overrides | CI security job (fails today) |
| H14 | One-time device signing: the project signs with team PL973694GG, but this Mac has only a Personal Team (S349XH2QD9) certificate and no profile for `com.idoyahav.platyko`. Run the device build once with `-allowProvisioningUpdates -allowProvisioningDeviceRegistration` (or let Xcode's Signing & Capabilities create them) | iOS Debug build on a physical iPhone (simulator builds pass) |

### 16.3 Open questions Q1–Q14

| # | Question | Who | Status | Blocks |
|---|---|---|---|---|
| Q1 | Legal sign-off on originality and licensing (§8.10) | Legal | Open → H1 | Commercial launch |
| Q2 | SM-2 or FSRS? | Engineering | Resolved: SM-2 (A12) | — |
| Q3 | Lexer: library or in-house? | Engineering | Resolved: in-house (A11) | — |
| Q4 | Minimum age and legal requirements for young users | Legal | Open → H2 | Social launch (phase 4) |
| Q5 | Who handles the report queue, with what response time? | Owner | Open → H3 | Social launch |
| Q6 | AI provider | Owner | Resolved by D6 (Cloudflare Workers AI); account and token still needed (H4) | Only the live AI layer |
| Q7 | Reference device for performance tests | Engineering | Open → H5 | Acceptance AC-D10 |
| Q8 | Business model: free, subscription or a mix? | Owner | **Open — OWNER DECISION** (§2.7) | Nothing built today; AI quotas, future limits, store setup |
| Q9 | Keep Code Puzzle as a separate screen? | Owner | Resolved: folded into `CODE_WRITE` (A13) | — |
| Q10 | Should question content ever be offered in Hebrew? | Owner | Resolved 2026-12-07: yes, one translation file per unit under `content/locales/he/` (§9.10); translations are checked structurally, not through the gates | No |
| Q11 | Human 5% spot-check and a learner pilot before launch | Owner | Open → H9 (recommended) | No |
| Q12 | Calibration: grace periods, XP caps, report thresholds, latency credit, similarity thresholds, sandbox limits, item-analysis thresholds, leaver cooldown | Engineering and product | Starting values in use; needs real-world data | No |
| Q13 | Where server-used translations and the Hebrew word list live | Owner | Translations resolved: `packages/locales` (A10); word list open → H11 | Hebrew filtering; push text ready |
| Q14 | Ownership of `platyko.com` for invite links and the README badge | Owner | Open → H8 | Universal links |

### 16.4 Risks

| Risk | Note |
|---|---|
| The release loop has no fixed length | Even under §8.7, every BLOCKING finding restarts the count |
| Correlated blind spots of AI gates | §8.9; H9 is the only independent check |
| `io/` test coverage is narrow | The N-player engine package is tested; the socket layer has tests for the 2026-12-06 audit fixes (§11.6), not yet a 4-player disconnect game |
| Bank scraping | Duel items are also lesson items, whose content is public; a player can look up an item by its text during a game. Needs a duel-only pool (owner decision, §12.6) |
| Games live in memory | A restart ends running games (recovered by `play:sync`); one io instance only |
| Refresh-token reuse in development | A Metro full reload during a refresh can leave two runtimes holding one refresh token; the second use is treated as reuse and revokes every session. Seen once (15 Nov); production has no such reload and the language switch flushes tokens first; a short grace for the previous token exists |
| isolated-vm in maintenance mode | Fallback `quickjs-emscripten` behind the same interface (§11.7) |
| Mascot frame rate and cut quality | Unmeasured on a device (H5); rim defect (§10.2) |
| Free AI tiers change without notice | The fallback makes changes harmless; re-read limits before launch |
| Sub-agent usage limits | Long verification loops hit the shared 5-hour usage limit (all four agents stopped on 14 Nov and resumed) |
| Native dependencies | Adding one requires a rebuild of the simulator and device apps |
| League pressure, notification fatigue | League can be left; at most one retention push a day |
| Scoring fairness on slow networks | Latency credit measured on the server since 2026-12-06 (G8); values need real-world calibration (Q12) |
| Legal and store review | H1–H3, H12, App Store report-and-block and filtering requirements |

### 16.5 Dependencies and licenses

Added for the redesign (each needed explicit approval):

| Package | Where | Reason | License |
|---|---|---|---|
| acorn, acorn-walk | tools/content | Parse snippets: banned constructs, construct scan, trace instrumentation | MIT |
| zod | tools/content | Unit-file schema validation | MIT |
| react-native-svg | mobile | Vector shapes, icons and rings (QR code) | MIT |
| @shopify/react-native-skia | mobile | Mascot canvas, ambient water, glow and particles, share cards | MIT |
| expo-linear-gradient, expo-blur | mobile | Background depth and sheet scrims | MIT |
| expo-localization | mobile | Device language on first launch, RTL flag | MIT |
| expo-audio | mobile | Three feedback sounds (§9.7) | MIT |
| expo-linking | mobile | Room and friend links | MIT |
| expo-clipboard, expo-sharing, react-native-view-shot | mobile | Copy codes, share cards | MIT |
| expo-device | mobile | Physical-device check for push tokens | MIT |
| expo-splash-screen | mobile | Hold the splash until fonts and language are ready | MIT |
| expo-crypto | mobile | Attempt idempotency ids | MIT |
| @expo-google-fonts/rubik, @expo-google-fonts/jetbrains-mono | mobile | UI and code fonts | MIT (package), OFL-1.1 (fonts) |
| react-native-qrcode-svg 6.3.21 (pinned, released 2025-12) | mobile | Friend-link QR code; pure JavaScript, no native rebuild | MIT |

Already present and kept: `expo-notifications` (local reminder, device registration for server push),
`react-native-gesture-handler`, Reanimated, `isolated-vm` (`@project/code-sandbox`),
`expo-file-system` (now a direct dependency for share cards). Tool outside the project:
`agent-device` CLI (A18); mascot-art Python environment (`rembg`, `opencv-python-headless`).

### 16.6 A smaller first release

The PRD's fallback, if a release was needed before everything was complete, was to stop at the end
of phase 2 (new learning, verified bank, design, two languages, mascot) beside the old duel. Every
phase is now built and the old duel is gone, so that cut no longer applies: the gate to any release
is the bank (§16.1 steps 1–3). Rule R1 keeps the full scope (phases 0–6).

---

## 17. How we work

### 17.1 Development rules

- Re-read this file (and `content/README.md` for content work) at the start of every session and
  after any context reset.
- Never push, never touch `main`, never deploy, never migrate a shared or production database
  unless the owner asks. Small logical local commits.
- English only; Hebrew only in `packages/locales/he.json` (R2).
- `CLAUDE.md` applies in full, except the 80-line limit (R3).
- After every change: `npm run typecheck:all`, `npm run lint`, `npm run test:all`, `npx knip`
  (plus `npm run check:language`; `npm run content:verify` after editing `content/`;
  `npm run build:packages` after editing `packages/*`).
- Add before removing: new models beside old ones, migrate and verify, then remove the old ones.
- Secrets are never committed; a feature needing external credentials sits behind a flag and
  degrades silently.
- At most two sub-agents at a time; sub-agents default to Sonnet; Opus only for hard engineering;
  show the owner any change to usage settings before making it.
- Every new dependency needs explicit approval (§16.5).
- When this file and the code disagree, fix this file; when a decision is made, log it in §14.

### 17.2 Content authoring and verification (summary)

Full rules and commands: **`content/README.md`**; prompts: `content/verification/prompts/`. The
loop is meant to run under `/goal` (or an equivalent loop) with the release condition as the goal.

1. **Brief:** a per-unit brief from the author prompt template, filled from
   `content/concept-catalog.json` and `tools/content/src/bank/curriculum.ts`.
2. **Author:** writes `content/units/<track>/<nn>-<unit>.json`, runs `sources --update-ledger` and
   `verify --unit <slug> --write-traces` (online).
3. **Main thread:** re-runs `verify --offline` over the whole bank (duplicates are cross-unit),
   reads a sample, commits the unit with its trace file.
4. **Pass:** `pass start --complete`; Gate B, C and D agents per batch of units with the stored
   prompts (A14, A24); `pass finish` compares findings and writes the run log.
5. **Confirm and fix:** a second reviewer confirms each finding (§8.7); fix agents per batch work
   from briefs written from the confirmed findings; fresh reviewers check every changed item before
   the next pass; recurring kinds of finding become rules in the README (A40).
6. **Release:** after three consecutive passes with zero confirmed BLOCKING findings, the seed
   loads `LIVE` (`npm --prefix backend run prisma:seed`).

### 17.3 Local tooling notes

- Simulator: iPhone 17 Pro `E5F01F76-1E58-40B2-9E8C-0F834E323D48`; app at
  `mobile/ios/build/Build/Products/Debug-iphonesimulator/Platyko.app` (rebuild with
  `npx expo prebuild --platform ios` and `xcodebuild` after adding a native dependency). The Debug
  build passed on the iPhone 16e and iPhone 17 Pro simulators on 2026-11-26 (after `pod install`
  removed a stale `ExpoGL` pod left from the reverted 3D attempt).
- Automation: `agent-device --session app open com.idoyahav.platyko --platform ios --device
  "iPhone 17 Pro"`, then `press 'label="…"'`, `snapshot -i`; close stale sessions with
  `agent-device close --session <name>`; screenshots with `xcrun simctl io <udid> screenshot`.
- Start Metro **without** `CI=1` (`npx expo start --port 8081 --clear < /dev/null`), otherwise it
  serves a stale bundle after edits.
- Mascot layers are regenerated with `tools/mascot-art/cut_layers.py` (Python venv with `rembg`,
  `opencv-python-headless`; see its README).

---

## Appendix A. Research sources

Accessed 14 November 2026 unless noted. "Snippet" = from a search-result summary, lower
reliability. Numbers are permanent (gaps are numbers never assigned).

**Mobile learning products:** S1 J. Mazal, "How Duolingo reignited user growth", Lenny's
Newsletter, 2023 — https://www.lennysnewsletter.com/p/how-duolingo-reignited-user-growth ·
S2 Duolingo Blog, "Improving the streak", 2020 — https://blog.duolingo.com/improving-the-streak ·
S3 Lenny's Newsletter, "Duolingo streaks", 2024 — https://www.lennysnewsletter.com/p/duolingo-streaks ·
S4 Duolingo Blog, "Product lessons: Friend Streak", 2024 — https://blog.duolingo.com/product-lessons-friend-streak/ ·
S5 Duolingo Blog, "How Duolingo streak builds habit" — https://blog.duolingo.com/how-duolingo-streak-builds-habit ·
S6 PiunikaWeb, reaction to the path UI, 2022 — https://piunikaweb.com/2022/12/16/duolingo-app-update-with-path-ui-faces-backlash-from-users/ ·
S7 Android Authority, Energy system and reader poll, 2025 — https://www.androidauthority.com/quitting-duolingo-energy-system-3599842/ ·
S8 PYMNTS, Duolingo earnings, 2026 — https://www.pymnts.com/earnings/2026/duolingo-bets-on-user-growth-to-outpace-ai-disruption/ ·
S9 Brilliant Help, "Leagues FAQ" — https://brilliant.org/help-redirect/en/articles/6399120-leagues-faq ·
S10 Rive Blog, Brilliant's Koji, 2026 — https://framer.rive.app/blog/brilliant-builds-its-math-and-coding-tutor-character-with-rive ·
S11 Mimo, App Store — https://apps.apple.com/us/app/mimo-learn-coding-programming/id1133960732 ·
S12 Sololearn, App Store — https://apps.apple.com/us/app/sololearn-learn-to-code/id1210079064 ·
S13 Sololearn Discuss, streak lost on repeating a lesson — https://ai.sololearn.com/pl/Discuss/3326014/lost-my-streak-even-though-i-repeated-and-completed-a-lesson

**Coding challenges and multiplayer:** S14 LeetCode Discuss, contest rating (snippet) — https://leetcode.com/discuss/general-discussion/468851/New-Contest-Rating-Algorithm-It's-HERE!/ ·
S15 LeetCode Support, Time Travel Tickets (snippet) — https://support.leetcode.com/hc/en-us/articles/14677342930835-What-Are-Time-Travel-Tickets ·
S16 Codewars Docs, Ranks — https://docs.codewars.com/gamification/ranks ·
S17 Codewars Docs, Honor — https://docs.codewars.com/gamification/honor ·
S18 Codewars Docs, approval and retirement — https://docs.codewars.com/curation/references/approval-retirement-criteria/ ·
S19 Codewars Docs, Kata curation — https://docs.codewars.com/curation/kata ·
S20 Exercism Docs, Concept exercises — https://exercism.org/docs/building/tracks/concept-exercises ·
S21 Exercism JavaScript LICENSE (MIT) — https://raw.githubusercontent.com/exercism/javascript/main/LICENSE ·
S22 CodeCombat Blog, competitive multiplayer programming, 2014 — https://blog.codecombat.com/introducing-competitive-multiplayer-programming ·
S23 Kahoot scoring formula, read from a copy of the official 2023 article — https://z3n-irynaparahailo.zendesk.com/hc/en-us/articles/15168229444113 (official page blocked: https://support.kahoot.com/hc/articles/115002303908) ·
S24 Kahoot Support, joining a game (snippet) — https://support.kahoot.com/hc/en-us/articles/360039890713-Kahoot-join-How-to-join-a-Kahoot-game ·
S25 CodinGame Forum, Clash of Code types (snippet) — https://forum.codingame.com/t/clash-of-codes-types/1115 ·
S26 GamesBeat, QuizUp (snippet) — https://gamesbeat.com/plain-vanillas-quizup-for-iphone-will-be-the-biggest-trivia-game-in-the-world/ ·
S59 M. Glickman, "Example of the Glicko-2 system" — https://www.glicko.net/glicko/glicko2.pdf (public domain per https://en.wikipedia.org/wiki/Glicko_rating_system) ·
S60 Microsoft Research, TrueSkill — https://www.microsoft.com/en-us/research/project/trueskill-ranking-system/ ·
S64 G. Gambetta, "Client-Server Game Architecture" — https://www.gabrielgambetta.com/client-server-game-architecture.html ·
S65 FACEIT Support, leaver policy (snippet) — https://support.faceit.com/hc/en-us/articles/20413035342108-AFK-Leaver-noShow-Bans-Elo-FAQ ·
S98 dev.to, Clash of Code — https://dev.to/thelegendski/codingame-clash-of-code-hmb

**Pedagogy and learning science:** S27 Lister et al., 2004 — https://www.cs.auckland.ac.nz/~j-hamer/ITiCSE04-wg.pdf ·
S28 Lopez et al., 2008 — https://opus.lib.uts.edu.au/handle/10453/10806 ·
S29 Sentance et al., PRIMM, 2019 — https://eprints.gla.ac.uk/229013 ·
S30 Van der Kleij et al., elaborated feedback, 2015 — https://scinapse.io/papers/2110661236 ·
S31 CS1 concept inventory — https://www.springerprofessional.de/doi/10.1145/2839509.2844559 ·
S32 Parsons problems review, 2022 — https://aaltodoc.aalto.fi/items/a77c8afa-0f57-4ef6-85d2-4f982776677c ·
S33 Harms et al., distractors in Parsons problems, 2016 — https://profiles.wustl.edu/en/publications/distractors-in-parsons-problems-decrease-learning-efficiency-for-/ ·
S34 Dunlosky, learning techniques, 2013 — https://www.aft.org/ae/fall2013/dunlosky ·
S35 Retrieval and spacing in programming courses, NSF PAR — https://par.nsf.gov/servlets/purl/10544324 ·
S36 Washington State University, seductive details, 2020 (snippet) — https://news.wsu.edu/press-release/2020/03/19/seductive-details-inhibit-learning ·
S37 Frontiers in Education, time pressure, 2025 — https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2025.1567709/pdf ·
S38 Rodriguez, 2005, optimal number of options — via a secondary source; not verified directly, no link ·
S39 Loupe (no license) — https://github.com/latentflip/loupe ·
S40 SM-2 — https://super-memory.com/english/ol/sm2.htm ·
S41 ts-fsrs — https://github.com/open-spaced-repetition/ts-fsrs ·
S56 Doughty et al., MCQs from GPT-4, 2024 — https://arxiv.org/abs/2312.03173v1 ·
S57 University of Warwick, AI and human questions compared — https://warwick.ac.uk/fac/cross_fac/eduport/edufund/projects/yang/projects/a-comparative-study-of-ai-generated-gpt-4-and-human-crafted-mcqs-in-programming-education/ ·
S58 BMC Medical Education, item analysis, 2024 — https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11040895/ ·
S85 Bastani et al., PNAS, 2025 (snippet) — https://papers.ssrn.com/abstract=4895486 ·
S86 CS50 Duck (snippet) — https://cs.harvard.edu/malan/publications/V1fp0567-liu.pdf ·
S88 Sailer & Homner, gamification meta-analysis, 2020 — https://link.springer.com/article/10.1007/s10648-019-09498-w ·
S95 Python Tutor, JavaScript — https://pythontutor.com/javascript.html ·
S96 Margulieux and Morrison, subgoal labels, 2020 — https://doaj.org/article/9a2c85d66fd54ec9ab019e9a510bbf17 ·
S99 Survey of programming on touch devices, incl. TouchDevelop — https://arxiv.org/abs/1708.05805

**Curricula and licensing:** S42 U.S. Copyright Office FAQ — https://www.copyright.gov/help/faq/faq-protect.html ·
S43 MDN, attribution and licensing — https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Attrib_copyright_license ·
S44 MDN Curriculum — https://developer.mozilla.org/en-US/curriculum/ ·
S45 ECMA-262 copyright notice — https://tc39.es/ecma262/#sec-copyright-and-software-license ·
S46 MIT 6.102 — https://web.mit.edu/6.102/www/sp26/ ·
S47 javascript.info license — https://github.com/javascript-tutorial/en.javascript.info/blob/master/LICENSE.md ·
S48 Eloquent JavaScript — https://eloquentjavascript.net/ ·
S49 The Odin Project license — https://github.com/TheOdinProject/curriculum/blob/main/license.md ·
S50 freeCodeCamp README — https://github.com/freeCodeCamp/freeCodeCamp/blob/main/README.md ·
S51 Harvard CS50x — https://cs50.harvard.edu/x/ ; license https://cs50.harvard.edu/x/license/ ·
S52 CS50 Web — https://cs50.harvard.edu/web/ ·
S53 Full Stack Open — https://fullstackopen.com/en/about ·
S54 Stanford CS193X — https://web.stanford.edu/class/cs193x/ ·
S55 You Don't Know JS Yet — https://github.com/getify/You-Dont-Know-JS

**Mascot and animation:** S66 Meta-analysis of pedagogical agents, 2021 (snippet) — https://doi.org/10.1007/s10648-020-09587-1 ·
S67 Lester et al., the persona effect, 1997 (snippet) — https://chi1997.acm.org/proceedings/paper/jl.html ·
S68 Duolingo Blog, World character visemes, 2022 — https://blog.duolingo.com/world-character-visemes/ ·
S69 Rive Blog, Duolingo's Lily — https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life ·
S70 Australian Museum, Platypus — https://australian.museum/learn/animals/mammals/platypus/ ·
S71 Anich et al., biofluorescence in the platypus, 2020 (snippet) — https://doi.org/10.1515/mammalia-2020-0027 ·
S72 Rive Docs, React Native runtime — https://rive.app/docs/runtimes/react-native/react-native ·
S73 Rive Docs, Expo (snippet) — https://rive.app/docs/runtimes/react-native/adding-rive-to-expo ·
S74 Reanimated Docs, Accessibility — https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility/ ·
S75 React Native Docs, AccessibilityInfo — https://reactnative.dev/docs/accessibilityinfo ·
S89 Duolingo Blog, streak milestone animation — https://blog.duolingo.com/streak-milestone-design-animation ·
S90 React Native Skia, bundle size (snippet) — https://shopify.github.io/react-native-skia/docs/getting-started/bundle-size ; Expo Docs, Skia — https://docs.expo.dev/versions/latest/sdk/skia/ ·
S93 Duolingo Blog, new home screen, 2022 — https://blog.duolingo.com/new-duolingo-home-screen-design/ ·
S94 Rive Blog, creative technologists at Duolingo, 2024 — https://rive.app/blog/creative-technologists-duolingo-s-solution-to-the-designer-to-developer-handoff ·
S97 Rive Blog, animations at Brilliant, 2024 — https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations

**Technology:** S61 Socket.IO, Connection state recovery — https://socket.io/docs/v4/connection-state-recovery ·
S62 Socket.IO, Redis Streams adapter — https://socket.io/docs/v4/redis-streams-adapter/ ·
S63 Socket.IO, Using multiple nodes — https://socket.io/docs/v4/using-multiple-nodes/ ·
S76 GitHub Docs, OAuth scopes — https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps ·
S77 GitHub Docs, Authorizing OAuth apps — https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps ·
S78 GitHub Changelog, August 2026 — https://github.blog/changelog/2026-08-14-multiple-redirect-uris-and-token-refresh-for-oauth-apps ·
S79 GitHub Docs, REST rate limits — https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api ·
S80 Apple, App Review Guidelines — https://developer.apple.com/app-store/review/guidelines/ ·
S81 Expo Docs, Notifications — https://docs.expo.dev/versions/latest/sdk/notifications/ ·
S82 Expo Docs, Linking — https://docs.expo.dev/linking/overview/ ·
S83 isolated-vm — https://github.com/laverdet/isolated-vm ·
S84 quickjs-emscripten — https://github.com/justjake/quickjs-emscripten ·
S87 Claude Docs, Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching ·
S91 Expo Docs, Authentication — https://docs.expo.dev/guides/authentication/ ·
S92 GitHub Docs, GitHub Apps versus OAuth Apps — https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/differences-between-github-apps-and-oauth-apps ·
S100 Cloudflare Docs, Workers AI pricing (read 14 Nov 2026) — https://developers.cloudflare.com/workers-ai/platform/pricing/ ·
S101 Cloudflare Docs, Workers AI data usage (read 14 Nov 2026) — https://developers.cloudflare.com/workers-ai/platform/data-usage/ ·
S102 Third-party summaries of free model tiers (snippet) — https://openrouter.ai/blog/tutorials/free-llm-apis-compared/ ; https://www.aifreeapi.com/en/posts/google-gemini-api-free-tier ·
S103 Groq Docs, rate limits and "Your data" (read 14 Nov 2026) — https://console.groq.com/docs/rate-limits ; https://console.groq.com/docs/your-data

**Research limits:** the official pages of Kahoot, LeetCode, CodinGame and the Mimo help centre
blocked access (details rest on snippets or copies); Mimo and Sololearn code-input widgets were not
verified; most academic findings came from summaries. Not found: a controlled study of a mascot's
effect on retention; a study of JavaScript-specific misconceptions; a study of chip input against a
keyboard; an industry standard for reconnect windows; single-instance Socket.IO capacity figures.
Unverified in the PRD and since settled by the build: Rubik's Hebrew coverage and license (used,
OFL); the mascot's animation path (Skia, not SVG); whether a language switch needs a restart (yes,
A17).

---

## Appendix B. Starting point before the redesign

The app as scanned at HEAD `a514004` on 14 November 2026 (PRD section 2), and what replaced each
part. Kept for context only; none of it is in the code now.

| Area | Before | Now |
|---|---|---|
| Stack (removed UI: `theme/theme.ts`, `TerminalFrame`, `TerminalHeader`, `MatrixRain`, `MatrixBurst`, `TypewriterText`, `LearnRoadmapScreen`, `duelLive` slice) | RN 0.81.5, Expo 54, React 19.1, Redux Toolkit, React Navigation 7, Reanimated 4.1; no Lottie, Rive, Skia, SVG or audio library. Backend Express 5, Prisma, Postgres 16, Zod, JWT; no backend tests. `io/` Socket.IO 4.8, single `/duel` namespace, ~1,230 lines, no tests. Planned single EC2 with Docker Compose; no CI, no Redis, no monitoring | Same stack plus Skia and SVG; backend and package tests; `/play`; CI |
| Navigation | Tabs Home, Learn, Duel, Profile; Code Puzzle only from a Home tile; 3-step onboarding (JUNIOR/MID/SENIOR, a goal that affected nothing, 10/15/25 daily minutes); Duel blocked for guests by a native `Alert` | §3.12, §5.1 |
| Home | Daily minutes goal; a 7-dot streak row not tied to weekdays that vanished past 7; level and XP bar; three tiles; "Continue Learning" only switched tab; no weekly goals | §3.2 |
| Learning | 3 blocks × 10 exercises per level, titles hardcoded in the client; a roadmap with only "Start"; `MCQ` and `PUZZLE` (pick a word from 4) only; regex highlighting of 13 keywords, no line numbers, 170 px height cap; a "Live Output" placeholder; a wrong answer said only "Try again."; right answer: green, MatrixBurst, Next | §5 |
| Bugs | Accuracy and stars always 100% and 3 stars; a guest signing in by email lost local progress; the profile "Lessons" stat never updated and was really `currentExerciseIndex` | Fixed (§5.7, §4.2) |
| Code Puzzle | 21 beginner one-line puzzles, no level, explanation or hint; one-line input, no snippet; judged on the server (accepted answers, else 3 test cases in isolated-vm, 32 MB, 100 ms); "Reveal answer" free | `CODE_WRITE` (A13) |
| XP and streak | 250 XP per right answer and level `floor(xp/250)+1` (every answer a level); XP and streak per experience-level row (`UserProgress`; the planned conversion was new XP = old XP / 25 and the highest streak across rows, moot because production was never deployed); XP farmable (10 repeat solves = 2,500 XP per puzzle; uncapped solo duel; guest snapshot trusted up to 100,000 XP); no freeze; daily practice seconds only, no history; the 19:00 reminder always sent | §5.7 |
| Duel | 5 rounds, 60 s, 3 attempts, 4 s between rounds; one point to the first right answer, no tie-breaker; FIFO queue, no rating; after 25 s a "solo" game against a copy of oneself that paid XP and counted as a win; 10 questions; no reconnect grace (forfeit after 9–12 s); answer hidden until round end and server timer (kept); token checked at connect only; state in memory; two players hard-coded. Bugs: replay always showed player 1 as "me"; end-of-match XP under-reported; rematch skipped the "already in a match" check; `DuelSession.startedAt` was the end time; deleting an account deleted opponents' history | §7 |
| Profile and social | Avatar, username, email, level, win ratio, preferences, deletion; no friends, search, public profile, achievements, leaderboards, history, privacy, report or block, remote push | §6 |
| Brand | Mascot only in the icon, splash and emails; UI "CYBERDECK" (warm black, yellow, magenta, cyan, system font) against navy/orange/yellow brand assets; all strings hardcoded English, no RTL | §9, §10 |
| Strengths kept | Mature auth (refresh rotation, `tokenVersion`, OTP, errors never leak); non-blocking sandbox; SERIALIZABLE XP writes with retry; full guest mode and migration; Reduce Motion in 10 components and haptics; short files, shared packages, knip | §11 |

**Problem summary (PRD 2.10):** pedagogy — a wrong answer taught nothing (critical); content — small
bank, no tagging, no checks (critical); trust — XP farmable, inflated solo wins (high); motivation —
meaningless level, accuracy always 100% (high); UX — no map state, "Continue" did not resume (high);
brand — mascot absent, UI off-brand (high); multiplayer — no rating, no grace, 10 questions (high);
social — absent; operations — no CI, no backend or io tests, no monitoring (medium); App Store —
report and block, username and avatar filtering, Apple token revocation missing (blocked social
launch). Each is addressed in the sections cited above.
