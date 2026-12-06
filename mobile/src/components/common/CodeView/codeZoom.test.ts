import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async (key: string) => storage.get(key) ?? null, setItem: async (key: string, value: string) => void storage.set(key, value) },
}));

beforeEach(() => {
  vi.resetModules();
  storage.clear();
});

describe("pinching code to change its size (SPEC 9.5)", () => {
  it("keeps the zoom between the fitted size and twice it", async () => {
    const { clampCodeZoom, MAX_CODE_ZOOM } = await import("./codeZoom");
    expect([clampCodeZoom(0.4), clampCodeZoom(1.5), clampCodeZoom(9)]).toEqual([1, 1.5, MAX_CODE_ZOOM]);
  });

  it("applies one zoom to every snippet, tells the open ones, and remembers it on the device", async () => {
    let module = await import("./codeZoom");
    const heard: number[] = [];
    const stop = module.subscribeToCodeZoom(() => heard.push(module.codeZoom()));
    module.setCodeZoom(1.6);
    stop();
    module.setCodeZoom(1.2);
    expect(heard).toEqual([1.6]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    vi.resetModules();
    module = await import("./codeZoom");
    expect(module.codeZoom()).toBe(1);
    await module.loadCodeZoom();
    expect(module.codeZoom()).toBe(1.2);
  });
});
