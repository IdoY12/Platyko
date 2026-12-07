import type { Request, Response } from "express";
import type { ExplainMistakeResponse, JudgeCodeResponse } from "@project/api-contract";
import { prisma } from "@project/db";
import { tryJudgeCodeWrite } from "@project/code-sandbox";
import { languageFromLocaleTag, type Language } from "@project/locales";
import type { AuthenticatedRequest } from "../../@types/auth.js";
import { loadItems, loadLessonContent } from "../../services/content/contentCatalog.js";
import { loadContentMap } from "../../services/content/contentMap.js";
import { explainMistake } from "../../services/content/explainMistake.js";
import { recordItemFeedback } from "../../services/content/itemFeedback.js";
import type { ItemFeedbackBody, ItemParams, ItemsQuery, JudgeCodeBody, LessonParams } from "../../validators/contentValidators.js";

const NOT_FOUND = { error: "Not found" };

/** The app sends its interface language with every request; the learner reads the bank in it (SPEC 9.10). */
const languageOf = (request: Request): Language => languageFromLocaleTag(request.headers["accept-language"]);

export async function getContentMap(request: Request, response: Response): Promise<void> {
  response.json(await loadContentMap(languageOf(request)));
}

export async function getLessonContent(request: Request, response: Response): Promise<void> {
  const { lessonId } = request.validatedParams as LessonParams;
  const lesson = await loadLessonContent(lessonId, languageOf(request));
  if (!lesson) response.status(404).json(NOT_FOUND);
  else response.json(lesson);
}

export async function getItems(request: Request, response: Response): Promise<void> {
  const { ids } = request.validatedQuery as ItemsQuery;
  response.json({ items: await loadItems(ids, languageOf(request)) });
}

/**
 * Judges a `CODE_WRITE` answer in the sandbox. Guests may call it (SPEC 4.1: they need it to
 * learn), and the verdict pays nothing by itself; the per-address rate limit and the sandbox's
 * process-wide concurrency cap (503 when every slot is busy) bound what anonymous calls can cost.
 */
export async function postJudgeCode(request: Request, response: Response): Promise<void> {
  const { itemId } = request.validatedParams as ItemParams;
  const { source } = request.validatedBody as JudgeCodeBody;
  const [item] = await loadItems([itemId]);
  const { entry, tests } = item?.solution ?? {};
  if (!item || item.format !== "CODE_WRITE" || !entry || !tests) {
    response.status(404).json(NOT_FOUND);
    return;
  }
  const verdict: JudgeCodeResponse | null = await tryJudgeCodeWrite(entry, source, tests);
  if (verdict) response.json(verdict);
  else response.status(503).json({ error: "The code checker is busy. Try again in a moment." });
}

/** "Explain my mistake" (SPEC 5.13): an explanation, or null for the pre-written one; never an error. */
export async function postExplainMistake(request: AuthenticatedRequest, response: Response): Promise<void> {
  const { itemId } = request.validatedParams as ItemParams;
  const { source } = request.validatedBody as JudgeCodeBody;
  const [[item], user] = await Promise.all([loadItems([itemId]), prisma.user.findUnique({ where: { id: request.user!.userId }, select: { language: true } })]);
  const body: ExplainMistakeResponse = { explanation: item ? await explainMistake(item, source, user?.language ?? "en") : null };
  response.json(body);
}

export async function postItemFeedback(request: AuthenticatedRequest, response: Response): Promise<void> {
  const { itemId } = request.validatedParams as ItemParams;
  const outcome = await recordItemFeedback(request.user!.userId, itemId, request.validatedBody as ItemFeedbackBody);
  if (outcome === "item-not-found") response.status(404).json(NOT_FOUND);
  else if (outcome === "report-limit") response.status(429).json({ error: "Too many reports today. Try again tomorrow." });
  else response.status(204).send();
}
