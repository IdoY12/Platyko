/** Translations of the learner-facing text (SPEC 9.10), read from `content/locales` for the seed. */
import { translationFits, type AuthoredItem, type ItemTranslation, type StoredUnitTranslation, type UnitTranslation } from "@project/content-model";
import { CONTENT_ROOT, loadTranslations } from "@project/content-tools";

/** Per language, by language code. */
type ByLanguage<Value> = Record<string, Value>;

/** Every unit's translations, by unit slug. */
export function translationsByUnit(contentRoot: string = CONTENT_ROOT): Map<string, ByLanguage<UnitTranslation>> {
  const byUnit = new Map<string, ByLanguage<UnitTranslation>>();
  for (const { language, file, translation } of loadTranslations(contentRoot)) {
    if (!translation) throw new Error(`${file} does not match the translation schema; run \`npm run content:verify\` before seeding.`);
    byUnit.set(translation.unit, { ...byUnit.get(translation.unit), [language]: translation });
  }
  return byUnit;
}

export function storedUnitTranslations(unitTranslations: ByLanguage<UnitTranslation> = {}): ByLanguage<StoredUnitTranslation> {
  return Object.fromEntries(Object.entries(unitTranslations).map(([language, { title, summary, lessons }]) => [language, { title, summary, lessons }]));
}

/** Only a translation of the item's current version is stored; an outdated one leaves the item in English. */
export function storedItemTranslations(item: AuthoredItem, unitTranslations: ByLanguage<UnitTranslation> = {}): ByLanguage<ItemTranslation> {
  return Object.fromEntries(
    Object.entries(unitTranslations).flatMap(([language, translation]) => {
      const itemTranslation = translation.items[item.id];
      return itemTranslation && translationFits(item, itemTranslation) ? [[language, itemTranslation]] : [];
    }),
  );
}
