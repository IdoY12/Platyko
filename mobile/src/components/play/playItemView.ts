import type { Item, PlayItem, Track } from "@project/content-model";
import { t } from "@/i18n/translate";

/**
 * A multiplayer item shaped for the lesson's answer inputs. The server sends no right answer, so
 * the fields only a lesson uses (feedback, hints, explanation) are left empty and an option is
 * marked right only once the round has ended and revealed it. An `ORDER_OUTPUT` item's lines
 * become its "expected output" only so the input can lay them out. A Reverse round carries no
 * prompt of its own: its one question is asked in the app's language.
 */
export function itemOfPlay(playItem: PlayItem, track: Track, rightOptionIndex: number | null): Item {
  return {
    // The server sends no item id during a game (SPEC 7.8); the round's token keys the item instead.
    id: playItem.roundToken,
    format: playItem.format,
    variant: playItem.variant,
    difficulty: playItem.difficulty,
    prompt: playItem.variant === "REVERSE" ? t("play.reversePrompt") : playItem.prompt,
    code: playItem.code,
    dom: playItem.dom,
    options: playItem.options?.map((option, index) => ({ text: option.text, correct: index === rightOptionIndex, feedback: "" })),
    solution: { expectedOutput: playItem.outputLines?.join("\n") },
    concept: "",
    prerequisites: [],
    explanation: "",
    hints: ["", "", ""],
    reference: { title: "", url: "", source: "MDN" },
    duelEligible: true,
    timeLimitSec: playItem.timeLimitSec,
    author: "",
    version: 0,
    track,
    unit: "",
  };
}
