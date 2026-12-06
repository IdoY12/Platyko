import { existsSync, readdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { z } from "zod";
import { SEVERITIES } from "../bank/finding.js";
import type { ReviewClaim, Severity } from "../bank/finding.js";
import { readJsonFile, writeJsonFile } from "../runLog/jsonFile.js";
import type { Confirmation, LoggedFinding } from "../runLog/runLog.js";
import { gateInputPath } from "./gateFiles.js";

/**
 * The confirmation step of a pass: a second, independent reviewer judges every claim the Gate C
 * and D reviewers made. It sees the claim but not the severity the first reviewer gave, and it
 * gives its own. Files: `confirm/<unit>.input.json` (written here) and `confirm/<unit>.output.json`
 * (written by the confirmer), beside the gate folders of the pass.
 */
function confirmationDirectory(passDirectory: string): string {
  return join(passDirectory, "confirm");
}

export function confirmationInputPath(passDirectory: string, unit: string): string {
  return join(confirmationDirectory(passDirectory), `${unit}.input.json`);
}

export function confirmationOutputPath(passDirectory: string, unit: string): string {
  return join(confirmationDirectory(passDirectory), `${unit}.output.json`);
}

function claimsByUnit(claims: ReviewClaim[]): Map<string, ReviewClaim[]> {
  const grouped = new Map<string, ReviewClaim[]>();
  for (const claim of claims) grouped.set(claim.unit, [...(grouped.get(claim.unit) ?? []), claim]);
  return grouped;
}

/**
 * Writes one confirmation input per unit that has claims, after removing the inputs of an earlier
 * export. Earlier verdicts stay: a claim id carries a hash of the claim, so a verdict only ever
 * matches the claim it was written for. Returns the units to confirm.
 */
export function exportConfirmationInputs(passDirectory: string, runId: string, claims: ReviewClaim[]): string[] {
  const directory = confirmationDirectory(passDirectory);
  if (existsSync(directory)) {
    for (const fileName of readdirSync(directory).filter((name) => name.endsWith(".input.json"))) rmSync(join(directory, fileName));
  }
  const grouped = claimsByUnit(claims);
  for (const [unit, unitClaims] of grouped) {
    writeJsonFile(confirmationInputPath(passDirectory, unit), {
      step: "confirm",
      runId,
      unit,
      rules: { file: "content/README.md", section: "Severity and confirmation" },
      reviewerInputs: { C: relative(passDirectory, gateInputPath(passDirectory, "C", unit)), D: relative(passDirectory, gateInputPath(passDirectory, "D", unit)) },
      claims: unitClaims.map(({ claimId, gate, subjectId, check, message }) => ({ id: claimId, gate, subject: subjectId, category: check, detail: message })),
    });
  }
  return [...grouped.keys()];
}

/** Units with claims whose confirmation input was never exported. */
export function unitsWithoutConfirmationInput(passDirectory: string, claims: ReviewClaim[]): string[] {
  return [...claimsByUnit(claims).keys()].filter((unit) => !existsSync(confirmationInputPath(passDirectory, unit)));
}

const verdictSchema = z
  .object({ id: z.string(), confirmed: z.boolean(), severity: z.enum(SEVERITIES).nullable().optional(), reason: z.string().trim().min(1) })
  .refine((verdict) => !verdict.confirmed || verdict.severity, { message: "a confirmed claim needs a severity", path: ["severity"] });
type Verdict = z.infer<typeof verdictSchema>;
const confirmationOutputSchema = z.object({ unit: z.string(), verdicts: z.array(z.unknown()) });

/** The valid verdicts of one unit's confirmation output; none when the file is missing, not JSON, or about another unit. */
function readVerdicts(passDirectory: string, unit: string): Verdict[] {
  let raw: unknown;
  try {
    raw = readJsonFile(confirmationOutputPath(passDirectory, unit));
  } catch {
    return [];
  }
  const output = confirmationOutputSchema.safeParse(raw);
  if (!output.success || output.data.unit !== unit) return [];
  return output.data.verdicts.flatMap((entry) => {
    const verdict = verdictSchema.safeParse(entry);
    return verdict.success ? [verdict.data] : [];
  });
}

/**
 * What one claim becomes in the run log. Exactly one valid verdict is needed; without it the claim
 * counts as BLOCKING (`missing`). A confirmed claim is BLOCKING when either reviewer said BLOCKING.
 */
function confirmedFinding(claim: ReviewClaim, verdicts: Verdict[]): Omit<LoggedFinding, "resolution"> {
  const { gate, check, itemId, unit, message, severity: reviewerSeverity } = claim;
  const finding = { gate, check, itemId, unit, message };
  const own = verdicts.filter((verdict) => verdict.id === claim.claimId);
  if (own.length !== 1) return { ...finding, severity: "BLOCKING", confirmation: { status: "missing", reviewerSeverity } };
  const [{ confirmed, severity, reason }] = own;
  const confirmerSeverity: Severity | null = severity ?? null;
  const confirmation: Confirmation = { status: confirmed ? "confirmed" : "unconfirmed", reviewerSeverity, confirmerSeverity, reason };
  const strictest: Severity = reviewerSeverity === "BLOCKING" || confirmerSeverity === "BLOCKING" ? "BLOCKING" : "MINOR";
  return { ...finding, severity: confirmed ? strictest : reviewerSeverity, confirmation };
}

/** Every claim with the confirmer's verdict on it. */
export function confirmClaims(passDirectory: string, claims: ReviewClaim[]): Omit<LoggedFinding, "resolution">[] {
  const verdictsByUnit = new Map([...claimsByUnit(claims).keys()].map((unit) => [unit, readVerdicts(passDirectory, unit)]));
  return claims.map((claim) => confirmedFinding(claim, verdictsByUnit.get(claim.unit) ?? []));
}
