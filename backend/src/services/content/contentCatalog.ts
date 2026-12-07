import config from "config";
import { prisma, type ItemStatus } from "@project/db";
import type { LessonContentResponse } from "@project/api-contract";
import { translateItem, translateLesson, type ConceptCard, type Item, type ItemTranslation, type ItemTrace, type StoredUnitTranslation } from "@project/content-model";
import { summaryLessonId } from "@project/learning-logic";
import { DEFAULT_LANGUAGE, type Language } from "@project/locales";

/** A lesson as the seed stores it on `ContentUnit.lessons`. */
export type StoredLesson = { id: string; title: string; conceptCard: ConceptCard; itemIds: string[] };

/** Translations as the seed stores them on a row's `translations`, by language code (SPEC 9.10). */
export type StoredTranslations<Translation> = Partial<Record<Language, Translation>>;

/**
 * Items a learner may see. Only `LIVE` items are released by a clean verification run (SPEC 8.7);
 * a development server may also serve drafts so that work in progress can be played.
 */
export function servedStatuses(): ItemStatus[] {
  return config.get<boolean>("content.serveDrafts") ? ["LIVE", "DRAFT"] : ["LIVE"];
}

/** An item in the learner's language; text that has no translation stays English. */
function servedItem(row: { payload: unknown; translations: unknown }, language: Language): Item {
  return translateItem(row.payload as Item, (row.translations as StoredTranslations<ItemTranslation>)[language]);
}

export async function loadItems(itemIds: string[], language: Language = DEFAULT_LANGUAGE): Promise<Item[]> {
  const rows = await prisma.item.findMany({ where: { id: { in: itemIds }, status: { in: servedStatuses() } }, orderBy: [{ unit: "asc" }, { orderInUnit: "asc" }] });
  return rows.map((row) => servedItem(row, language));
}

/** One lesson in the learner's language: its concept card with the worked example's trace, and its items. Null when unknown. */
export async function loadLessonContent(lessonId: string, language: Language): Promise<LessonContentResponse | null> {
  const unitSlug = lessonId.slice(0, lessonId.lastIndexOf("."));
  const unit = await prisma.contentUnit.findUnique({ where: { unit: unitSlug } });
  if (!unit) return null;
  if (lessonId === summaryLessonId(unitSlug)) {
    const rows = await prisma.item.findMany({ where: { unit: unitSlug, status: { in: servedStatuses() } }, orderBy: { orderInUnit: "asc" } });
    return { lessonId, unit: unitSlug, conceptCard: null, conceptCardTrace: null, items: rows.map((row) => servedItem(row, language)) };
  }
  const storedLesson = (unit.lessons as unknown as StoredLesson[]).find((candidate) => candidate.id === lessonId);
  if (!storedLesson) return null;
  const lesson = translateLesson(storedLesson, (unit.translations as StoredTranslations<StoredUnitTranslation>)[language]);
  const traces = unit.conceptCardTraces as unknown as Record<string, ItemTrace>;
  return {
    lessonId,
    unit: unitSlug,
    conceptCard: lesson.conceptCard,
    conceptCardTrace: traces[lessonId] ?? null,
    items: await loadItems(lesson.itemIds, language),
  };
}
