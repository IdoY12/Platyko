import { CODE_MAX_LINES, type AuthoredItem, type CodeWriteEntry, type CodeWriteTest } from "./item.js";

/**
 * Reverse (SPEC 7.9, A33): only a call and its result are shown, and the player picks which of
 * three functions produces them. A Reverse round is derived from a verified `CODE_WRITE` item,
 * never authored: its reference is the right choice, and two of its wrong solutions are the
 * others. An item qualifies only when one of its own tests is passed by the reference and failed
 * by both wrong solutions, so exactly one choice produces the shown result.
 */

/** How the sandbox judged one source on one test. */
export type CodeWriteFailure = "wrong-result" | "runtime-error" | "timeout" | "syntax-error";
/** Runs `source` against one test of the item; null when it passes. */
export type CodeWriteJudge = (source: string, test: CodeWriteTest, testIndex: number) => Promise<CodeWriteFailure | null>;

/** Which test is shown and which two wrong solutions are offered beside the reference. */
export type ReverseChoice = { testIndex: number; wrongSolutionIndexes: [number, number] };

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** A value as JavaScript source, the way a developer would type it. Test values are plain JSON data. */
function literalOf(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return String(value);
  if (Array.isArray(value)) return `[${value.map(literalOf).join(", ")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value).map(([key, property]) => `${IDENTIFIER.test(key) ? key : JSON.stringify(key)}: ${literalOf(property)}`);
    return entries.length === 0 ? "{}" : `{ ${entries.join(", ")} }`;
  }
  return "undefined";
}

/** A choice as the player reads it: a function body wrapped in its declaration, an expression as written. */
function choiceSource(entry: CodeWriteEntry, body: string[]): string {
  if (entry.kind === "expression") return body.join("\n");
  return [`function ${entry.name}(${entry.params.join(", ")}) {`, ...body.map((line) => `  ${line}`), "}"].join("\n");
}

/** The shown input and result: a call for a function, constants for an expression, then the result. */
function callLines(entry: CodeWriteEntry, test: CodeWriteTest): string[] {
  const result = `// → ${literalOf(test.expected)}`;
  if (entry.kind === "function") return [`${entry.name}(${(test.input as unknown[]).map(literalOf).join(", ")})`, result];
  return [...Object.entries(test.input as Record<string, unknown>).map(([name, value]) => `const ${name} = ${literalOf(value)};`), result];
}

/**
 * The Reverse round an item allows, or null. The shown test is the one whose failing wrong
 * solutions give a wrong value rather than a crash, which is the more interesting choice.
 */
export async function reverseChoiceOf(item: AuthoredItem, judge: CodeWriteJudge): Promise<ReverseChoice | null> {
  const { entry, tests = [], reference, wrongSolutions = [] } = item.solution;
  if (item.format !== "CODE_WRITE" || !entry || !reference || wrongSolutions.length < 2) return null;
  const sources = [reference, ...wrongSolutions].map((body) => choiceSource(entry, body));
  if (sources.some((source) => source.split("\n").length > CODE_MAX_LINES)) return null;
  let best: { choice: ReverseChoice; wrongValues: number } | null = null;
  for (const [testIndex, test] of tests.entries()) {
    if ((await judge(reference.join("\n"), test, testIndex)) !== null) continue;
    const failures = await Promise.all(wrongSolutions.map((body) => judge(body.join("\n"), test, testIndex)));
    const failing = failures.flatMap((failure, index) => (failure === null || sources[index + 1] === sources[0] ? [] : [{ index, wrongValue: failure === "wrong-result" }]));
    const picked = [...failing.filter((wrong) => wrong.wrongValue), ...failing.filter((wrong) => !wrong.wrongValue)].slice(0, 2);
    if (picked.length < 2 || sources[picked[0].index + 1] === sources[picked[1].index + 1]) continue;
    const wrongValues = picked.filter((wrong) => wrong.wrongValue).length;
    if (!best || wrongValues > best.wrongValues) best = { choice: { testIndex, wrongSolutionIndexes: [picked[0].index, picked[1].index].sort((a, b) => a - b) as [number, number] }, wrongValues };
  }
  return best?.choice ?? null;
}

/**
 * The round itself, as an item the one engine plays like any other choice: the prompt is left
 * empty (the app shows its own translated question), and nothing of the original task is kept.
 */
export function reverseItemOf(item: AuthoredItem, choice: ReverseChoice): AuthoredItem {
  const { entry, tests = [], reference = [], wrongSolutions = [] } = item.solution;
  if (!entry) throw new Error(`${item.id} has no CODE_WRITE entry`);
  const option = (body: string[], correct: boolean) => ({ text: choiceSource(entry, body), correct, feedback: "" });
  return {
    ...item,
    variant: "REVERSE",
    prompt: "",
    code: callLines(entry, tests[choice.testIndex]),
    options: [option(reference, true), ...choice.wrongSolutionIndexes.map((index) => option(wrongSolutions[index], false))],
    solution: {},
    explanation: "",
    hints: ["", "", ""],
  };
}
