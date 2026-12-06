import type { Namespace } from "socket.io";
import type { InviteClosedEvent, InviteEvent, InviteKind, PlayError } from "@project/api-contract";
import type { Track } from "@project/content-model";
import { blockedAmong, blockedWithAnyone, prisma } from "@project/db";
import { GAME_MODES } from "@project/match-engine";
import { notifyUserInBackground } from "@project/push-notifications";
import { runGuarded } from "../../utils/runGuarded.js";
import { revalidateSessions } from "../sessionRevalidation.js";
import { pickPlayItems, poolHasEnough } from "./playItems.js";
import { activeMatchOf, seatsFor, startMatch } from "./playRegistry.js";
import { isOnline } from "./presence.js";
import { joinRoom, roomOf } from "./privateRooms.js";
import { leaveRankedQueue } from "./rankedQueue.js";

/** A duel invitation expires after 60 seconds (SPEC 6.6). */
const DUEL_INVITE_MS = 60_000;
/** A room invitation lasts while the lobby can stay open without activity. */
const ROOM_INVITE_MS = 10 * 60_000;
const DUEL_ROUNDS = GAME_MODES.friends.rounds[0];

const KIND: Record<"DUEL" | "ROOM", InviteKind> = { DUEL: "duel", ROOM: "room" };

const busy = (userId: string) => activeMatchOf(userId) !== undefined || roomOf(userId) !== undefined;

/**
 * Only an accepted friend who allows game invitations and has not blocked either way (SPEC 6.4).
 * One answer for every refusal, so the sender never learns which setting stopped them. Checked
 * again when the invitation is answered: a block or a changed setting since then also stops it.
 */
async function canInvite(fromId: string, toId: string): Promise<boolean> {
  const [friendship, recipient, blocked] = await Promise.all([
    prisma.friendship.findFirst({ where: { status: "ACCEPTED", OR: [{ requesterId: fromId, addresseeId: toId }, { requesterId: toId, addresseeId: fromId }] }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: toId }, select: { gameInvitePolicy: true } }),
    blockedWithAnyone(prisma, fromId, [toId]),
  ]);
  return Boolean(friendship) && recipient?.gameInvitePolicy === "FRIENDS" && !blocked;
}

function closeFor(play: Namespace, inviteId: string, userIds: string[]): void {
  const event: InviteClosedEvent = { inviteId };
  for (const userId of userIds) play.to(`user:${userId}`).emit("invite:closed", event);
}

async function send(play: Namespace, fromId: string, toId: string, kind: "DUEL" | "ROOM", track: Track, roomCode: string | null): Promise<{ inviteId: string; expiresAt: number }> {
  const lifetimeMs = kind === "DUEL" ? DUEL_INVITE_MS : ROOM_INVITE_MS;
  const invite = await prisma.gameInvite.create({ data: { fromUserId: fromId, toUserId: toId, kind, track, roomCode, expiresAt: new Date(Date.now() + lifetimeMs) } });
  const [from] = await seatsFor([fromId]);
  const event: InviteEvent = { inviteId: invite.id, kind: KIND[kind], from, track, roomCode, expiresAt: invite.expiresAt.getTime() };
  play.to(`user:${toId}`).emit("invite:received", event);
  // An invitee away from the app learns of it by push (SPEC 6.6); the invitation waits in their inbox.
  if (!isOnline(play, toId)) notifyUserInBackground(toId, { kind: "gameInvite", fromUserId: fromId, fromUsername: from.username, room: kind === "ROOM" });
  setTimeout(
    () =>
      void runGuarded("invite-expiry", async () => {
        const { count } = await prisma.gameInvite.updateMany({ where: { id: invite.id, status: "PENDING" }, data: { status: "EXPIRED" } });
        if (count > 0) closeFor(play, invite.id, [fromId, toId]);
      }),
    lifetimeMs,
  ).unref();
  return { inviteId: invite.id, expiresAt: event.expiresAt };
}

/** Withdraws the sender's open duel invitation, if any; also when the sender enters another game. */
export async function cancelDuelInvites(play: Namespace, fromId: string): Promise<void> {
  const open = await prisma.gameInvite.findMany({ where: { fromUserId: fromId, kind: "DUEL", status: "PENDING" }, select: { id: true, toUserId: true } });
  if (open.length === 0) return;
  await prisma.gameInvite.updateMany({ where: { id: { in: open.map((invite) => invite.id) } }, data: { status: "CANCELLED" } });
  for (const invite of open) closeFor(play, invite.id, [fromId, invite.toUserId]);
}

/** A friends duel: 2 players, 5 rounds, the inviter's track, unrated (SPEC 7.1). One open duel invitation per sender. */
export async function inviteToDuel(play: Namespace, fromId: string, toId: string, track: Track): Promise<{ inviteId: string; expiresAt: number } | { error: PlayError }> {
  if (busy(fromId)) return { error: "in-another-game" };
  if (fromId === toId || !(await canInvite(fromId, toId))) return { error: "cannot-invite" };
  if (busy(toId)) return { error: "friend-busy" };
  if (!(await poolHasEnough(track, "classic", DUEL_ROUNDS))) return { error: "pool-too-small" };
  await cancelDuelInvites(play, fromId);
  return send(play, fromId, toId, "DUEL", track, null);
}

export async function inviteToRoom(play: Namespace, fromId: string, toId: string): Promise<PlayError | null> {
  const room = roomOf(fromId);
  if (!room) return "room-not-found";
  if (fromId === toId || !(await canInvite(fromId, toId))) return "cannot-invite";
  await send(play, fromId, toId, "ROOM", room.track, room.code);
  return null;
}

/** The invitations inbox (SPEC 6.6): what is still open for this user, newest first; none across a block. */
export async function openInvitesFor(userId: string): Promise<InviteEvent[]> {
  const rows = await prisma.gameInvite.findMany({ where: { toUserId: userId, status: "PENDING", expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  const senderIds = [...new Set(rows.map((row) => row.fromUserId))];
  const [seats, blocked] = await Promise.all([seatsFor(senderIds), blockedAmong(prisma, userId, senderIds)]);
  return rows.flatMap((row) => {
    const from = seats.find((seat) => seat.userId === row.fromUserId);
    return from && row.track && !blocked.has(row.fromUserId) ? [{ inviteId: row.id, kind: KIND[row.kind], from, track: row.track, roomCode: row.roomCode, expiresAt: row.expiresAt.getTime() }] : [];
  });
}

/**
 * Accepting a duel starts it at once; accepting a room invitation joins the lobby. Both players
 * leave the ranked queue and withdraw their own duel invitations: one game at a time (SPEC 7.8).
 */
export async function answerInvite(play: Namespace, userId: string, inviteId: string, accept: boolean): Promise<PlayError | null> {
  const invite = await prisma.gameInvite.findUnique({ where: { id: inviteId } });
  if (!invite || invite.toUserId !== userId || invite.status !== "PENDING" || invite.expiresAt.getTime() <= Date.now()) return "invite-gone";
  const close = async (status: "ACCEPTED" | "DECLINED" | "CANCELLED") => {
    await prisma.gameInvite.update({ where: { id: inviteId }, data: { status } });
    closeFor(play, inviteId, [invite.fromUserId, userId]);
  };
  if (!accept) return close("DECLINED").then(() => null);
  if (!(await canInvite(invite.fromUserId, userId))) return close("CANCELLED").then(() => "invite-gone" as const);
  if (busy(userId)) return "in-another-game";
  if (invite.kind === "ROOM") {
    const refused = await joinRoom(play, userId, invite.roomCode ?? "");
    if (refused) return refused;
    await close("ACCEPTED");
    await cancelDuelInvites(play, userId);
    return null;
  }
  const userIds = [invite.fromUserId, userId];
  if (busy(invite.fromUserId) || !isOnline(play, invite.fromUserId) || !invite.track) return "friend-busy";
  const [valid, seats, items] = await Promise.all([revalidateSessions(play, userIds), seatsFor(userIds), pickPlayItems(invite.track, DUEL_ROUNDS, userIds)]);
  if (!valid.has(invite.fromUserId)) return "friend-busy";
  if (!valid.has(userId)) return "invite-gone";
  const started = startMatch(play, { mode: "friend", variant: "classic", track: invite.track, roomCode: null }, seats, items, DUEL_ROUNDS);
  if (typeof started === "string") return started;
  await close("ACCEPTED");
  for (const playerId of userIds) {
    leaveRankedQueue(playerId);
    await cancelDuelInvites(play, playerId);
  }
  return null;
}
