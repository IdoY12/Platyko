import { describe, expect, it } from "vitest";
import { checkItemAnswer, playItemOf, reverseChoiceOf, reverseItemOf, type AuthoredItem, type CodeWriteFailure, type CodeWriteTest } from "./index.js";

const functionItem: AuthoredItem = {
  id: "int.demo.copy.write-01",
  concept: "copy",
  prerequisites: [],
  format: "CODE_WRITE",
  difficulty: 2,
  prompt: "Write the body of reversedPlaylist(songs).",
  solution: {
    entry: { kind: "function", name: "reversedPlaylist", params: ["songs"] },
    tests: [
      { input: [["solo"]], expected: { copy: ["solo"] } },
      { input: [["a", "b"]], expected: { copy: ["b", "a"] } },
    ],
    reference: ["const copy = [...songs].reverse();", "return { copy };"],
    wrongSolutions: [["return { copy: songs };"], ["return { copy: songs.sort() };"], ["return { copy: songs.at(9) };"]],
  },
  explanation: "Copy, then reverse.",
  hints: ["a", "b", "c"],
  reference: { title: "t", url: "https://developer.mozilla.org/", source: "MDN" },
  duelEligible: false,
  author: "test",
  version: 1,
};

const expressionItem: AuthoredItem = {
  ...functionItem,
  id: "beg.demo.length.write-01",
  solution: {
    entry: { kind: "expression", variables: ["title", "count"] },
    tests: [{ input: { title: "bread", count: 2 }, expected: 5 }],
    reference: ["title.length"],
    wrongSolutions: [["title.length - 1"], ["count"]],
  },
};

/** A judge that knows, per source, which test indexes it fails and how. */
function judgeFrom(failures: Record<string, Record<number, CodeWriteFailure>>) {
  return async (source: string, test: CodeWriteTest, testIndex: number): Promise<CodeWriteFailure | null> => {
    void test;
    return failures[source]?.[testIndex] ?? null;
  };
}

describe("Reverse rounds derived from CODE_WRITE items (SPEC 7.9)", () => {
  it("pick the test that two wrong solutions get wrong, preferring a wrong value over a crash", async () => {
    const judge = judgeFrom({
      "return { copy: songs };": { 1: "wrong-result" },
      "return { copy: songs.sort() };": { 1: "wrong-result" },
      "return { copy: songs.at(9) };": { 0: "wrong-result", 1: "runtime-error" },
    });
    expect(await reverseChoiceOf(functionItem, judge)).toEqual({ testIndex: 1, wrongSolutionIndexes: [0, 1] });
  });

  it("refuse an item when no single test tells the reference from two wrong solutions", async () => {
    const judge = judgeFrom({ "return { copy: songs };": { 0: "wrong-result" }, "return { copy: songs.sort() };": { 1: "wrong-result" } });
    expect(await reverseChoiceOf(functionItem, judge)).toBeNull();
  });

  it("refuse an item whose reference fails the chosen test, and any item that is not CODE_WRITE", async () => {
    const judge = judgeFrom({ "const copy = [...songs].reverse();\nreturn { copy };": { 1: "wrong-result" }, "return { copy: songs };": { 1: "wrong-result" }, "return { copy: songs.sort() };": { 1: "wrong-result" } });
    expect(await reverseChoiceOf(functionItem, judge)).toBeNull();
    expect(await reverseChoiceOf({ ...functionItem, format: "PREDICT_OUTPUT" }, judgeFrom({}))).toBeNull();
  });

  it("refuse an item whose functions would not fit the code area", async () => {
    const long = { ...functionItem, solution: { ...functionItem.solution, reference: Array.from({ length: 11 }, () => "x;") } };
    const judge = judgeFrom({ "return { copy: songs };": { 1: "wrong-result" }, "return { copy: songs.sort() };": { 1: "wrong-result" } });
    expect(await reverseChoiceOf(long, judge)).toBeNull();
  });

  it("show a call and its result, and offer the reference and two wrong functions", () => {
    const reverse = reverseItemOf(functionItem, { testIndex: 1, wrongSolutionIndexes: [0, 2] });
    expect(reverse).toMatchObject({ id: functionItem.id, format: "CODE_WRITE", variant: "REVERSE", prompt: "" });
    expect(reverse.code).toEqual(['reversedPlaylist(["a", "b"])', '// → { copy: ["b", "a"] }']);
    expect(reverse.options?.map((option) => [option.text, option.correct])).toEqual([
      ["function reversedPlaylist(songs) {\n  const copy = [...songs].reverse();\n  return { copy };\n}", true],
      ["function reversedPlaylist(songs) {\n  return { copy: songs };\n}", false],
      ["function reversedPlaylist(songs) {\n  return { copy: songs.at(9) };\n}", false],
    ]);
  });

  it("show an expression's variables as constants", () => {
    const reverse = reverseItemOf(expressionItem, { testIndex: 0, wrongSolutionIndexes: [0, 1] });
    expect(reverse.code).toEqual(['const title = "bread";', "const count = 2;", "// → 5"]);
    expect(reverse.options?.map((option) => option.text)).toEqual(["title.length", "title.length - 1", "count"]);
  });

  it("are judged as a choice and never send the item's prompt, tests or solution", () => {
    const reverse = reverseItemOf(functionItem, { testIndex: 1, wrongSolutionIndexes: [0, 1] });
    expect(checkItemAnswer(reverse, { kind: "option", optionIndex: 0 }).correct).toBe(true);
    expect(checkItemAnswer(reverse, { kind: "option", optionIndex: 2 }).correct).toBe(false);
    expect(checkItemAnswer(reverse, { kind: "text", value: "x" }).correct).toBe(false);
    const sent = JSON.stringify(playItemOf(reverse, "token", [2, 0, 1], undefined));
    for (const secret of [functionItem.id, functionItem.prompt, '"solo"', "correct", "feedback", "solution"]) expect(sent).not.toContain(secret);
  });
});
