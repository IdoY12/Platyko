import { basename } from "node:path";
import { WHOLE_BANK, reporterFor } from "../bank/finding.js";
import type { Finding } from "../bank/finding.js";
import type { LoadedUnit } from "../bank/loadBank.js";
import { loadTranslations } from "../bank/loadTranslations.js";

/**
 * A translation must point at text that exists and keep its shape (SPEC 9.10). A translation written
 * for an older item version is not a finding: the app shows that item in English until it is updated.
 */
export function checkTranslations(contentRoot: string, units: LoadedUnit[]): Finding[] {
  const findings: Finding[] = [];
  const unitsBySlug = new Map(units.flatMap(({ unit }) => (unit ? [[unit.unit, unit] as const] : [])));

  for (const { file, translation, error } of loadTranslations(contentRoot)) {
    const unit = translation ? unitsBySlug.get(translation.unit) : undefined;
    const report = reporterFor(findings, "PRECHECK", translation?.unit ?? WHOLE_BANK);
    if (!translation) {
      report("translation-invalid", `${file} is not a valid translation file: ${error}`);
      continue;
    }
    if (!unit || basename(file) !== `${unit.unit}.json`) {
      report("translation-unknown-unit", `${file} must be named after an existing unit slug`);
      continue;
    }
    const lessonIds = new Set(unit.lessons.map((lesson) => lesson.id));
    for (const lessonId of Object.keys(translation.lessons).filter((id) => !lessonIds.has(id))) {
      report("translation-unknown-lesson", `${file} translates lesson ${lessonId}, which the unit does not have`);
    }
    const itemsById = new Map(unit.items.map((item) => [item.id, item]));
    for (const [itemId, itemTranslation] of Object.entries(translation.items)) {
      const item = itemsById.get(itemId);
      const reportItem = reporterFor(findings, "PRECHECK", unit.unit, itemId);
      if (!item) reportItem("translation-unknown-item", `${file} translates an item the unit does not have`);
      else if ((itemTranslation.options?.length ?? 0) !== (item.options?.length ?? 0) && itemTranslation.version === item.version) {
        reportItem("translation-options-mismatch", `${file} must translate each of the item's ${item.options?.length ?? 0} options`);
      } else if (item.format !== "CONCEPT_MCQ" && itemTranslation.options?.some((option) => option.text !== undefined)) {
        reportItem("translation-option-text", `${file} translates option text of a ${item.format} item, where the text is the answer`);
      }
    }
  }
  return findings;
}
