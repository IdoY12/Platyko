import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { Track } from "@project/content-model";
import { confirmClaims, exportConfirmationInputs, unitsWithoutConfirmationInput } from "../agentGates/confirmation.js";
import { exportGateInputs } from "../agentGates/exportGateInputs.js";
import type { AgentGate } from "../agentGates/gateFiles.js";
import { ingestGateOutputs } from "../agentGates/ingestGateOutputs.js";
import { computeBankHash } from "../bank/bankHash.js";
import { CURRICULUM } from "../bank/curriculum.js";
import type { CurriculumUnit } from "../bank/curriculum.js";
import type { Finding, FindingGate } from "../bank/finding.js";
import { allItems, loadBank } from "../bank/loadBank.js";
import type { FetchFunction } from "../bank/network.js";
import type { GateAContext, JudgeCodeWrite } from "../gateA/itemChecks.js";
import { runGateA, writeTraces } from "../gateA/runGateA.js";
import { runPrecheck } from "../precheck/runPrecheck.js";
import { readJsonFile, writeJsonFile } from "./jsonFile.js";
import { PassRefusal, findingBlocks, findingSchema, originalitySchema, recordRun } from "./runLog.js";
import type { RunLog } from "./runLog.js";

type AgentIdentity = RunLog["agents"][FindingGate];

/** What a started pass leaves in its working folder for `finishPass`: the mechanical half of the pass. */
const passStateSchema = z.strictObject({
  runId: z.string(),
  startedAt: z.string(),
  completeBank: z.boolean(),
  /** Computed after the traces of this pass were written. */
  bankHash: z.string(),
  itemCount: z.number().int(),
  units: z.array(z.string()),
  /** Pre-check, Gate D construct scan and Gate A. */
  findings: z.array(findingSchema),
  originality: z.record(z.string(), originalitySchema),
});
type PassState = z.infer<typeof passStateSchema>;

/** The pipeline itself works the pre-check and Gate A. */
const PIPELINE_IDENTITY: AgentIdentity = {
  agent: "tools/content",
  model: z.object({ version: z.string() }).parse(readJsonFile(fileURLToPath(new URL("../../package.json", import.meta.url)))).version,
};

/** The uncommitted working folder of one pass: `pass.json` and the gate input and output files. */
export function passDirectory(contentRoot: string, runId: string): string {
  return join(contentRoot, "verification", "work", runId);
}

function passStatePath(contentRoot: string, runId: string): string {
  return join(passDirectory(contentRoot, runId), "pass.json");
}

/** `run-<UTC yyyymmdd-hhmmss>`. */
function runIdAt(isoTime: string): string {
  return `run-${isoTime.slice(0, 10).replaceAll("-", "")}-${isoTime.slice(11, 19).replaceAll(":", "")}`;
}

type StartPassRequest = {
  contentRoot: string;
  /** Also require all 28 units and the duel pool size. */
  complete: boolean;
  /** The program runner and the sandbox judge of Gate A. */
  execution: GateAContext;
  /** Defaults: the real curriculum, unit sizes, network and clock. */
  curriculum?: CurriculumUnit[];
  itemsPerUnit?: Record<Track, number>;
  fetchFunction?: FetchFunction;
  now?: () => Date;
};

/**
 * Starts a full pass (SPEC 8.7): runs the pre-check and Gate A over the whole bank, stores the
 * traces, and writes the working folder with `pass.json` and the input files of gates B, C and D.
 */
export async function startPass(request: StartPassRequest): Promise<PassState> {
  const { contentRoot, complete, curriculum = CURRICULUM, now = () => new Date() } = request;
  const startedAt = now().toISOString();
  const runId = runIdAt(startedAt);
  if (existsSync(passDirectory(contentRoot, runId))) throw new PassRefusal(`Pass ${runId} was started this very second; start again.`);

  const precheck = await runPrecheck({ contentRoot, requireCompleteBank: complete, curriculum, itemsPerUnit: request.itemsPerUnit, fetchFunction: request.fetchFunction });
  const { units } = loadBank(contentRoot);
  const gateA = await runGateA(units, request.execution);
  writeTraces(contentRoot, gateA.traces);

  const pass: PassState = {
    runId,
    startedAt,
    completeBank: complete,
    bankHash: computeBankHash(contentRoot),
    itemCount: precheck.itemCount,
    units: gateA.traces.map((unitTraces) => unitTraces.unit),
    findings: [...precheck.findings, ...precheck.constructFindings, ...gateA.findings],
    originality: Object.fromEntries(Object.entries(precheck.originality).map(([itemId, record]) => [itemId, { ...record, checkedAt: startedAt }])),
  };
  writeJsonFile(passStatePath(contentRoot, runId), pass);
  exportGateInputs({ passDirectory: passDirectory(contentRoot, runId), runId, contentRoot, units, traces: gateA.traces, constructFindings: precheck.constructFindings, curriculum });
  return pass;
}

type FinishPassRequest = {
  contentRoot: string;
  runId: string;
  /** Who worked gates B, C and D in this pass. */
  agents: Record<AgentGate, AgentIdentity>;
  /** Who confirmed the claims of gates C and D; needed only when there are claims. */
  confirmer?: AgentIdentity;
  judgeCodeWrite: JudgeCodeWrite;
  now?: () => Date;
};

function startedPass(contentRoot: string, runId: string): PassState {
  const parsed = passStateSchema.safeParse(readJsonFile(passStatePath(contentRoot, runId)));
  if (!parsed.success) throw new PassRefusal(`There is no started pass ${runId}: content/verification/work/${runId}/pass.json is missing or damaged.`);
  if (computeBankHash(contentRoot) !== parsed.data.bankHash) {
    throw new PassRefusal(`The bank changed after pass ${runId} started, so the pass is void. Start a new pass.`);
  }
  return parsed.data;
}

/** An item fails a gate when one of `findings` (the counted BLOCKING ones) of that gate names it. */
function itemResultsOf(itemIds: string[], findings: Finding[]): RunLog["itemResults"] {
  const failures = new Set(findings.map((finding) => `${finding.gate} ${finding.itemId}`));
  const resultOf = (gate: FindingGate, itemId: string) => (failures.has(`${gate} ${itemId}`) ? "FAIL" : "PASS");
  return Object.fromEntries(
    itemIds.map((itemId) => [
      itemId,
      { PRECHECK: resultOf("PRECHECK", itemId), A: resultOf("A", itemId), B: resultOf("B", itemId), C: resultOf("C", itemId), D: resultOf("D", itemId) },
    ]),
  );
}

/** What the agents of gates B, C and D wrote, read against the bank the pass started on. */
async function ingestPassOutputs(request: { contentRoot: string; runId: string; judgeCodeWrite: JudgeCodeWrite }) {
  const { contentRoot, runId } = request;
  const pass = startedPass(contentRoot, runId);
  const { units } = loadBank(contentRoot);
  const ingest = await ingestGateOutputs({ passDirectory: passDirectory(contentRoot, runId), contentRoot, units, judgeCodeWrite: request.judgeCodeWrite });
  return { pass, units, ...ingest };
}

/**
 * The confirmation step (after the gate agents, before `finishPass`): writes the claims of the Gate C
 * and D reviewers into `confirm/<unit>.input.json` for an independent confirmer. Returns the claim
 * count and the units to confirm.
 */
export async function confirmPass(request: { contentRoot: string; runId: string; judgeCodeWrite: JudgeCodeWrite }): Promise<{ claimCount: number; units: string[] }> {
  const { claims } = await ingestPassOutputs(request);
  return { claimCount: claims.length, units: exportConfirmationInputs(passDirectory(request.contentRoot, request.runId), request.runId, claims) };
}

/** The confirmer must not be the agent that made the claims. */
function checkedConfirmer(request: FinishPassRequest, claimCount: number): AgentIdentity | null {
  if (claimCount === 0) return null;
  const { confirmer, agents } = request;
  if (!confirmer) throw new PassRefusal(`Pass ${request.runId} has ${claimCount} Gate C/D claim(s): name the agent that confirmed them.`);
  if (confirmer.agent === agents.C.agent || confirmer.agent === agents.D.agent) throw new PassRefusal("The confirmer must be another agent than the Gate C and D reviewers.");
  return confirmer;
}

/**
 * Finishes a pass: ingests what the agents of gates B, C and D and the confirmer wrote, and stores
 * the run log. Mechanical and Gate B findings always count as BLOCKING; a Gate C or D claim counts
 * unless the confirmer rejected it. Refuses when the bank is no longer the one the pass started on,
 * and when claims were never exported for confirmation.
 */
export async function finishPass(request: FinishPassRequest): Promise<RunLog> {
  const { contentRoot, runId, now = () => new Date() } = request;
  const { pass, units, findings: agentFindings, claims } = await ingestPassOutputs(request);
  const directory = passDirectory(contentRoot, runId);
  const unconfirmedUnits = unitsWithoutConfirmationInput(directory, claims);
  if (unconfirmedUnits.length > 0) throw new PassRefusal(`Run \`pass confirm ${runId}\` first: the claims of ${unconfirmedUnits.join(", ")} were never sent for confirmation.`);
  const confirmer = checkedConfirmer(request, claims.length);
  const mechanical = [...pass.findings, ...agentFindings].map((finding) => ({ ...finding, severity: "BLOCKING" as const, confirmation: { status: "not-required" as const } }));
  const findings = [...mechanical, ...confirmClaims(directory, claims)].map((finding) => ({ ...finding, resolution: null }));
  return recordRun(contentRoot, {
    runId,
    startedAt: pass.startedAt,
    endedAt: now().toISOString(),
    completeBank: pass.completeBank,
    bankHash: pass.bankHash,
    itemCount: pass.itemCount,
    agents: { PRECHECK: PIPELINE_IDENTITY, A: PIPELINE_IDENTITY, ...request.agents },
    confirmer,
    itemResults: itemResultsOf(allItems(units).map((item) => item.id), findings.filter(findingBlocks)),
    originality: pass.originality,
    findings,
  });
}
