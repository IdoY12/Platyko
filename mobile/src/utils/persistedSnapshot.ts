import AsyncStorage from "@react-native-async-storage/async-storage";
import { logError } from "@/utils/logger";

/** The one-row snapshot older versions wrote; read once, split, then removed. */
const LEGACY_KEY = "platyko-redux-store";
const UNREADABLE_BACKUP_KEY = "platyko-redux-store-unreadable-backup";
const CORE_KEY = "platyko-store:core";
const LESSONS_KEY = "platyko-store:lessons";
const GUEST_HISTORY_KEY = "platyko-store:guest-history";
const PERSIST_KEYS = [CORE_KEY, LESSONS_KEY, GUEST_HISTORY_KEY];
/** Android's AsyncStorage rows fail to read near 2 MB; a part this large is logged long before that. */
const SIZE_WARNING_CHARACTERS = 1_500_000;
const READ_ATTEMPTS = 2;

export type PersistedSnapshot = {
  session?: Record<string, unknown>;
  profile?: Record<string, unknown>;
  learning?: Record<string, unknown>;
  pendingLink?: unknown;
};

/** The state parts that go to disk; learning is split so the two large parts live in their own rows. */
type SnapshotInput = Required<PersistedSnapshot>;

/**
 * Row key to its JSON text. The two large parts are re-stringified only when their object changed,
 * so an answer does not re-serialize a guest's whole history.
 */
export function createSnapshotSplitter(): (snapshot: SnapshotInput) => Record<string, string> {
  let lessonsSource: unknown;
  let lessonsText = "";
  let guestHistorySource: unknown;
  let guestHistoryText = "";
  return (snapshot) => {
    const { lessons, guestHistory, ...learningRest } = snapshot.learning;
    if (lessons !== lessonsSource || !lessonsText) { lessonsSource = lessons; lessonsText = JSON.stringify(lessons); }
    if (guestHistory !== guestHistorySource || !guestHistoryText) { guestHistorySource = guestHistory; guestHistoryText = JSON.stringify(guestHistory); }
    return {
      [CORE_KEY]: JSON.stringify({ session: snapshot.session, profile: snapshot.profile, learning: learningRest, pendingLink: snapshot.pendingLink }),
      [LESSONS_KEY]: lessonsText,
      [GUEST_HISTORY_KEY]: guestHistoryText,
    };
  };
}

export function mergeSnapshotParts(parts: Record<string, string | null>): PersistedSnapshot | null {
  const core = parts[CORE_KEY];
  if (!core) return null;
  const snapshot = JSON.parse(core) as PersistedSnapshot;
  const lessons = parts[LESSONS_KEY];
  const guestHistory = parts[GUEST_HISTORY_KEY];
  if (snapshot.learning) {
    if (lessons) snapshot.learning.lessons = JSON.parse(lessons);
    if (guestHistory) snapshot.learning.guestHistory = JSON.parse(guestHistory);
  }
  return snapshot;
}

export async function writeSnapshotParts(parts: Record<string, string>): Promise<void> {
  for (const [key, text] of Object.entries(parts))
    if (text.length > SIZE_WARNING_CHARACTERS) logError("[APP]", new Error("Persisted part is near the row size limit"), { key, characters: text.length });
  await AsyncStorage.multiSet(Object.entries(parts));
}

export const removeAllSnapshotRows = () => AsyncStorage.multiRemove([LEGACY_KEY, ...PERSIST_KEYS]);

async function readRows(): Promise<Record<string, string | null>> {
  const rows = await AsyncStorage.multiGet([LEGACY_KEY, ...PERSIST_KEYS]);
  return Object.fromEntries(rows);
}

/** Reads the split rows, or migrates the legacy single row; throws when the data exists but cannot be read. */
async function readOnce(): Promise<PersistedSnapshot | null> {
  const rows = await readRows();
  const snapshot = mergeSnapshotParts(rows);
  if (snapshot || !rows[LEGACY_KEY]) return snapshot;
  const legacy = JSON.parse(rows[LEGACY_KEY]) as SnapshotInput;
  if (legacy.session && legacy.profile && legacy.learning) {
    await writeSnapshotParts(createSnapshotSplitter()(legacy));
    await AsyncStorage.removeItem(LEGACY_KEY);
  }
  return legacy;
}

export type SnapshotReadResult =
  | { kind: "loaded"; snapshot: PersistedSnapshot }
  | { kind: "missing" }
  | { kind: "unreadable"; backedUp: boolean };

/**
 * Reads the persisted state, retrying once. When it still cannot be read, the raw text is copied to
 * a backup row; writing over data that was never read is only allowed once that copy exists.
 */
export async function readPersistedSnapshot(): Promise<SnapshotReadResult> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= READ_ATTEMPTS; attempt++) {
    try {
      const snapshot = await readOnce();
      return snapshot ? { kind: "loaded", snapshot } : { kind: "missing" };
    } catch (error) {
      lastError = error;
    }
  }
  logError("[APP]", lastError, { phase: "read-persisted-state" });
  return { kind: "unreadable", backedUp: await backUpUnreadableRows() };
}

async function backUpUnreadableRows(): Promise<boolean> {
  try {
    const rows = await readRows();
    await AsyncStorage.setItem(UNREADABLE_BACKUP_KEY, JSON.stringify(rows));
    return true;
  } catch (error) {
    logError("[APP]", error, { phase: "back-up-unreadable-state" });
    return false;
  }
}
