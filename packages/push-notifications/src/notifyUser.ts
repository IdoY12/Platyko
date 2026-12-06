import { createRequire } from "node:module";
import type { PushTarget } from "@project/api-contract";
import { blockedWithAnyone, prisma } from "@project/db";
import { createTranslator, DEFAULT_LANGUAGE, isLanguage, type Dictionary, type MessageKey, type MessageParameters } from "@project/locales";
import { logError, logInfo } from "@project/server-kit/logger";
import { fetchPushReceipts, sendPushMessages, type ExpoConnection } from "./expoPushApi.js";
import { localClock } from "./localClock.js";

/**
 * Server push to one learner (SPEC 6.2): every kind can be turned off on its own, nothing is sent
 * in the learner's quiet hours, nothing about a user either of them blocked, and at most one
 * retention push (streak, Friend Streak, league) a day by the learner's calendar. The text is in
 * the learner's stored language. Devices Expo no longer knows are forgotten, from the send ticket
 * at once and from the delivery receipt read a quarter of an hour later.
 */

export type PushEvent =
  | { kind: "gameInvite"; fromUserId: string; fromUsername: string; room: boolean }
  | { kind: "friendRequest"; fromUserId: string; fromUsername: string }
  | { kind: "friendAccepted"; fromUserId: string; fromUsername: string }
  | { kind: "streakRisk"; days: number }
  | { kind: "friendStreakRisk"; friendUsername: string; days: number }
  | { kind: "leagueResults"; rank: number };

export type PushOutcome = "disabled" | "no-device" | "turned-off" | "quiet-hours" | "blocked" | "budget-spent" | "sent";

type Setting = "notifyGameInvites" | "notifyFriendRequests" | "notifyStreakRisk" | "notifyLeagueResults";
type Text = { title: MessageKey; body: MessageKey; parameters: MessageParameters };
type Definition<Event> = { setting: Setting; retention: boolean; text: (event: Event) => Text; target: (event: Event) => PushTarget };

const EVENTS: { [Kind in PushEvent["kind"]]: Definition<Extract<PushEvent, { kind: Kind }>> } = {
  gameInvite: {
    setting: "notifyGameInvites",
    retention: false,
    text: (event) => ({ title: "push.gameInvite.title", body: event.room ? "push.gameInvite.room" : "push.gameInvite.duel", parameters: { name: event.fromUsername } }),
    target: () => ({ screen: "play" }),
  },
  friendRequest: {
    setting: "notifyFriendRequests",
    retention: false,
    text: (event) => ({ title: "push.friendRequest.title", body: "push.friendRequest.body", parameters: { name: event.fromUsername } }),
    target: () => ({ screen: "friends" }),
  },
  friendAccepted: {
    setting: "notifyFriendRequests",
    retention: false,
    text: (event) => ({ title: "push.friendAccepted.title", body: "push.friendAccepted.body", parameters: { name: event.fromUsername } }),
    target: (event) => ({ screen: "profile", username: event.fromUsername }),
  },
  streakRisk: {
    setting: "notifyStreakRisk",
    retention: true,
    text: (event) => ({ title: "push.streakRisk.title", body: "push.streakRisk.body", parameters: { count: event.days } }),
    target: () => ({ screen: "home" }),
  },
  friendStreakRisk: {
    setting: "notifyStreakRisk",
    retention: true,
    text: (event) => ({ title: "push.friendStreakRisk.title", body: "push.friendStreakRisk.body", parameters: { count: event.days, name: event.friendUsername } }),
    target: () => ({ screen: "friends" }),
  },
  leagueResults: {
    setting: "notifyLeagueResults",
    retention: true,
    text: (event) => ({ title: "push.leagueResults.title", body: "push.leagueResults.body", parameters: { rank: event.rank } }),
    target: () => ({ screen: "league" }),
  },
};

/** Expo advises reading receipts after about 15 minutes. */
const RECEIPT_DELAY_MS = 15 * 60_000;

export type PushConfiguration = ExpoConnection & { enabled: boolean; receiptDelayMs?: number };
let configuration: PushConfiguration = { enabled: false, accessToken: "" };

/** Called once at boot by each server; until then, and whenever `enabled` is false, every push is a no-op. */
export function configurePushNotifications(next: PushConfiguration): void {
  configuration = next;
}

const require = createRequire(import.meta.url);
const english = require("@project/locales/en.json") as Dictionary;
const hebrew = require("@project/locales/he.json") as Dictionary;
const DICTIONARIES = { en: english, he: hebrew } as const;
const translatorFor = (stored: string) => {
  const language = isLanguage(stored) ? stored : DEFAULT_LANGUAGE;
  return createTranslator(language, DICTIONARIES[language], english);
};

async function forgetDevices(tokens: string[], reason: string): Promise<void> {
  if (tokens.length === 0) return;
  await prisma.pushToken.deleteMany({ where: { token: { in: tokens } } });
  logInfo("[PUSH]", "devices-forgotten", { count: tokens.length, reason });
}

/** Reads the delivery receipts later and forgets each device Expo says is gone. */
function checkReceiptsLater(tokenOfTicket: Map<string, string>): void {
  if (tokenOfTicket.size === 0) return;
  const connection = configuration;
  setTimeout(() => {
    void fetchPushReceipts([...tokenOfTicket.keys()], connection)
      .then((failed) => {
        const gone = Object.entries(failed).filter(([, error]) => error === "DeviceNotRegistered").map(([ticketId]) => tokenOfTicket.get(ticketId)!);
        const other = Object.values(failed).filter((error) => error !== "DeviceNotRegistered");
        if (other.length > 0) logInfo("[PUSH]", "receipt-errors", { errors: [...new Set(other)].join(",") });
        return forgetDevices(gone, "receipt");
      })
      .catch((error: unknown) => logError("[PUSH]", error, { phase: "receipts" }));
  }, connection.receiptDelayMs ?? RECEIPT_DELAY_MS).unref();
}

export async function notifyUser(userId: string, event: PushEvent, now = new Date()): Promise<PushOutcome> {
  if (!configuration.enabled) return "disabled";
  const definition = EVENTS[event.kind] as Definition<PushEvent>;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { language: true, timeZone: true, lastRetentionPushDate: true, notifyGameInvites: true, notifyFriendRequests: true, notifyStreakRisk: true, notifyLeagueResults: true, pushTokens: { select: { token: true } } },
  });
  if (!user || user.pushTokens.length === 0) return "no-device";
  if (!user[definition.setting]) return "turned-off";
  const clock = localClock(user.timeZone, now);
  if (clock.quietHours) return "quiet-hours";
  if ("fromUserId" in event && (await blockedWithAnyone(prisma, userId, [event.fromUserId]))) return "blocked";
  if (definition.retention) {
    // Claimed before sending: two servers, or a slow send, can never spend the day's budget twice.
    const claimed = await prisma.user.updateMany({ where: { id: userId, OR: [{ lastRetentionPushDate: null }, { lastRetentionPushDate: { not: clock.date } }] }, data: { lastRetentionPushDate: clock.date } });
    if (claimed.count === 0) return "budget-spent";
  }

  const translate = translatorFor(user.language);
  const text = definition.text(event);
  const message = { title: translate(text.title, text.parameters), body: translate(text.body, text.parameters), data: definition.target(event) };
  const tickets = await sendPushMessages(user.pushTokens.map(({ token }) => ({ ...message, to: token })), configuration);
  await forgetDevices(tickets.filter((ticket) => ticket.error === "DeviceNotRegistered").map((ticket) => ticket.to), "ticket");
  const failed = tickets.filter((ticket) => ticket.error && ticket.error !== "DeviceNotRegistered");
  if (failed.length > 0) logInfo("[PUSH]", "send-errors", { kind: event.kind, errors: [...new Set(failed.map((ticket) => ticket.error))].join(",") });
  checkReceiptsLater(new Map(tickets.flatMap((ticket) => (ticket.ticketId ? [[ticket.ticketId, ticket.to] as const] : []))));
  return "sent";
}

/** For servers answering a request or a socket event: the push goes out on its own, and a failure is only logged. */
export function notifyUserInBackground(userId: string, event: PushEvent): void {
  notifyUser(userId, event).catch((error: unknown) => logError("[PUSH]", error, { kind: event.kind }));
}
