import { z } from "zod";
import { reporterFor, SEVERITIES } from "../bank/finding.js";
import type { Finding, ReviewClaim } from "../bank/finding.js";
import { sha256 } from "../bank/sha256.js";
import { describeIssues, gateCheck, readGateOutput } from "./gateFiles.js";

/** What a clarity reviewer may report about an item or a concept card (SPEC 8.6, Gate C). */
const CLARITY_CATEGORIES = [
  "ambiguous-prompt",
  "multiple-defensible-answers",
  "trick-wording",
  "outdated-or-engine-specific",
  "misleading-explanation",
  "inaccurate-option-feedback",
  "bad-hint",
  "other",
] as const;

/** What a difficulty and fit reviewer may report about an item (SPEC 8.6, Gate D). */
const FIT_CATEGORIES = ["wrong-unit", "difficulty-mismatch", "undeclared-prerequisite", "recipe-mismatch", "other"] as const;

/** Categories that are about correctness by definition, so a reviewer may only call them BLOCKING (content/README.md). */
const BLOCKING_ONLY_CATEGORIES: ReadonlySet<string> = new Set([
  "ambiguous-prompt",
  "multiple-defensible-answers",
  "trick-wording",
  "outdated-or-engine-specific",
  "misleading-explanation",
  "wrong-unit",
  "difficulty-mismatch",
  "undeclared-prerequisite",
  "recipe-mismatch",
]);

/** Each reported defect is validated on its own, so one malformed entry does not void the rest of the file. */
const reviewedSubjectSchema = z.object({ findings: z.array(z.unknown()) });
const itemReviewsSchema = z.array(reviewedSubjectSchema.extend({ id: z.string() }));
const clarityOutputSchema = z.object({
  unit: z.string(),
  reviews: itemReviewsSchema,
  conceptCards: z.array(reviewedSubjectSchema.extend({ lessonId: z.string() })),
});
const fitOutputSchema = z.object({ unit: z.string(), reviews: itemReviewsSchema });

type Review = { id: string; findings: unknown[] };
/** Something the reviewer must give a verdict on. A concept card is filed under its unit, not under an item. */
type ReviewSubject = { id: string; itemId: string | null };

type ReviewedUnit = { unit: string; itemIds: string[]; lessonIds: string[] };

/** What the gate output of one unit turns into: findings about the output itself, which always count, and the reviewer's claims. */
export type ReviewIngest = { findings: Finding[]; claims: ReviewClaim[] };

function defectSchemaOf(categories: readonly [string, ...string[]]) {
  return z
    .object({ category: z.enum(categories), severity: z.enum(SEVERITIES), detail: z.string().trim().min(1) })
    .refine((defect) => defect.severity === "BLOCKING" || !BLOCKING_ONLY_CATEGORIES.has(defect.category), {
      message: "this category is always BLOCKING",
      path: ["severity"],
    });
}

/**
 * Turns the reviews of one gate into findings and claims. Every subject needs an entry — an empty
 * `findings` list is the explicit clean verdict — and every reported defect becomes a claim named by
 * its category, waiting for a second reviewer's confirmation.
 */
function collectReviewFindings(
  gate: "C" | "D",
  unit: string,
  categories: readonly [string, ...string[]],
  subjects: ReviewSubject[],
  reviews: Review[],
  { findings, claims }: ReviewIngest,
): void {
  const defectSchema = defectSchemaOf(categories);
  for (const subject of subjects) {
    const report = reporterFor(findings, gate, unit, subject.itemId);
    const prefix = subject.itemId === null ? `${subject.id}: ` : "";
    const ownReviews = reviews.filter((review) => review.id === subject.id);
    if (ownReviews.length === 0) report(gateCheck(gate, "not-reviewed"), `${prefix}the reviewer's output has no entry for it`);
    for (const defect of ownReviews.flatMap((review) => review.findings)) {
      const parsed = defectSchema.safeParse(defect);
      if (!parsed.success) {
        report(gateCheck(gate, "output-invalid"), `${prefix}a finding needs a category (${categories.join(", ")}), a severity (BLOCKING or MINOR) and a detail: ${describeIssues(parsed.error)}`);
        continue;
      }
      const { category, severity, detail } = parsed.data;
      const claimId = `${gate}:${subject.id}:${sha256(`${category}\n${detail}`).slice(0, 12)}`;
      claims.push({ gate, check: category, itemId: subject.itemId, unit, message: `${prefix}${detail}`, claimId, subjectId: subject.id, severity });
    }
  }
  const subjectIds = new Set(subjects.map((subject) => subject.id));
  for (const review of reviews) {
    if (!subjectIds.has(review.id)) reporterFor(findings, gate, unit)(gateCheck(gate, "output-invalid"), `the reviewer reviewed "${review.id}", which is not in this unit`);
  }
}

const itemSubjects = (itemIds: string[]): ReviewSubject[] => itemIds.map((id) => ({ id, itemId: id }));

/** Gate C: the clarity reviewer's verdict on every item and every concept card of the unit. */
export function ingestClarityReview(passDirectory: string, { unit, itemIds, lessonIds }: ReviewedUnit, ingest: ReviewIngest): void {
  const output = readGateOutput(passDirectory, "C", unit, clarityOutputSchema, ingest.findings);
  const cardReviews = output?.conceptCards.map(({ lessonId, findings: defects }) => ({ id: lessonId, findings: defects })) ?? [];
  const subjects = [...itemSubjects(itemIds), ...lessonIds.map((id) => ({ id, itemId: null }))];
  collectReviewFindings("C", unit, CLARITY_CATEGORIES, subjects, [...(output?.reviews ?? []), ...cardReviews], ingest);
}

/** Gate D: the difficulty and fit reviewer's verdict on every item of the unit. */
export function ingestFitReview(passDirectory: string, { unit, itemIds }: ReviewedUnit, ingest: ReviewIngest): void {
  const output = readGateOutput(passDirectory, "D", unit, fitOutputSchema, ingest.findings);
  collectReviewFindings("D", unit, FIT_CATEGORIES, itemSubjects(itemIds), output?.reviews ?? [], ingest);
}
