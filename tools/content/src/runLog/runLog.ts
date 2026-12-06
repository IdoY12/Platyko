import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { computeBankHash } from "../bank/bankHash.js";
import { SEVERITIES } from "../bank/finding.js";
import type { FindingGate } from "../bank/finding.js";
import { CONTENT_ROOT } from "../bank/paths.js";
import { readJsonFile, writeJsonFile } from "./jsonFile.js";

/** A refusal that is an ordinary answer, not a crash: a void pass, an unknown run, a second finish. */
export class PassRefusal extends Error {}

/** The exit condition (SPEC 8.7): the final run is the third consecutive clean full pass. */
const CLEAN_PASSES_TO_RELEASE = 3;

const severitySchema = z.enum(SEVERITIES);

const GATES = ["PRECHECK", "A", "B", "C", "D"] as const satisfies readonly FindingGate[];
const gateSchema = z.enum(GATES);
const gateResultSchema = z.enum(["PASS", "FAIL"]);

export const findingSchema = z.strictObject({
  gate: gateSchema,
  check: z.string(),
  itemId: z.string().nullable(),
  unit: z.string(),
  message: z.string(),
});

const agentIdentitySchema = z.strictObject({ agent: z.string(), model: z.string() });

/**
 * How a finding was confirmed. `not-required`: a mechanical or execution finding (pre-check, Gates
 * A and B, a reviewer output that is missing or malformed), which always counts. `confirmed` and
 * `unconfirmed`: a second, independent reviewer's verdict on a Gate C or D reviewer's claim, with
 * the severity each of them gave. `missing`: no valid verdict was written, so the claim counts.
 */
const confirmationSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("not-required") }),
  z.strictObject({
    status: z.enum(["confirmed", "unconfirmed"]),
    reviewerSeverity: severitySchema,
    confirmerSeverity: severitySchema.nullable(),
    reason: z.string(),
  }),
  z.strictObject({ status: z.literal("missing"), reviewerSeverity: severitySchema }),
]);
export type Confirmation = z.infer<typeof confirmationSchema>;

/**
 * A finding as the run log stores it. Logs written before severities existed (passes 1-29) have
 * neither `severity` nor `confirmation`: such a finding is a confirmed BLOCKING one.
 */
const loggedFindingSchema = findingSchema.extend({
  /** The severity that counts: BLOCKING when either reviewer said so, or when the verdict is missing. */
  severity: severitySchema.optional(),
  confirmation: confirmationSchema.optional(),
  /** Says how the finding was fixed; it is filled in after the pass. */
  resolution: z.string().nullable(),
});
export type LoggedFinding = z.infer<typeof loggedFindingSchema>;

/** A finding counts unless a second reviewer did not confirm it. */
export function findingCounts(finding: LoggedFinding): boolean {
  return finding.confirmation?.status !== "unconfirmed";
}

/** A counted BLOCKING finding: the only kind that keeps a pass from being clean (SPEC 8.7). */
export function findingBlocks(finding: LoggedFinding): boolean {
  return findingCounts(finding) && (finding.severity ?? "BLOCKING") === "BLOCKING";
}

/** A counted MINOR finding: allowed in a clean pass, listed in its log and fixed in a later pass. */
export function findingIsMinor(finding: LoggedFinding): boolean {
  return findingCounts(finding) && finding.severity === "MINOR";
}

export const originalitySchema = z.strictObject({ result: gateResultSchema, maxSimilarity: z.number(), checkedAt: z.string() });

const runLogSchema = z.strictObject({
  runId: z.string(),
  /** ISO UTC. */
  startedAt: z.string(),
  endedAt: z.string(),
  /** 1-based count of all logs in `runs/`, this one included. */
  passNumber: z.number().int(),
  /** Clean passes in a row over the same bank hash, this one included; 0 when this pass is not clean. */
  consecutiveCleanPasses: z.number().int(),
  /** Zero counted BLOCKING findings in every gate (before severities existed: zero findings). */
  clean: z.boolean(),
  /** The pass ran with the complete-bank requirement. */
  completeBank: z.boolean(),
  bankHash: z.string(),
  itemCount: z.number().int(),
  agents: z.record(gateSchema, agentIdentitySchema),
  /** Who confirmed the Gate C and D claims; null when there was none to confirm. Absent in old logs. */
  confirmer: agentIdentitySchema.nullable().optional(),
  itemResults: z.record(z.string(), z.record(gateSchema, gateResultSchema)),
  originality: z.record(z.string(), originalitySchema),
  findings: z.array(loggedFindingSchema),
});

/** The log of one full pass (SPEC 8.8), stored as `content/verification/runs/<runId>.json`. */
export type RunLog = z.infer<typeof runLogSchema>;

function runsDirectory(contentRoot: string): string {
  return join(contentRoot, "verification", "runs");
}

export function runLogPath(contentRoot: string, runId: string): string {
  return join(runsDirectory(contentRoot), `${runId}.json`);
}

/** Every stored log, oldest first by the time its pass ended. Throws when a file is not a run log. */
function readRunLogs(contentRoot: string): RunLog[] {
  const directory = runsDirectory(contentRoot);
  const fileNames = existsSync(directory) ? readdirSync(directory).filter((fileName) => fileName.endsWith(".json")) : [];
  return fileNames
    .map((fileName) => {
      const parsed = runLogSchema.safeParse(readJsonFile(join(directory, fileName)));
      if (!parsed.success) throw new Error(`content/verification/runs/${fileName} is not a run log: ${parsed.error.message}`);
      return parsed.data;
    })
    .sort((left, right) => (`${left.endedAt} ${left.runId}` < `${right.endedAt} ${right.runId}` ? -1 : 1));
}

function storedRunLog(contentRoot: string, runId: string): RunLog {
  const log = readRunLogs(contentRoot).find((candidate) => candidate.runId === runId);
  if (!log) throw new PassRefusal(`There is no run log for ${runId}.`);
  return log;
}

/**
 * Stores the log of a finished pass and returns it with its bookkeeping. A pass is clean when it has
 * no counted BLOCKING finding. A clean pass continues the count of the pass before it only when that
 * pass was clean over the same bank hash: a counted BLOCKING finding, and any edit to any item,
 * starts the count again (SPEC 8.7, 8.8).
 */
export function recordRun(contentRoot: string, run: Omit<RunLog, "passNumber" | "consecutiveCleanPasses" | "clean">): RunLog {
  const earlierLogs = readRunLogs(contentRoot);
  if (earlierLogs.some((log) => log.runId === run.runId)) throw new PassRefusal(`Pass ${run.runId} is already finished and logged.`);
  const previous = earlierLogs.at(-1);
  const clean = !run.findings.some(findingBlocks);
  const continuesCount = previous !== undefined && previous.clean && previous.bankHash === run.bankHash;
  const log: RunLog = {
    ...run,
    passNumber: earlierLogs.length + 1,
    consecutiveCleanPasses: clean ? (continuesCount ? previous.consecutiveCleanPasses : 0) + 1 : 0,
    clean,
  };
  writeJsonFile(runLogPath(contentRoot, run.runId), runLogSchema.parse(log));
  return log;
}

/**
 * Records how findings of a past run were fixed (SPEC 8.8): `resolutions` maps the index of a
 * finding in that log to a sentence. Nothing else in the log changes.
 */
export function resolveFindings(request: { contentRoot: string; runId: string; resolutions: Record<string, string> }): RunLog {
  const log = storedRunLog(request.contentRoot, request.runId);
  for (const [index, resolution] of Object.entries(request.resolutions)) {
    const finding = log.findings[Number(index)];
    if (!finding) throw new PassRefusal(`Run ${request.runId} has no finding number ${index}.`);
    finding.resolution = resolution;
  }
  writeJsonFile(runLogPath(request.contentRoot, request.runId), log);
  return log;
}

export type ReleaseStatus = {
  releasable: boolean;
  reason: string;
  runId: string | null;
  consecutiveCleanPasses: number;
  /** Counted MINOR findings of the latest pass: allowed, and to be fixed in a later pass. */
  minorFindingCount: number;
};

/**
 * Whether the bank under `contentRoot` may be released (SPEC 8.7): the latest pass is clean (no
 * counted BLOCKING finding), ran over the complete bank, is at least the third consecutive clean
 * pass, and logged the hash the content has now. Its counted MINOR findings do not stop a release.
 */
export function releaseStatus(contentRoot: string = CONTENT_ROOT): ReleaseStatus {
  const latest = readRunLogs(contentRoot).at(-1);
  if (!latest) return { releasable: false, reason: "no verification pass has been logged", runId: null, consecutiveCleanPasses: 0, minorFindingCount: 0 };
  const { runId, consecutiveCleanPasses } = latest;
  const minorFindingCount = latest.findings.filter(findingIsMinor).length;
  let refusal: string | null = null;
  if (!latest.clean) refusal = `the latest pass has ${latest.findings.filter(findingBlocks).length} confirmed BLOCKING finding(s)`;
  else if (!latest.completeBank) refusal = "the latest pass ran without the complete-bank requirement";
  else if (latest.bankHash !== computeBankHash(contentRoot)) refusal = "the bank has changed since the latest pass";
  else if (consecutiveCleanPasses < CLEAN_PASSES_TO_RELEASE) refusal = `${consecutiveCleanPasses} consecutive clean pass(es) so far; ${CLEAN_PASSES_TO_RELEASE} are required`;
  const reason = refusal ?? `the latest pass is consecutive clean full pass number ${consecutiveCleanPasses} over the current bank, with no counted BLOCKING finding`;
  return { releasable: refusal === null, reason, runId, consecutiveCleanPasses, minorFindingCount };
}
