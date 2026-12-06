-- The whole schema in one migration. Prisma generates everything except the two SQL helpers
-- that keep "User"."friendCode" and "User"."usernameLower" valid for every writer, and the
-- text_pattern_ops class of the username prefix index.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- Default of "User"."friendCode": 8 characters from an alphabet without look-alikes
-- (no 0, O, 1, I, L), retried until unused. Randomness comes from gen_random_uuid(), which is
-- cryptographically strong; hashing it gives 32 uniform bytes, two per character.
CREATE FUNCTION generate_friend_code() RETURNS text
LANGUAGE plpgsql VOLATILE
SET search_path FROM CURRENT
AS $$
DECLARE
  alphabet CONSTANT text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  random_bytes bytea;
  candidate text;
BEGIN
  LOOP
    random_bytes := sha256(uuid_send(gen_random_uuid()));

    SELECT string_agg(
             substr(
               alphabet,
               1 + (get_byte(random_bytes, 2 * character_position) * 256 + get_byte(random_bytes, 2 * character_position + 1)) % length(alphabet),
               1
             ),
             '' ORDER BY character_position
           )
    INTO candidate
    FROM generate_series(0, 7) AS character_position;

    EXIT WHEN NOT EXISTS (SELECT 1 FROM "User" WHERE "friendCode" = candidate);
  END LOOP;

  RETURN candidate;
END $$;

-- CreateEnum
CREATE TYPE "Track" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT');

-- CreateEnum
CREATE TYPE "ItemFormat" AS ENUM ('PREDICT_OUTPUT', 'TRACE', 'PARSONS', 'FILL_BLANK', 'FIX_BUG', 'CODE_WRITE', 'CONCEPT_MCQ');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('DRAFT', 'LIVE', 'FLAGGED', 'RETIRED');

-- CreateEnum
CREATE TYPE "ItemReportReason" AS ENUM ('WRONG_ANSWER', 'UNCLEAR', 'TYPO', 'OTHER');

-- CreateEnum
CREATE TYPE "AttemptContext" AS ENUM ('LESSON', 'REVIEW', 'DAILY_CHALLENGE', 'REVISION', 'JUMP_TEST');

-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('GOOGLE', 'APPLE', 'GITHUB');

-- CreateEnum
CREATE TYPE "FriendshipStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "ProfileVisibility" AS ENUM ('EVERYONE', 'FRIENDS', 'NOBODY');

-- CreateEnum
CREATE TYPE "FriendRequestPolicy" AS ENUM ('EVERYONE', 'CODE_ONLY');

-- CreateEnum
CREATE TYPE "PresenceVisibility" AS ENUM ('FRIENDS', 'NOBODY');

-- CreateEnum
CREATE TYPE "GameInvitePolicy" AS ENUM ('FRIENDS', 'NOBODY');

-- CreateEnum
CREATE TYPE "ReportTargetKind" AS ENUM ('USERNAME', 'AVATAR', 'BIO', 'BEHAVIOUR');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'REVIEWED');

-- CreateEnum
CREATE TYPE "MatchMode" AS ENUM ('RANKED', 'FRIEND', 'ROOM', 'GHOST');

-- CreateEnum
CREATE TYPE "MatchVariant" AS ENUM ('CLASSIC', 'BUG_HUNT', 'OUTPUT_RACE', 'REVERSE');

-- CreateEnum
CREATE TYPE "GameInviteKind" AS ENUM ('DUEL', 'ROOM');

-- CreateEnum
CREATE TYPE "GameInviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED');

-- CreateTable
CREATE TABLE "AuthIdentity" (
    "provider" "AuthProvider" NOT NULL,
    "subject" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "providerRefreshToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthIdentity_pkey" PRIMARY KEY ("provider","subject")
);

-- CreateTable
CREATE TABLE "Item" (
    "id" TEXT NOT NULL,
    "track" "Track" NOT NULL,
    "unit" TEXT NOT NULL,
    "concept" TEXT NOT NULL,
    "lessonId" TEXT,
    "format" "ItemFormat" NOT NULL,
    "variant" TEXT,
    "difficulty" INTEGER NOT NULL,
    "payload" JSONB NOT NULL,
    "provenance" JSONB NOT NULL,
    "duelEligible" BOOLEAN NOT NULL,
    "timeLimitSec" INTEGER,
    "reverseTestIndex" INTEGER,
    "reverseWrongSolutions" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "status" "ItemStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL,
    "orderInUnit" INTEGER NOT NULL,
    "flaggedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentUnit" (
    "unit" TEXT NOT NULL,
    "track" "Track" NOT NULL,
    "orderInTrack" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "concepts" JSONB NOT NULL,
    "lessons" JSONB NOT NULL,
    "conceptCardTraces" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "ContentUnit_pkey" PRIMARY KEY ("unit")
);

-- CreateTable
CREATE TABLE "ItemFeedback" (
    "itemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "vote" INTEGER,
    "reportReason" "ItemReportReason",
    "reportedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ItemFeedback_pkey" PRIMARY KEY ("itemId","userId")
);

-- CreateTable
CREATE TABLE "ItemAnalysis" (
    "itemId" TEXT NOT NULL,
    "itemVersion" INTEGER NOT NULL,
    "answerCount" INTEGER NOT NULL,
    "difficultyIndex" DOUBLE PRECISION NOT NULL,
    "discriminationIndex" DOUBLE PRECISION NOT NULL,
    "flags" JSONB NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ItemAnalysis_pkey" PRIMARY KEY ("itemId")
);

-- CreateTable
CREATE TABLE "ContentBank" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "bankHash" TEXT NOT NULL,
    "verificationRunId" TEXT,
    "loadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentBank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushToken" (
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushToken_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "Achievement" (
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("userId","code")
);

-- CreateTable
CREATE TABLE "LeagueGroup" (
    "id" TEXT NOT NULL,
    "weekStart" TEXT NOT NULL,
    "activityBand" INTEGER NOT NULL,

    CONSTRAINT "LeagueGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeagueMembership" (
    "userId" TEXT NOT NULL,
    "weekStart" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "weeklyXp" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LeagueMembership_pkey" PRIMARY KEY ("userId","weekStart")
);

-- CreateTable
CREATE TABLE "ItemAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "itemVersion" INTEGER NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "attemptNo" INTEGER NOT NULL,
    "optionIndex" INTEGER,
    "usedHint" INTEGER NOT NULL DEFAULT 0,
    "context" "AttemptContext" NOT NULL,
    "lessonId" TEXT,
    "xpAwarded" INTEGER NOT NULL DEFAULT 0,
    "localDate" TEXT NOT NULL,
    "clientAttemptId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItemAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonCompletion" (
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "firstCompletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastCompletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bestAccuracy" INTEGER NOT NULL,
    "flawless" BOOLEAN NOT NULL,

    CONSTRAINT "LessonCompletion_pkey" PRIMARY KEY ("userId","lessonId")
);

-- CreateTable
CREATE TABLE "LessonResume" (
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "state" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonResume_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "ConceptMastery" (
    "userId" TEXT NOT NULL,
    "concept" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "repetitions" INTEGER NOT NULL DEFAULT 0,
    "intervalDays" INTEGER NOT NULL,
    "ease" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "lastReviewedAt" TIMESTAMP(3),
    "recentFirstAttempts" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "ConceptMastery_pkey" PRIMARY KEY ("userId","concept")
);

-- CreateTable
CREATE TABLE "PracticeDay" (
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "lessonsCompleted" INTEGER NOT NULL DEFAULT 0,
    "itemsAnswered" INTEGER NOT NULL DEFAULT 0,
    "xpEarned" INTEGER NOT NULL DEFAULT 0,
    "unratedMatchXpGames" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PracticeDay_pkey" PRIMARY KEY ("userId","date")
);

-- CreateTable
CREATE TABLE "DailyChallengeResult" (
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "correctCount" INTEGER NOT NULL,
    "totalCount" INTEGER NOT NULL,
    "resultGrid" JSONB NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyChallengeResult_pkey" PRIMARY KEY ("userId","date")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" TEXT NOT NULL,
    "mode" "MatchMode" NOT NULL,
    "variant" "MatchVariant" NOT NULL DEFAULT 'CLASSIC',
    "track" "Track" NOT NULL,
    "rounds" INTEGER NOT NULL,
    "itemIds" TEXT[],
    "roomCode" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchParticipant" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "userId" TEXT,
    "seat" INTEGER NOT NULL,
    "placement" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "correctCount" INTEGER NOT NULL,
    "correctTimeMs" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "ratingBefore" DOUBLE PRECISION,
    "ratingAfter" DOUBLE PRECISION,
    "left" BOOLEAN NOT NULL DEFAULT false,
    "isGhost" BOOLEAN NOT NULL DEFAULT false,
    "ghostSourceParticipantId" TEXT,
    "xpAwarded" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MatchParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameInvite" (
    "id" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "kind" "GameInviteKind" NOT NULL,
    "track" "Track",
    "roomCode" TEXT,
    "status" "GameInviteStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameInvite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AntiCheatFlag" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "matchId" TEXT,
    "kind" TEXT NOT NULL,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AntiCheatFlag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordReset" (
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastSentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordReset_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "PendingRegistration" (
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "registrationToken" TEXT NOT NULL,
    "guestSnapshot" JSONB NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastSentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PendingRegistration_pkey" PRIMARY KEY ("email")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "family" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Friendship" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "addresseeId" TEXT NOT NULL,
    "status" "FriendshipStatus" NOT NULL,
    "streakEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "Friendship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Block" (
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Block_pkey" PRIMARY KEY ("blockerId","blockedId")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT,
    "targetUserId" TEXT,
    "targetKind" "ReportTargetKind" NOT NULL,
    "reason" TEXT NOT NULL,
    "context" JSONB,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "hashedPassword" TEXT,
    "avatarUrl" TEXT,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "emailBounced" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastActiveAt" TIMESTAMP(3),
    "lastSignInAt" TIMESTAMP(3),
    "guestMergedAt" TIMESTAMP(3),
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "usernameLower" TEXT NOT NULL DEFAULT '',
    "friendCode" TEXT NOT NULL DEFAULT generate_friend_code(),
    "bio" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "xpTotal" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "streakCurrent" INTEGER NOT NULL DEFAULT 0,
    "streakBest" INTEGER NOT NULL DEFAULT 0,
    "streakFreezes" INTEGER NOT NULL DEFAULT 0,
    "streakLastActivityDate" TEXT,
    "streakLastCheckedDate" TEXT,
    "weeklyGoalDays" INTEGER NOT NULL DEFAULT 5,
    "dailyGoalLessons" INTEGER NOT NULL DEFAULT 1,
    "jumpedTracks" "Track"[] DEFAULT ARRAY[]::"Track"[],
    "profileVisibility" "ProfileVisibility" NOT NULL DEFAULT 'EVERYONE',
    "friendRequestPolicy" "FriendRequestPolicy" NOT NULL DEFAULT 'EVERYONE',
    "searchable" BOOLEAN NOT NULL DEFAULT true,
    "presenceVisibility" "PresenceVisibility" NOT NULL DEFAULT 'FRIENDS',
    "gameInvitePolicy" "GameInvitePolicy" NOT NULL DEFAULT 'FRIENDS',
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 1500,
    "ratingDeviation" DOUBLE PRECISION NOT NULL DEFAULT 350,
    "ratingVolatility" DOUBLE PRECISION NOT NULL DEFAULT 0.06,
    "ratedGamesPlayed" INTEGER NOT NULL DEFAULT 0,
    "githubLogin" TEXT,
    "githubPublicRepos" INTEGER,
    "githubFollowers" INTEGER,
    "githubStatsConsent" BOOLEAN NOT NULL DEFAULT false,
    "readmeBadgeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "leagueOptOut" BOOLEAN NOT NULL DEFAULT false,
    "notifyGameInvites" BOOLEAN NOT NULL DEFAULT true,
    "notifyFriendRequests" BOOLEAN NOT NULL DEFAULT true,
    "notifyStreakRisk" BOOLEAN NOT NULL DEFAULT true,
    "notifyLeagueResults" BOOLEAN NOT NULL DEFAULT true,
    "lastRetentionPushDate" TEXT,
    "timeZone" TEXT,
    "pinnedAchievementCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuthIdentity_userId_idx" ON "AuthIdentity"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AuthIdentity_userId_provider_key" ON "AuthIdentity"("userId", "provider");

-- CreateIndex
CREATE INDEX "Item_track_unit_idx" ON "Item"("track", "unit");

-- CreateIndex
CREATE INDEX "Item_duelEligible_track_status_idx" ON "Item"("duelEligible", "track", "status");

-- CreateIndex
CREATE INDEX "Item_concept_idx" ON "Item"("concept");

-- CreateIndex
CREATE INDEX "ItemFeedback_itemId_reportedAt_idx" ON "ItemFeedback"("itemId", "reportedAt");

-- CreateIndex
CREATE INDEX "ItemFeedback_userId_idx" ON "ItemFeedback"("userId");

-- CreateIndex
CREATE INDEX "PushToken_userId_idx" ON "PushToken"("userId");

-- CreateIndex
CREATE INDEX "LeagueGroup_weekStart_idx" ON "LeagueGroup"("weekStart");

-- CreateIndex
CREATE INDEX "LeagueMembership_groupId_weeklyXp_idx" ON "LeagueMembership"("groupId", "weeklyXp");

-- CreateIndex
CREATE UNIQUE INDEX "ItemAttempt_clientAttemptId_key" ON "ItemAttempt"("clientAttemptId");

-- CreateIndex
CREATE INDEX "ItemAttempt_userId_itemId_idx" ON "ItemAttempt"("userId", "itemId");

-- CreateIndex
CREATE INDEX "ItemAttempt_itemId_createdAt_idx" ON "ItemAttempt"("itemId", "createdAt");

-- CreateIndex
CREATE INDEX "ItemAttempt_userId_createdAt_idx" ON "ItemAttempt"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ConceptMastery_userId_dueAt_idx" ON "ConceptMastery"("userId", "dueAt");

-- CreateIndex
CREATE INDEX "Match_endedAt_idx" ON "Match"("endedAt");

-- CreateIndex
CREATE INDEX "MatchParticipant_userId_matchId_idx" ON "MatchParticipant"("userId", "matchId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchParticipant_matchId_seat_key" ON "MatchParticipant"("matchId", "seat");

-- CreateIndex
CREATE INDEX "GameInvite_toUserId_status_idx" ON "GameInvite"("toUserId", "status");

-- CreateIndex
CREATE INDEX "GameInvite_fromUserId_idx" ON "GameInvite"("fromUserId");

-- CreateIndex
CREATE INDEX "AntiCheatFlag_userId_createdAt_idx" ON "AntiCheatFlag"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");

-- CreateIndex
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- CreateIndex
CREATE INDEX "RefreshToken_family_idx" ON "RefreshToken"("family");

-- CreateIndex
CREATE INDEX "Friendship_addresseeId_status_idx" ON "Friendship"("addresseeId", "status");

-- CreateIndex
CREATE INDEX "Friendship_requesterId_status_idx" ON "Friendship"("requesterId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Friendship_requesterId_addresseeId_key" ON "Friendship"("requesterId", "addresseeId");

-- CreateIndex
CREATE INDEX "Block_blockedId_idx" ON "Block"("blockedId");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_usernameLower_key" ON "User"("usernameLower");

-- CreateIndex
CREATE UNIQUE INDEX "User_friendCode_key" ON "User"("friendCode");

-- CreateIndex
-- text_pattern_ops serves the prefix search `"usernameLower" LIKE 'abc%'` under a non-C collation.
CREATE INDEX "User_usernameLower_prefix_idx" ON "User"("usernameLower" text_pattern_ops);

-- AddForeignKey
ALTER TABLE "AuthIdentity" ADD CONSTRAINT "AuthIdentity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_unit_fkey" FOREIGN KEY ("unit") REFERENCES "ContentUnit"("unit") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemFeedback" ADD CONSTRAINT "ItemFeedback_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemFeedback" ADD CONSTRAINT "ItemFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemAnalysis" ADD CONSTRAINT "ItemAnalysis_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushToken" ADD CONSTRAINT "PushToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueMembership" ADD CONSTRAINT "LeagueMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeagueMembership" ADD CONSTRAINT "LeagueMembership_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "LeagueGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemAttempt" ADD CONSTRAINT "ItemAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemAttempt" ADD CONSTRAINT "ItemAttempt_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonCompletion" ADD CONSTRAINT "LessonCompletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonResume" ADD CONSTRAINT "LessonResume_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConceptMastery" ADD CONSTRAINT "ConceptMastery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PracticeDay" ADD CONSTRAINT "PracticeDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyChallengeResult" ADD CONSTRAINT "DailyChallengeResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchParticipant" ADD CONSTRAINT "MatchParticipant_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchParticipant" ADD CONSTRAINT "MatchParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchParticipant" ADD CONSTRAINT "MatchParticipant_ghostSourceParticipantId_fkey" FOREIGN KEY ("ghostSourceParticipantId") REFERENCES "MatchParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameInvite" ADD CONSTRAINT "GameInvite_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameInvite" ADD CONSTRAINT "GameInvite_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AntiCheatFlag" ADD CONSTRAINT "AntiCheatFlag_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AntiCheatFlag" ADD CONSTRAINT "AntiCheatFlag_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordReset" ADD CONSTRAINT "PasswordReset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_addresseeId_fkey" FOREIGN KEY ("addresseeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Block" ADD CONSTRAINT "Block_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Block" ADD CONSTRAINT "Block_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- "User"."usernameLower" is always lower("username"), whichever code path writes the row.
CREATE FUNCTION set_user_username_lower() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW."usernameLower" := lower(NEW."username");
  RETURN NEW;
END $$;

CREATE TRIGGER "User_usernameLower_sync"
BEFORE INSERT OR UPDATE OF "username", "usernameLower" ON "User"
FOR EACH ROW EXECUTE FUNCTION set_user_username_lower();
