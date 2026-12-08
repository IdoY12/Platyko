/**
 * Loads the question bank from `content/` into the database (SPEC 7.3, 7.5).
 *
 * Items become `LIVE` only when the bank is releasable (`releaseStatus`): the latest complete
 * verification run found no wrong answer, reviewed every item, and every confirmed BLOCKING finding
 * has a recorded fix (counted MINOR findings are allowed). Otherwise
 * every item is loaded as `DRAFT`, which production never serves. An item is never deleted: one
 * that left the files is retired, so answer history always resolves.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ItemStatus, Prisma } from "@prisma/client";
import { judgeCodeWrite } from "@project/code-sandbox";
import { reverseChoiceOf, type AuthoredItem, type Item, type ItemProvenance, type ReverseChoice } from "@project/content-model";
import { computeBankHash, CONTENT_ROOT, loadBank, releaseStatus, tracesDirectory, type ReleaseStatus, type RunLog, type UnitTraces } from "@project/content-tools";
import { storedItemTranslations, storedUnitTranslations, translationsByUnit } from "./seedTranslations.js";

const EMPTY_TRACES: Omit<UnitTraces, "unit"> = { items: {}, conceptCards: {} };

function readJson<Shape>(path: string): Shape | null {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Shape) : null;
}

/** The Reverse round a `CODE_WRITE` item allows (SPEC 6.8), proven in the same sandbox that judges learners. */
async function reverseChoiceInSandbox(item: AuthoredItem): Promise<ReverseChoice | null> {
  const entry = item.solution.entry;
  if (item.format !== "CODE_WRITE" || !entry) return null;
  return reverseChoiceOf(item, async (source, test) => (await judgeCodeWrite(entry, source, [test])).failure);
}

/** The line the seed prints: how the items were loaded, and why. */
export function contentSeedMessage(itemCount: number, release: ReleaseStatus, releaseRunId: string | null): string {
  if (releaseRunId === null) return `Content: ${itemCount} items loaded as DRAFT — the bank is not releasable (${release.reason}).`;
  const minor = release.minorFindingCount === 0 ? "no MINOR finding" : `${release.minorFindingCount} confirmed MINOR finding(s) to fix in a later pass`;
  return `Content: ${itemCount} items loaded as LIVE from verification run ${releaseRunId} — ${release.reason}; ${minor}.`;
}

export async function seedContent(prisma: Prisma.TransactionClient): Promise<void> {
  const release = releaseStatus(CONTENT_ROOT);
  const releaseRun = release.releasable && release.runId ? readJson<RunLog>(join(CONTENT_ROOT, "verification", "runs", `${release.runId}.json`)) : null;
  const flagged = new Map((await prisma.item.findMany({ where: { status: "FLAGGED" }, select: { id: true, version: true } })).map((item) => [item.id, item.version]));
  const loadedItemIds: string[] = [];
  const translations = translationsByUnit();

  for (const { unit } of loadBank(CONTENT_ROOT).units) {
    if (!unit) throw new Error("A unit file does not match the schema; run `npm run content:verify` before seeding.");
    const unitTranslations = translations.get(unit.unit);
    const traces = readJson<UnitTraces>(join(tracesDirectory(CONTENT_ROOT), `${unit.unit}.json`)) ?? EMPTY_TRACES;
    const unitRow = {
      track: unit.track,
      orderInTrack: unit.order,
      title: unit.title,
      summary: unit.summary,
      concepts: unit.concepts,
      lessons: unit.lessons,
      conceptCardTraces: traces.conceptCards,
      translations: storedUnitTranslations(unitTranslations),
    };
    await prisma.contentUnit.upsert({ where: { unit: unit.unit }, create: { unit: unit.unit, ...unitRow }, update: unitRow });

    const reverseChoices = await Promise.all(unit.items.map(reverseChoiceInSandbox));
    for (const [orderInUnit, authored] of unit.items.entries()) {
      const payload: Item = { ...authored, track: unit.track, unit: unit.unit, trace: traces.items[authored.id] };
      const originality = releaseRun?.originality[authored.id];
      const provenance: Partial<ItemProvenance> = {
        author: authored.author,
        version: authored.version,
        ...(releaseRun && originality ? { originality, verificationRunId: releaseRun.runId } : {}),
      };
      // A flagged item returns to service only as a new version released by a new clean run (SPEC 7.7).
      const staysFlagged = flagged.get(authored.id) === authored.version;
      const status: ItemStatus = authored.retired ? "RETIRED" : staysFlagged ? "FLAGGED" : releaseRun ? "LIVE" : "DRAFT";
      const itemRow = {
        track: unit.track,
        unit: unit.unit,
        concept: authored.concept,
        lessonId: unit.lessons.find((lesson) => lesson.itemIds.includes(authored.id))?.id ?? null,
        format: authored.format,
        variant: authored.variant ?? null,
        difficulty: authored.difficulty,
        payload: payload as unknown as Prisma.InputJsonValue,
        provenance: provenance as Prisma.InputJsonValue,
        duelEligible: authored.duelEligible,
        timeLimitSec: authored.timeLimitSec ?? null,
        reverseTestIndex: reverseChoices[orderInUnit]?.testIndex ?? null,
        reverseWrongSolutions: reverseChoices[orderInUnit]?.wrongSolutionIndexes ?? [],
        translations: storedItemTranslations(authored, unitTranslations),
        status,
        version: authored.version,
        orderInUnit,
      };
      await prisma.item.upsert({ where: { id: authored.id }, create: { id: authored.id, ...itemRow }, update: itemRow });
      loadedItemIds.push(authored.id);
    }
  }

  await prisma.item.updateMany({ where: { id: { notIn: loadedItemIds } }, data: { status: "RETIRED" } });
  const bank = { bankHash: computeBankHash(CONTENT_ROOT), verificationRunId: releaseRun?.runId ?? null, loadedAt: new Date() };
  await prisma.contentBank.upsert({ where: { id: 1 }, create: { id: 1, ...bank }, update: bank });
  console.log(contentSeedMessage(loadedItemIds.length, release, releaseRun?.runId ?? null));
}
