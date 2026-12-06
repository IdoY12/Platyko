import { describe, expect, it } from "vitest";
import type { PlayItem } from "@project/content-model";
import { draftToAnswer, emptyDraft, isDraftReady, shuffledOutputLines } from "@/components/lesson/answerDraft";
import { t } from "@/i18n/translate";
import { itemOfPlay } from "./playItemView";

const option: PlayItem = { roundToken: "round-1", format: "PREDICT_OUTPUT", prompt: "What prints?", code: ["console.log(1)"], difficulty: 1, options: [{ text: "1" }, { text: "2" }], timeLimitSec: 20 };
const orderOutput: PlayItem = { roundToken: "round-2", format: "PARSONS", variant: "ORDER_OUTPUT", prompt: "Order the output", code: ["a", "b"], difficulty: 2, outputLines: ["second", "first", "third"], timeLimitSec: 30 };
const reverse: PlayItem = {
  roundToken: "round-3", format: "CODE_WRITE", variant: "REVERSE", prompt: "", code: ["double(2)", "// → 4"], difficulty: 1,
  options: [{ text: "function double(n) {\n  return n + 2;\n}" }, { text: "function double(n) {\n  return n * 2;\n}" }, { text: "function double(n) {\n  return n;\n}" }], timeLimitSec: 45,
};

describe("itemOfPlay", () => {
  it("asks a Reverse round's question in the app's language and takes a choice of function", () => {
    const item = itemOfPlay(reverse, "BEGINNER", null);
    expect(item.prompt).toBe(t("play.reversePrompt"));
    expect(emptyDraft(item)).toEqual({ kind: "option", optionIndex: null });
    expect(isDraftReady(item, { kind: "option", optionIndex: 1 })).toBe(true);
    expect(draftToAnswer(item, { kind: "option", optionIndex: 1 })).toEqual({ kind: "option", optionIndex: 1 });
  });

  it("marks no option right until the round reveals one", () => {
    expect(itemOfPlay(option, "BEGINNER", null).options?.some((choice) => choice.correct)).toBe(false);
    expect(itemOfPlay(option, "BEGINNER", 1).options?.map((choice) => choice.correct)).toEqual([false, true]);
  });

  it("answers an option in the order the player was shown", () => {
    const item = itemOfPlay(option, "BEGINNER", null);
    expect(draftToAnswer(item, { kind: "option", optionIndex: 1 })).toEqual({ kind: "option", optionIndex: 1 });
  });

  it("lays out the server's printed lines and answers with their text", () => {
    const item = itemOfPlay(orderOutput, "BEGINNER", null);
    const lines = shuffledOutputLines(item);
    expect([...lines].sort()).toEqual(["first", "second", "third"]);
    const placed = ["first", "second", "third"].map((line) => lines.indexOf(line));
    const draft = { kind: "outputOrder" as const, placed };
    expect(emptyDraft(item)).toEqual({ kind: "outputOrder", placed: [] });
    expect(isDraftReady(item, draft)).toBe(true);
    expect(draftToAnswer(item, draft)).toEqual({ kind: "outputOrder", lines: ["first", "second", "third"] });
  });
});
