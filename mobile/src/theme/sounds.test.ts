import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => new Map<string, string>());
const players = vi.hoisted(() => [] as { source: unknown; play: ReturnType<typeof vi.fn>; seekTo: ReturnType<typeof vi.fn> }[]);
const audioMode = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async (key: string) => storage.get(key) ?? null, setItem: async (key: string, value: string) => void storage.set(key, value) },
}));
vi.mock("expo-audio", () => ({
  setAudioModeAsync: audioMode,
  createAudioPlayer: (source: unknown) => {
    const player = { source, play: vi.fn(), seekTo: vi.fn(async () => undefined) };
    players.push(player);
    return player;
  },
}));
const haptic = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("./haptics", () => ({ haptic }));
vi.mock("../../assets/sounds/correct.wav", () => ({ default: 1 }));
vi.mock("../../assets/sounds/wrong.wav", () => ({ default: 2 }));
vi.mock("../../assets/sounds/finish.wav", () => ({ default: 3 }));

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.resetModules();
  storage.clear();
  players.length = 0;
  audioMode.mockClear();
});

describe("UI sounds (SPEC 9.7)", () => {
  it("load the three sounds once, ahead of the first use, and keep the phone's silent switch", async () => {
    const { prepareSounds } = await import("./sounds");
    await prepareSounds();
    await prepareSounds();
    expect(players.map((player) => player.source)).toEqual([1, 2, 3]);
    expect(audioMode).toHaveBeenCalledWith({ playsInSilentMode: false, interruptionMode: "mixWithOthers" });
  });

  it("play from the start each time while sound is on, and stay silent once it is off", async () => {
    const { prepareSounds, setSoundEnabled, sound } = await import("./sounds");
    await prepareSounds();
    sound.correct();
    await flush();
    expect(players[0].seekTo).toHaveBeenCalledWith(0);
    expect(players[0].play).toHaveBeenCalledTimes(1);
    await setSoundEnabled(false);
    sound.wrong();
    sound.finish();
    await flush();
    expect(players[1].play).not.toHaveBeenCalled();
    expect(players[2].play).not.toHaveBeenCalled();
  });

  it("are on by default and remember the learner's choice on this device", async () => {
    let module = await import("./sounds");
    await module.prepareSounds();
    expect(module.isSoundEnabled()).toBe(true);
    await module.setSoundEnabled(false);
    vi.resetModules();
    module = await import("./sounds");
    await module.prepareSounds();
    expect(module.isSoundEnabled()).toBe(false);
  });

  it("go with the haptic of a checked answer", async () => {
    const { feedbackForAnswer, prepareSounds } = await import("./sounds");
    await prepareSounds();
    feedbackForAnswer(true);
    feedbackForAnswer(false);
    await flush();
    expect([haptic.success.mock.calls.length, haptic.error.mock.calls.length]).toEqual([1, 1]);
    expect([players[0].play.mock.calls.length, players[1].play.mock.calls.length]).toEqual([1, 1]);
  });

  it("never throw when the audio system fails", async () => {
    audioMode.mockRejectedValueOnce(new Error("no audio session"));
    const { prepareSounds, sound } = await import("./sounds");
    await expect(prepareSounds()).resolves.toBeUndefined();
    expect(() => sound.finish()).not.toThrow();
  });
});
