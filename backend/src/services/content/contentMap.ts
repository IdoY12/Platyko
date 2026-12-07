import { prisma } from "@project/db";
import type { ContentMapResponse } from "@project/api-contract";
import { TRACKS, translateLesson, type StoredUnitTranslation, type UnitConcept } from "@project/content-model";
import { summaryLessonId, type MapUnit } from "@project/learning-logic";
import { DEFAULT_LANGUAGE, type Language } from "@project/locales";
import { servedStatuses, type StoredLesson, type StoredTranslations } from "./contentCatalog.js";
import { isExplainMistakeAvailable } from "./explainMistake.js";

const MAP_CACHE_MS = 30_000;
const cachedMaps = new Map<Language, { value: ContentMapResponse; expiresAt: number }>();

/** The skill map without item content, in the learner's language: units in curriculum order, lessons with their item ids. */
export async function loadContentMap(language: Language = DEFAULT_LANGUAGE): Promise<ContentMapResponse> {
  const cachedMap = cachedMaps.get(language);
  if (cachedMap && cachedMap.expiresAt > Date.now()) return cachedMap.value;
  const [bank, units, items] = await Promise.all([
    prisma.contentBank.findUnique({ where: { id: 1 } }),
    prisma.contentUnit.findMany(),
    prisma.item.findMany({ where: { status: { in: servedStatuses() } }, select: { id: true } }),
  ]);
  const servedItemIds = new Set(items.map((item) => item.id));
  const mapUnits: MapUnit[] = units
    .sort((left, right) => TRACKS.indexOf(left.track) - TRACKS.indexOf(right.track) || left.orderInTrack - right.orderInTrack)
    .map((unit) => {
      const concepts = unit.concepts as unknown as UnitConcept[];
      const lessons = unit.lessons as unknown as StoredLesson[];
      const translation = (unit.translations as StoredTranslations<StoredUnitTranslation>)[language];
      return {
        unit: unit.unit,
        track: unit.track,
        order: unit.orderInTrack,
        title: translation?.title ?? unit.title,
        summary: translation?.summary ?? unit.summary,
        lessons: [
          ...lessons.map((lesson, index) => ({
            id: lesson.id,
            title: translateLesson(lesson, translation).title,
            concept: concepts[index]?.id ?? null,
            itemIds: lesson.itemIds.filter((itemId) => servedItemIds.has(itemId)),
          })),
          { id: summaryLessonId(unit.unit), title: null, concept: null, itemIds: [] },
        ],
      };
    })
    // A unit whose items are all withheld (flagged, or drafts in production) is not offered.
    .filter((unit) => unit.lessons.some((lesson) => lesson.itemIds.length > 0));
  const value = { bankHash: bank?.bankHash ?? "", language, units: mapUnits, explainMistakeAvailable: isExplainMistakeAvailable() };
  cachedMaps.set(language, { value, expiresAt: Date.now() + MAP_CACHE_MS });
  return value;
}

/** Every lesson id of the loaded bank, summary lessons included. */
export async function knownLessonIds(): Promise<Set<string>> {
  const { units } = await loadContentMap();
  return new Set(units.flatMap((unit) => unit.lessons.map((lesson) => lesson.id)));
}
