import { beforeEach, describe, expect, it, vi } from "vitest";
(globalThis as { __DEV__?: boolean }).__DEV__ = false;

const { rows, storage } = vi.hoisted(() => { const rows = new Map<string, string>(); const storage = {
  multiGet: vi.fn(async (keys: string[]) => keys.map((key) => [key, rows.get(key) ?? null] as [string, string | null])),
  multiSet: vi.fn(async (pairs: [string, string][]) => { for (const [key, text] of pairs) rows.set(key, text); }),
  multiRemove: vi.fn(async (keys: string[]) => { for (const key of keys) rows.delete(key); }),
  removeItem: vi.fn(async (key: string) => { rows.delete(key); }),
  setItem: vi.fn(async (key: string, text: string) => { rows.set(key, text); }),
}; return { rows, storage }; });
vi.mock("@react-native-async-storage/async-storage", () => ({ default: storage }));

import { createSnapshotSplitter, readPersistedSnapshot, writeSnapshotParts } from "@/redux/persisted-snapshot";

const MAX_ROW_CHARACTERS = 2_000_000;
const attempt = (index: number) => ({ clientAttemptId: `attempt-${index}-aaaaaaaaaaaaaaaaaaaa`, itemId: `item-${index}`, lessonId: "lesson-1", answer: "a fairly typical answer", answeredAt: "2026-12-06T10:00:00.000Z", hintsUsed: 0 });
const lesson = (index: number) => ({ lessonId: `lesson-${index}`, items: Array.from({ length: 12 }, (_, item) => ({ id: `item-${item}`, prompt: "x".repeat(400), options: ["a", "b", "c", "d"].map((text) => text.repeat(60)) })) });
const snapshot = () => ({
  session: { isAuthenticated: false },
  profile: { username: "Coder", email: "" },
  learning: { lessons: Object.fromEntries(Array.from({ length: 40 }, (_, index) => [`lesson-${index}`, lesson(index)])), guestHistory: { attempts: Array.from({ length: 3000 }, (_, index) => attempt(index)), lessons: [], dailyChallenges: [] }, pendingAttempts: [] },
  pendingLink: null,
});

describe("persisted snapshot", () => {
  beforeEach(() => { rows.clear(); vi.clearAllMocks(); });

  it("keeps a 3000-attempt guest history and 40 cached lessons under the row limit, one key each", () => {
    const parts = createSnapshotSplitter()(snapshot());
    expect(Object.keys(parts)).toHaveLength(3);
    for (const text of Object.values(parts)) expect(text.length).toBeLessThan(MAX_ROW_CHARACTERS);
  });

  it("round-trips the split rows", async () => {
    await writeSnapshotParts(createSnapshotSplitter()(snapshot()));
    const result = await readPersistedSnapshot();
    expect(result).toMatchObject({ kind: "loaded" });
    expect(result.kind === "loaded" && (result.snapshot.learning?.guestHistory as { attempts: unknown[] }).attempts).toHaveLength(3000);
  });

  it("migrates the legacy single row on first read and removes it", async () => {
    rows.set("platyko-redux-store", JSON.stringify(snapshot()));
    const result = await readPersistedSnapshot();
    expect(result.kind).toBe("loaded");
    expect(rows.has("platyko-redux-store")).toBe(false);
    expect(rows.has("platyko-store:core")).toBe(true);
  });

  it("reports missing when nothing was ever saved", async () => {
    expect(await readPersistedSnapshot()).toEqual({ kind: "missing" });
  });

  it("retries a failed read once", async () => {
    await writeSnapshotParts(createSnapshotSplitter()(snapshot()));
    storage.multiGet.mockRejectedValueOnce(new Error("io"));
    expect((await readPersistedSnapshot()).kind).toBe("loaded");
  });

  it("backs up an unparsable row before anything can write", async () => {
    rows.set("platyko-store:core", "{broken");
    expect(await readPersistedSnapshot()).toEqual({ kind: "unreadable", backedUp: true });
    expect(rows.get("platyko-redux-store-unreadable-backup")).toContain("{broken");
  });

  it("blocks writing when the rows cannot be read nor backed up", async () => {
    storage.multiGet.mockRejectedValue(new Error("io"));
    expect(await readPersistedSnapshot()).toEqual({ kind: "unreadable", backedUp: false });
    storage.multiGet.mockImplementation(async (keys: string[]) => keys.map((key) => [key, rows.get(key) ?? null] as [string, string | null]));
  });
});
