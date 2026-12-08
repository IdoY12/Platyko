import type { AuthoredItem } from "./item.js";
import type { ConceptCard, UnitLesson } from "./unit.js";

/**
 * The learner-facing text of one item in another language (SPEC 8.8). Code, output and answers are
 * never translated. `version` is the English item's version it was translated from: an item whose
 * English changed since is shown in English until its translation is updated.
 */
export type ItemTranslation = {
  version: number;
  prompt: string;
  explanation: string;
  hints: [string, string, string];
  /** In the item's option order. `text` only for `CONCEPT_MCQ`: every other format matches option text as an answer. */
  options?: { text?: string; feedback: string }[];
};

export type LessonTranslation = { title: string; conceptCard: Pick<ConceptCard, "title" | "body"> };

/** One file in `content/locales/<language>/`: the translation of one unit. */
export type UnitTranslation = {
  unit: string;
  title: string;
  summary: string;
  lessons: Record<string, LessonTranslation>;
  items: Record<string, ItemTranslation>;
};

/** Translations as the seed stores them on a row's `translations`, by language code. */
export type StoredTranslations<Translation> = Partial<Record<string, Translation>>;

/** The unit's own text, as the seed stores it per language. */
export type StoredUnitTranslation = Omit<UnitTranslation, "unit" | "items">;

/** True when the translation was written for this version of the item and matches its shape. */
export function translationFits(item: AuthoredItem, translation: ItemTranslation): boolean {
  return translation.version === item.version && (translation.options?.length ?? 0) === (item.options?.length ?? 0);
}

export function translateItem<Shape extends AuthoredItem>(item: Shape, translation: ItemTranslation | undefined): Shape {
  if (!translation || !translationFits(item, translation)) return item;
  const translatesOptionText = item.format === "CONCEPT_MCQ";
  return {
    ...item,
    prompt: translation.prompt,
    explanation: translation.explanation,
    hints: translation.hints,
    options: item.options?.map((option, index) => {
      const translated = translation.options?.[index];
      return { ...option, text: (translatesOptionText && translated?.text) || option.text, feedback: translated?.feedback ?? option.feedback };
    }),
  };
}

export function translateLesson<Shape extends Pick<UnitLesson, "id" | "title" | "conceptCard">>(lesson: Shape, translation: StoredUnitTranslation | undefined): Shape {
  const translated = translation?.lessons[lesson.id];
  if (!translated) return lesson;
  return { ...lesson, title: translated.title, conceptCard: { ...lesson.conceptCard, ...translated.conceptCard } };
}
