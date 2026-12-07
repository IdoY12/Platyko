import { describe, expect, it } from "vitest";
import { translateItem, translateLesson, type AuthoredItem, type ItemTranslation } from "./index.js";

const item: AuthoredItem = {
  id: "beg.demo.sum.predict-01",
  concept: "sum",
  prerequisites: [],
  format: "PREDICT_OUTPUT",
  difficulty: 1,
  prompt: "What does this code print?",
  code: ["console.log(1 + 2);"],
  options: [
    { text: "3", correct: true, feedback: "Right." },
    { text: "12", correct: false, feedback: "That joins text." },
  ],
  solution: { expectedOutput: "3" },
  explanation: "Numbers add.",
  hints: ["One", "Two", "Three"],
  reference: { title: "Addition", url: "https://developer.mozilla.org/", source: "MDN" },
  duelEligible: true,
  timeLimitSec: 20,
  author: "test",
  version: 2,
};

const translation: ItemTranslation = {
  version: 2,
  prompt: "Translated prompt",
  explanation: "Translated explanation",
  hints: ["T1", "T2", "T3"],
  options: [{ text: "three", feedback: "Translated right." }, { feedback: "Translated wrong." }],
};

describe("translateItem", () => {
  it("replaces the prose and keeps code, answers and output option text", () => {
    const translated = translateItem(item, translation);
    expect(translated.prompt).toBe("Translated prompt");
    expect(translated.hints).toEqual(["T1", "T2", "T3"]);
    expect(translated.options?.map((option) => [option.text, option.feedback, option.correct])).toEqual([
      ["3", "Translated right.", true],
      ["12", "Translated wrong.", false],
    ]);
    expect(translated.code).toEqual(item.code);
  });

  it("translates option text of a CONCEPT_MCQ item", () => {
    expect(translateItem({ ...item, format: "CONCEPT_MCQ" }, translation).options?.[0].text).toBe("three");
  });

  it("keeps the English when the translation was written for another version or shape", () => {
    expect(translateItem(item, { ...translation, version: 1 })).toBe(item);
    expect(translateItem(item, { ...translation, options: [{ feedback: "Only one." }] })).toBe(item);
    expect(translateItem(item, undefined)).toBe(item);
  });
});

describe("translateLesson", () => {
  const lesson = { id: "demo.lesson-1", title: "Sums", conceptCard: { title: "Sums", body: "Add.", code: ["1 + 2"], expectedOutput: "3" } };

  it("replaces the title and the card's prose but not its example", () => {
    const translated = translateLesson(lesson, { title: "", summary: "", lessons: { "demo.lesson-1": { title: "T", conceptCard: { title: "CT", body: "CB" } } } });
    expect(translated).toEqual({ ...lesson, title: "T", conceptCard: { ...lesson.conceptCard, title: "CT", body: "CB" } });
  });

  it("keeps a lesson that has no translation", () => {
    expect(translateLesson(lesson, undefined)).toBe(lesson);
  });
});
