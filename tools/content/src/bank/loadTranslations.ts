import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { UnitTranslation } from "@project/content-model";
import { unitTranslationSchema } from "../schema/unitTranslationSchema.js";
import { CONTENT_ROOT, localesDirectory } from "./paths.js";

export type LoadedTranslation = {
  language: string;
  /** Path from the content root, e.g. `locales/he/values-and-types.json`. */
  file: string;
  /** Null when the file is not JSON or does not match the translation schema; `error` says why. */
  translation: UnitTranslation | null;
  error?: string;
};

function readTranslationFile(contentRoot: string, language: string, fileName: string): LoadedTranslation {
  const file = join("locales", language, fileName);
  try {
    const parsed = unitTranslationSchema.safeParse(JSON.parse(readFileSync(join(contentRoot, file), "utf8")));
    return parsed.success ? { language, file, translation: parsed.data } : { language, file, translation: null, error: parsed.error.message };
  } catch (error) {
    return { language, file, translation: null, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Every `locales/<language>/*.json`. Never throws for bad content. */
export function loadTranslations(contentRoot: string = CONTENT_ROOT): LoadedTranslation[] {
  const root = localesDirectory(contentRoot);
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap(({ name: language }) =>
      readdirSync(join(root, language))
        .filter((fileName) => fileName.endsWith(".json"))
        .map((fileName) => readTranslationFile(contentRoot, language, fileName)),
    );
}
