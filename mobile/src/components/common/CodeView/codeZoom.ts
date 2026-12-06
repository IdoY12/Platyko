import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * The learner's code size (SPEC 9.5): a pinch scales the fitted font size of every snippet, from
 * the fitted size up to twice it (a longer line then scrolls sideways). One value for the whole
 * app, kept on the device.
 */
export const MAX_CODE_ZOOM = 2;
const ZOOM_KEY = "codeZoom";

let zoom = 1;
const listeners = new Set<() => void>();

export const clampCodeZoom = (value: number): number => Math.min(MAX_CODE_ZOOM, Math.max(1, value));

export const codeZoom = (): number => zoom;

export function subscribeToCodeZoom(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setCodeZoom(next: number): void {
  zoom = clampCodeZoom(Math.round(next * 100) / 100);
  for (const listener of listeners) listener();
  void AsyncStorage.setItem(ZOOM_KEY, String(zoom)).catch(() => undefined);
}

/** Reads the saved size once at launch; a missing or broken value keeps the fitted size. */
export async function loadCodeZoom(): Promise<void> {
  const saved = Number(await AsyncStorage.getItem(ZOOM_KEY).catch(() => null));
  if (Number.isFinite(saved) && saved > 0) {
    zoom = clampCodeZoom(saved);
    for (const listener of listeners) listener();
  }
}
