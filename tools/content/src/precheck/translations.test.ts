import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ItemTranslation, UnitFile, UnitTranslation } from "@project/content-model";
import { loadBank } from "../bank/loadBank.js";
import { copyFixtureContentRoot } from "../fixtures/passFixtures.js";
import { checkTranslations } from "./translations.js";

function itemTranslationOf(item: UnitFile["items"][number]): ItemTranslation {
  return { version: item.version, prompt: "p", explanation: "e", hints: ["1", "2", "3"], options: item.options?.map(() => ({ feedback: "f" })) };
}

/** A content root whose fixture unit has a translation file; `change` edits it before it is written. */
function checksWith(change: (translation: UnitTranslation, unit: UnitFile) => void, fileName = "fixture-unit.json"): string[] {
  const contentRoot = copyFixtureContentRoot();
  const units = loadBank(contentRoot).units;
  const unit = units[0].unit!;
  const translation: UnitTranslation = {
    unit: unit.unit,
    title: "t",
    summary: "s",
    lessons: { [unit.lessons[0].id]: { title: "l", conceptCard: { title: "c", body: "b" } } },
    items: Object.fromEntries(unit.items.map((item) => [item.id, itemTranslationOf(item)])),
  };
  change(translation, unit);
  mkdirSync(join(contentRoot, "locales", "he"), { recursive: true });
  writeFileSync(join(contentRoot, "locales", "he", fileName), JSON.stringify(translation));
  return checkTranslations(contentRoot, units).map((finding) => finding.check);
}

const optionItemOf = (unit: UnitFile, isConceptQuestion: boolean) =>
  unit.items.find((item) => item.options && (item.format === "CONCEPT_MCQ") === isConceptQuestion)!;

describe("checkTranslations", () => {
  it("passes a translation of the whole unit, and a root without translations", () => {
    expect(checksWith(() => undefined)).toEqual([]);
    expect(checkTranslations(copyFixtureContentRoot(), [])).toEqual([]);
  });

  it("reports a file that is not a translation, or names no existing unit", () => {
    expect(checksWith((translation) => Object.assign(translation, { extra: true }))).toEqual(["translation-invalid"]);
    expect(checksWith(() => undefined, "another-unit.json")).toEqual(["translation-unknown-unit"]);
  });

  it("reports an unknown lesson or item, and an option list of the wrong length", () => {
    expect(checksWith((translation) => (translation.lessons["fixture-unit.lesson-9"] = translation.lessons["fixture-unit.lesson-1"]))).toEqual(["translation-unknown-lesson"]);
    expect(checksWith((translation) => (translation.items["beg.fixture-unit.none.predict-99"] = Object.values(translation.items)[0]))).toEqual(["translation-unknown-item"]);
    expect(checksWith((translation, unit) => translation.items[optionItemOf(unit, false).id].options!.pop())).toEqual(["translation-options-mismatch"]);
  });

  it("accepts a translation of an older item version without checking its shape", () => {
    expect(checksWith((translation, unit) => {
      const item = translation.items[optionItemOf(unit, false).id];
      item.version -= 1;
      item.options!.pop();
    })).toEqual([]);
  });

  it("allows option text only where the text is not the answer", () => {
    expect(checksWith((translation, unit) => (translation.items[optionItemOf(unit, true).id].options![0].text = "x"))).toEqual([]);
    expect(checksWith((translation, unit) => (translation.items[optionItemOf(unit, false).id].options![0].text = "x"))).toEqual(["translation-option-text"]);
  });
});
