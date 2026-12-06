import { describe, expect, it, vi } from "vitest";
import { fetchPushReceipts, sendPushMessages, type PushMessage } from "./expoPushApi.js";

const message = (index: number): PushMessage => ({ to: `ExponentPushToken[device-${index}]`, title: "t", body: "b", data: { screen: "play" } });

/** A fake Expo push service: answers each request with `reply(body)` and records what was sent. */
function fakeExpo(reply: (body: unknown) => { status?: number; json: unknown }) {
  const requests: { url: string; headers: Record<string, string>; body: unknown }[] = [];
  const fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const body: unknown = JSON.parse(String(init?.body));
    requests.push({ url: String(url), headers: init?.headers as Record<string, string>, body });
    const answer = reply(body);
    return new Response(JSON.stringify(answer.json), { status: answer.status ?? 200, headers: { "content-type": "application/json" } });
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, requests };
}

describe("sending through the Expo push service", () => {
  it("sends at most 100 messages a request and returns one ticket per message, in order", async () => {
    const expo = fakeExpo((body) => ({ json: { data: (body as PushMessage[]).map((sent) => ({ status: "ok", id: `ticket-${sent.to}` })) } }));
    const messages = Array.from({ length: 250 }, (_unused, index) => message(index));
    const tickets = await sendPushMessages(messages, { accessToken: "", fetch: expo.fetch });
    expect(expo.requests.map((request) => (request.body as unknown[]).length)).toEqual([100, 100, 50]);
    expect(expo.requests[0].url).toBe("https://exp.host/--/api/v2/push/send");
    expect(tickets).toHaveLength(250);
    expect(tickets[249]).toEqual({ to: messages[249].to, ticketId: `ticket-${messages[249].to}`, error: null });
  });

  it("sends the access token only when one is configured", async () => {
    const expo = fakeExpo(() => ({ json: { data: [{ status: "ok", id: "1" }] } }));
    await sendPushMessages([message(1)], { accessToken: "secret", fetch: expo.fetch });
    await sendPushMessages([message(1)], { accessToken: "", fetch: expo.fetch });
    expect(expo.requests[0].headers.Authorization).toBe("Bearer secret");
    expect(expo.requests[1].headers.Authorization).toBeUndefined();
  });

  it("reports a device that is no longer registered", async () => {
    const expo = fakeExpo(() => ({ json: { data: [{ status: "error", message: "gone", details: { error: "DeviceNotRegistered" } }, { status: "ok", id: "t2" }] } }));
    const tickets = await sendPushMessages([message(1), message(2)], { accessToken: "", fetch: expo.fetch });
    expect(tickets).toEqual([
      { to: message(1).to, ticketId: null, error: "DeviceNotRegistered" },
      { to: message(2).to, ticketId: "t2", error: null },
    ]);
  });

  it("marks a whole batch failed when the service refuses it or cannot be reached, and goes on with the next", async () => {
    let call = 0;
    const expo = fakeExpo((body) => {
      call += 1;
      if (call === 1) return { status: 500, json: { errors: [{ code: "INTERNAL", message: "down" }] } };
      return { json: { data: (body as unknown[]).map(() => ({ status: "ok", id: "x" })) } };
    });
    const tickets = await sendPushMessages(Array.from({ length: 101 }, (_unused, index) => message(index)), { accessToken: "", fetch: expo.fetch });
    expect(tickets.slice(0, 100).every((ticket) => ticket.error === "RequestFailed" && ticket.ticketId === null)).toBe(true);
    expect(tickets[100].error).toBeNull();
    const unreachable = vi.fn(async () => Promise.reject(new Error("offline"))) as unknown as typeof globalThis.fetch;
    expect(await sendPushMessages([message(1)], { accessToken: "", fetch: unreachable })).toEqual([{ to: message(1).to, ticketId: null, error: "RequestFailed" }]);
  });
});

describe("reading Expo push receipts", () => {
  it("asks for at most 1,000 receipts a request and returns the failed ones", async () => {
    const expo = fakeExpo((body) => {
      const ids = (body as { ids: string[] }).ids;
      return { json: { data: Object.fromEntries(ids.map((id) => [id, id === "t-5" ? { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } } : { status: "ok" }])) } };
    });
    const ids = Array.from({ length: 1500 }, (_unused, index) => `t-${index}`);
    expect(await fetchPushReceipts(ids, { accessToken: "", fetch: expo.fetch })).toEqual({ "t-5": "DeviceNotRegistered" });
    expect(expo.requests.map((request) => (request.body as { ids: string[] }).ids.length)).toEqual([1000, 500]);
    expect(expo.requests[0].url).toBe("https://exp.host/--/api/v2/push/getReceipts");
  });

  it("skips a batch whose receipts cannot be read", async () => {
    const expo = fakeExpo(() => ({ status: 503, json: { errors: [] } }));
    expect(await fetchPushReceipts(["t-1"], { accessToken: "", fetch: expo.fetch })).toEqual({});
  });
});
