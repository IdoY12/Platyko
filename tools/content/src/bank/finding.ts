export type FindingGate = "PRECHECK" | "A" | "B" | "C" | "D";

export type Finding = { gate: FindingGate; check: string; itemId: string | null; unit: string; message: string };

/**
 * BLOCKING: the finding is about correctness or quality, and keeps the pass from being clean.
 * MINOR: wording or style only, with correct content and nothing revealed or misleading.
 * Defined in "Severity and confirmation" of content/README.md; any doubt is BLOCKING.
 */
export const SEVERITIES = ["BLOCKING", "MINOR"] as const;
export type Severity = (typeof SEVERITIES)[number];

/**
 * A defect a Gate C or D reviewer reported about an item or a concept card (`subjectId`: the item
 * or lesson id). It counts unless a second reviewer rejects it.
 * `claimId` names it in the confirmation files: `<gate>:<item or lesson id>:<hash of category and detail>`.
 */
export type ReviewClaim = Finding & { gate: "C" | "D"; claimId: string; subjectId: string; severity: Severity };

/** `unit` of a finding that concerns the bank as a whole instead of one unit file. */
export const WHOLE_BANK = "*";

export type FindingReporter = (check: string, message: string) => void;

/** Collects the findings of one checker about one unit and, when given, one item. */
export function reporterFor(
  findings: Finding[],
  gate: FindingGate,
  unit: string,
  itemId: string | null = null,
): FindingReporter {
  return (check, message) => findings.push({ gate, check, itemId, unit, message });
}
