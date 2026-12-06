import type { PushTarget } from "@project/api-contract";

/**
 * The Expo push service (SPEC 11.8): messages go out in requests of at most 100, and the delivery
 * receipts are read later in requests of at most 1,000, as Expo documents. A refused or unreachable
 * request never throws: its messages come back as failed and the caller carries on.
 */

const SEND_URL = "https://exp.host/--/api/v2/push/send";
const RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";
const MESSAGES_PER_REQUEST = 100;
const RECEIPTS_PER_REQUEST = 1000;

export type PushMessage = { to: string; title: string; body: string; data: PushTarget };
/** Expo's error code (`DeviceNotRegistered`, `MessageRateExceeded`, …) or `RequestFailed` when the request itself failed. */
export type PushTicket = { to: string; ticketId: string | null; error: string | null };
export type ExpoConnection = { accessToken: string; fetch?: typeof globalThis.fetch };

type ExpoResult = { status: "ok"; id?: string } | { status: "error"; message?: string; details?: { error?: string } };

const chunksOf = <Value>(list: readonly Value[], size: number): Value[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_unused, index) => list.slice(index * size, (index + 1) * size));

async function postToExpo(url: string, body: unknown, connection: ExpoConnection): Promise<unknown> {
  const headers: Record<string, string> = { Accept: "application/json", "Content-Type": "application/json" };
  if (connection.accessToken) headers.Authorization = `Bearer ${connection.accessToken}`;
  try {
    const response = await (connection.fetch ?? globalThis.fetch)(url, { method: "POST", headers, body: JSON.stringify(body) });
    if (!response.ok) return null;
    return ((await response.json()) as { data?: unknown }).data ?? null;
  } catch {
    return null;
  }
}

const errorOf = (result: ExpoResult | undefined): string | null => (!result ? "RequestFailed" : result.status === "ok" ? null : (result.details?.error ?? "Unknown"));

/** Sends every message and returns one ticket per message, in the same order. */
export async function sendPushMessages(messages: readonly PushMessage[], connection: ExpoConnection): Promise<PushTicket[]> {
  const tickets: PushTicket[] = [];
  for (const batch of chunksOf(messages, MESSAGES_PER_REQUEST)) {
    const data = await postToExpo(SEND_URL, batch.map((message) => ({ ...message, sound: "default" })), connection);
    const results = Array.isArray(data) ? (data as ExpoResult[]) : [];
    batch.forEach((message, index) => {
      const result = results[index];
      tickets.push({ to: message.to, ticketId: result?.status === "ok" ? (result.id ?? null) : null, error: errorOf(result) });
    });
  }
  return tickets;
}

/** The receipts that report an error, as ticket id → Expo's error code; unreadable batches are skipped. */
export async function fetchPushReceipts(ticketIds: readonly string[], connection: ExpoConnection): Promise<Record<string, string>> {
  const failed: Record<string, string> = {};
  for (const batch of chunksOf(ticketIds, RECEIPTS_PER_REQUEST)) {
    const data = await postToExpo(RECEIPTS_URL, { ids: batch }, connection);
    if (!data || typeof data !== "object") continue;
    for (const [ticketId, result] of Object.entries(data as Record<string, ExpoResult>)) {
      const error = errorOf(result);
      if (error) failed[ticketId] = error;
    }
  }
  return failed;
}
