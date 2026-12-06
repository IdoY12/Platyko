import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import correctSound from "../../assets/sounds/correct.wav";
import finishSound from "../../assets/sounds/finish.wav";
import wrongSound from "../../assets/sounds/wrong.wav";
import { haptic } from "./haptics";

/**
 * The app's three short sounds (SPEC 9.7): a right answer, a wrong one, and the end of a lesson or
 * a game. They are loaded once at startup so a tap plays at once, mix with the learner's own audio,
 * follow the phone's silent switch, and can be turned off in Settings (on by default). Like a
 * haptic, a sound always accompanies a visible change; failures are ignored.
 */
type SoundName = "correct" | "wrong" | "finish";

const SOURCES: Record<SoundName, number> = { correct: correctSound, wrong: wrongSound, finish: finishSound };
const ENABLED_KEY = "soundEnabled";

let enabled = true;
let players: Partial<Record<SoundName, AudioPlayer>> | null = null;

export async function prepareSounds(): Promise<void> {
  if (players) return;
  players = {};
  try {
    enabled = (await AsyncStorage.getItem(ENABLED_KEY)) !== "0";
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" });
  } catch {
    // Sounds are a nicety: without an audio session the app stays silent.
  }
  for (const name of Object.keys(SOURCES) as SoundName[]) {
    try {
      players[name] = createAudioPlayer(SOURCES[name]);
    } catch {
      // As above: one sound that cannot load never stops the others.
    }
  }
}

function play(name: SoundName): void {
  const player = players?.[name];
  if (!enabled || !player) return;
  player.seekTo(0).then(() => player.play(), () => undefined);
}

export const sound = { correct: () => play("correct"), wrong: () => play("wrong"), finish: () => play("finish") };

/** A checked answer, in a lesson or a game: the haptic and the sound always go together. */
export function feedbackForAnswer(correct: boolean): void {
  if (correct) {
    haptic.success();
    sound.correct();
  } else {
    haptic.error();
    sound.wrong();
  }
}

export const isSoundEnabled = (): boolean => enabled;

export async function setSoundEnabled(next: boolean): Promise<void> {
  enabled = next;
  await AsyncStorage.setItem(ENABLED_KEY, next ? "1" : "0").catch(() => undefined);
}
