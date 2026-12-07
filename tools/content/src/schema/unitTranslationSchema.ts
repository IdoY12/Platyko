import { z } from "zod";
import type { UnitTranslation } from "@project/content-model";
import { matchingModel } from "./matchingModel.js";

const itemTranslationSchema = z.strictObject({
  version: z.number(),
  prompt: z.string(),
  explanation: z.string(),
  hints: z.tuple([z.string(), z.string(), z.string()]),
  options: z.array(z.strictObject({ text: z.string().optional(), feedback: z.string() })).optional(),
});

/** One file in `content/locales/<language>/`, exactly as `UnitTranslation` declares it. */
export const unitTranslationSchema = matchingModel<UnitTranslation>()(
  z.strictObject({
    unit: z.string(),
    title: z.string(),
    summary: z.string(),
    lessons: z.record(z.string(), z.strictObject({ title: z.string(), conceptCard: z.strictObject({ title: z.string(), body: z.string() }) })),
    items: z.record(z.string(), itemTranslationSchema),
  }),
);
