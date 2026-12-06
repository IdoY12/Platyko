import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FetchFunction } from "../bank/network.js";
import { allItems, loadBank } from "../bank/loadBank.js";
import { computeBankHash } from "../bank/bankHash.js";
import { confirmationInputPath, confirmationOutputPath } from "../agentGates/confirmation.js";
import { gateOutputPath } from "../agentGates/gateFiles.js";
import { ProgramRunnerPool } from "../execute/programRunnerPool.js";
import { FIXTURE_CURRICULUM, FIXTURE_ITEMS_PER_UNIT } from "../fixtures/fixtureUnit.js";
import { copyFixtureContentRoot, judgeWithRunner, passingGateOutputs } from "../fixtures/passFixtures.js";
import type { GateAContext } from "../gateA/itemChecks.js";
import type { UnitTraces } from "../gateA/runGateA.js";
import { readJsonFile, writeJsonFile } from "./jsonFile.js";
import { confirmPass, finishPass, passDirectory, startPass } from "./pass.js";
import { PassRefusal, recordRun, releaseStatus, resolveFindings, runLogPath } from "./runLog.js";
import type { LoggedFinding, RunLog } from "./runLog.js";

const agent = { agent: "fresh-agent", model: "a-model" };
const AGENTS: RunLog["agents"] = { PRECHECK: agent, A: agent, B: agent, C: agent, D: agent };
const SOURCE_HTML = readFileSync(new URL("../originality/fixtures/made-up-source.html", import.meta.url), "utf8");
const fetchFunction: FetchFunction = async () => new Response(SOURCE_HTML, { status: 200 });

function syntheticRun(contentRoot: string, number: number, change: Partial<RunLog> = {}): RunLog {
  const runId = `run-2026010${number}-000000`;
  const base = { runId, startedAt: `2026-01-0${number}T00:00:00.000Z`, endedAt: `2026-01-0${number}T00:10:00.000Z`, completeBank: true, bankHash: "hash-1", itemCount: 1, agents: AGENTS, itemResults: {}, originality: {}, findings: [] };
  return recordRun(contentRoot, { ...base, ...change });
}

/** A finding as passes 1-29 logged it: no severity and no confirmation, so a confirmed BLOCKING one. */
const finding = { gate: "B" as const, check: "solver-answer-mismatch", itemId: "item-1", unit: "unit-1", message: "m", resolution: null };
const reviewerClaim = { ...finding, gate: "C" as const, check: "bad-hint" };
const minorFinding: LoggedFinding = {
  ...reviewerClaim,
  severity: "MINOR",
  confirmation: { status: "confirmed", reviewerSeverity: "MINOR", confirmerSeverity: "MINOR", reason: "the wording is clumsy, nothing is revealed" },
};
const unconfirmedFinding: LoggedFinding = {
  ...reviewerClaim,
  severity: "BLOCKING",
  confirmation: { status: "unconfirmed", reviewerSeverity: "BLOCKING", confirmerSeverity: null, reason: "hint 3 leaves two options possible" },
};
const blockingFinding: LoggedFinding = {
  ...reviewerClaim,
  severity: "BLOCKING",
  confirmation: { status: "confirmed", reviewerSeverity: "MINOR", confirmerSeverity: "BLOCKING", reason: "hint 3 rules out both wrong options" },
};

describe("run log", () => {
  it("counts consecutive clean passes, restarting on a finding and on any change of the bank hash", () => {
    const contentRoot = copyFixtureContentRoot();
    const counts = [
      syntheticRun(contentRoot, 1),
      syntheticRun(contentRoot, 2),
      syntheticRun(contentRoot, 3, { bankHash: "hash-2" }),
      syntheticRun(contentRoot, 4, { findings: [finding] }),
      syntheticRun(contentRoot, 5, { bankHash: "hash-2" }),
      syntheticRun(contentRoot, 6, { bankHash: "hash-2" }),
    ].map((log) => [log.passNumber, log.consecutiveCleanPasses, log.clean]);
    expect(counts).toEqual([[1, 1, true], [2, 2, true], [3, 1, true], [4, 0, false], [5, 1, true], [6, 2, true]]);
  });

  it("counts a pass with only MINOR or unconfirmed findings as clean, and restarts on a confirmed BLOCKING one", () => {
    const contentRoot = copyFixtureContentRoot();
    const counts = [
      syntheticRun(contentRoot, 1, { findings: [minorFinding] }),
      syntheticRun(contentRoot, 2, { findings: [unconfirmedFinding] }),
      syntheticRun(contentRoot, 3, { findings: [blockingFinding, minorFinding] }),
      syntheticRun(contentRoot, 4, { findings: [{ ...unconfirmedFinding, confirmation: { status: "missing", reviewerSeverity: "MINOR" } }] }),
    ].map((log) => [log.consecutiveCleanPasses, log.clean]);
    expect(counts).toEqual([[1, true], [2, true], [0, false], [0, false]]);
  });

  it("refuses to log the same pass twice", () => {
    const contentRoot = copyFixtureContentRoot();
    syntheticRun(contentRoot, 1);
    expect(() => syntheticRun(contentRoot, 1)).toThrow(PassRefusal);
  });

  it("changes only the resolutions of a logged run", () => {
    const contentRoot = copyFixtureContentRoot();
    const log = syntheticRun(contentRoot, 1, { findings: [finding, { ...finding, check: "other" }] });
    const resolved = resolveFindings({ contentRoot, runId: log.runId, resolutions: { "1": "reworded the prompt" } });
    expect(resolved).toEqual({ ...log, findings: [finding, { ...finding, check: "other", resolution: "reworded the prompt" }] });
    expect(readJsonFile(runLogPath(contentRoot, log.runId))).toEqual(resolved);
    expect(() => resolveFindings({ contentRoot, runId: log.runId, resolutions: { "5": "x" } })).toThrow(PassRefusal);
    expect(() => resolveFindings({ contentRoot, runId: "run-unknown", resolutions: {} })).toThrow(PassRefusal);
  });
});

describe("release status", () => {
  const status = (contentRoot: string) => releaseStatus(contentRoot);

  it("is releasable only after a third consecutive clean pass of the complete bank over the current content", () => {
    const contentRoot = copyFixtureContentRoot();
    const bankHash = computeBankHash(contentRoot);
    expect(status(contentRoot)).toMatchObject({ releasable: false, runId: null, consecutiveCleanPasses: 0 });
    syntheticRun(contentRoot, 1, { bankHash });
    syntheticRun(contentRoot, 2, { bankHash });
    expect(status(contentRoot)).toMatchObject({ releasable: false, consecutiveCleanPasses: 2 });
    syntheticRun(contentRoot, 3, { bankHash });
    expect(status(contentRoot)).toMatchObject({ releasable: true, runId: "run-20260103-000000", consecutiveCleanPasses: 3 });
    const unitPath = loadBank(contentRoot).units[0].filePath;
    writeFileSync(unitPath, readFileSync(unitPath, "utf8").replace("Fixture", "Changed"));
    expect(status(contentRoot)).toMatchObject({ releasable: false, reason: "the bank has changed since the latest pass" });
    syntheticRun(contentRoot, 4, { bankHash, findings: [finding] });
    expect(status(contentRoot)).toMatchObject({ releasable: false, consecutiveCleanPasses: 0 });
  });

  it("allows confirmed MINOR findings and ignores unconfirmed ones, and counts them in the status", () => {
    const contentRoot = copyFixtureContentRoot();
    const bankHash = computeBankHash(contentRoot);
    syntheticRun(contentRoot, 1, { bankHash, findings: [minorFinding] });
    syntheticRun(contentRoot, 2, { bankHash, findings: [unconfirmedFinding] });
    syntheticRun(contentRoot, 3, { bankHash, findings: [minorFinding, minorFinding, unconfirmedFinding] });
    expect(status(contentRoot)).toMatchObject({ releasable: true, consecutiveCleanPasses: 3, minorFindingCount: 2 });
  });

  it("restarts the count on a confirmed BLOCKING finding", () => {
    const contentRoot = copyFixtureContentRoot();
    const bankHash = computeBankHash(contentRoot);
    for (const number of [1, 2]) syntheticRun(contentRoot, number, { bankHash });
    syntheticRun(contentRoot, 3, { bankHash, findings: [blockingFinding, minorFinding, unconfirmedFinding] });
    expect(status(contentRoot)).toMatchObject({ releasable: false, reason: "the latest pass has 1 confirmed BLOCKING finding(s)", consecutiveCleanPasses: 0 });
    for (const number of [4, 5]) syntheticRun(contentRoot, number, { bankHash });
    expect(status(contentRoot)).toMatchObject({ releasable: false, consecutiveCleanPasses: 2 });
    syntheticRun(contentRoot, 6, { bankHash });
    expect(status(contentRoot)).toMatchObject({ releasable: true, consecutiveCleanPasses: 3 });
  });

  it("reads a legacy log as it is: its findings are confirmed BLOCKING, and resolving one adds nothing else", () => {
    const contentRoot = copyFixtureContentRoot();
    const bankHash = computeBankHash(contentRoot);
    // The shape of passes 1-29: no severity, no confirmation, no confirmer.
    const legacy = { runId: "run-20260101-000000", startedAt: "2026-01-01T00:00:00.000Z", endedAt: "2026-01-01T00:10:00.000Z", passNumber: 1, consecutiveCleanPasses: 0, clean: false, completeBank: true, bankHash, itemCount: 1, agents: AGENTS, itemResults: {}, originality: {}, findings: [finding] };
    writeJsonFile(runLogPath(contentRoot, legacy.runId), legacy);
    expect(status(contentRoot)).toMatchObject({ releasable: false, reason: "the latest pass has 1 confirmed BLOCKING finding(s)", minorFindingCount: 0 });
    resolveFindings({ contentRoot, runId: legacy.runId, resolutions: { "0": "fixed" } });
    expect(readJsonFile(runLogPath(contentRoot, legacy.runId))).toEqual({ ...legacy, findings: [{ ...finding, resolution: "fixed" }] });
    for (const number of [2, 3]) syntheticRun(contentRoot, number, { bankHash });
    expect(status(contentRoot)).toMatchObject({ releasable: false, consecutiveCleanPasses: 2 });
  });

  it("is not releasable when the latest passes did not require the complete bank", () => {
    const contentRoot = copyFixtureContentRoot();
    const bankHash = computeBankHash(contentRoot);
    for (const number of [1, 2, 3]) syntheticRun(contentRoot, number, { bankHash, completeBank: false });
    expect(status(contentRoot)).toMatchObject({ releasable: false, reason: "the latest pass ran without the complete-bank requirement", consecutiveCleanPasses: 3 });
  });
});

describe("pass lifecycle", () => {
  let pool: ProgramRunnerPool;
  let execution: GateAContext;
  beforeAll(() => {
    pool = new ProgramRunnerPool(2);
    execution = { runPrograms: (jobs) => pool.runMany(jobs), judgeCodeWrite: judgeWithRunner };
  });
  afterAll(() => pool.close());

  const start = (contentRoot: string, second: number) =>
    startPass({ contentRoot, complete: false, execution, curriculum: FIXTURE_CURRICULUM, itemsPerUnit: FIXTURE_ITEMS_PER_UNIT, fetchFunction, now: () => new Date(Date.UTC(2026, 0, 2, 3, 4, second)) });

  function writeAgentOutputs(contentRoot: string, runId: string, change: (outputs: ReturnType<typeof passingGateOutputs>) => void = () => undefined): void {
    const { units } = loadBank(contentRoot);
    const traces = readJsonFile(join(contentRoot, "generated", "traces", "fixture-unit.json")) as UnitTraces;
    const outputs = passingGateOutputs(units[0].unit!, traces, allItems(units));
    change(outputs);
    for (const gate of ["B", "C", "D"] as const) {
      const filePath = gateOutputPath(passDirectory(contentRoot, runId), gate, "fixture-unit");
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, JSON.stringify(outputs[gate]));
    }
  }

  const finish = (contentRoot: string, runId: string) => finishPass({ contentRoot, runId, agents: { B: agent, C: agent, D: agent }, judgeCodeWrite: judgeWithRunner, now: () => new Date(Date.UTC(2026, 0, 2, 4)) });

  it("starts a pass, takes the gate outputs and logs a clean pass", async () => {
    const contentRoot = copyFixtureContentRoot();
    const pass = await start(contentRoot, 5);
    expect(pass).toMatchObject({ runId: "run-20260102-030405", itemCount: 8, findings: [], units: ["fixture-unit"] });
    expect(readJsonFile(join(passDirectory(contentRoot, pass.runId), "pass.json"))).toEqual(pass);
    expect(Object.keys(pass.originality)).toHaveLength(8);
    writeAgentOutputs(contentRoot, pass.runId);
    const log = await finish(contentRoot, pass.runId);
    expect(log).toMatchObject({ passNumber: 1, consecutiveCleanPasses: 1, clean: true, completeBank: false, bankHash: pass.bankHash, endedAt: "2026-01-02T04:00:00.000Z" });
    expect(log.agents.A.agent).toBe("tools/content");
    expect(Object.values(log.itemResults).every((results) => Object.values(results).every((result) => result === "PASS"))).toBe(true);
  });

  const confirmer = { agent: "confirmer-agent", model: "a-model" };
  const finishConfirmed = (contentRoot: string, runId: string, confirmedBy: typeof confirmer | null = confirmer) =>
    finishPass({ contentRoot, runId, agents: { B: agent, C: agent, D: agent }, confirmer: confirmedBy ?? undefined, judgeCodeWrite: judgeWithRunner, now: () => new Date(Date.UTC(2026, 0, 2, 4)) });

  type ConfirmationClaim = { id: string; gate: string; subject: string; category: string; detail: string };
  const exportedClaims = (contentRoot: string, runId: string) =>
    (readJsonFile(confirmationInputPath(passDirectory(contentRoot, runId), "fixture-unit")) as { claims: ConfirmationClaim[] }).claims;

  function writeVerdicts(contentRoot: string, runId: string, verdictOf: (claim: ConfirmationClaim) => object | null): void {
    const verdicts = exportedClaims(contentRoot, runId).flatMap((claim) => {
      const verdict = verdictOf(claim);
      return verdict ? [{ id: claim.id, ...verdict }] : [];
    });
    writeJsonFile(confirmationOutputPath(passDirectory(contentRoot, runId), "fixture-unit"), { unit: "fixture-unit", verdicts });
  }

  it("counts a claim by the confirmer's verdict: the stricter severity when confirmed, nothing when rejected, BLOCKING when missing", async () => {
    const contentRoot = copyFixtureContentRoot();
    const pass = await start(contentRoot, 6);
    writeAgentOutputs(contentRoot, pass.runId, (outputs) => {
      outputs.C.reviews[0].findings.push({ category: "bad-hint", severity: "BLOCKING", detail: "reveals" } as never);
      outputs.C.reviews[1].findings.push({ category: "bad-hint", severity: "MINOR", detail: "clumsy" } as never);
      outputs.C.reviews[3].findings.push({ category: "inaccurate-option-feedback", severity: "MINOR", detail: "no verdict" } as never);
      outputs.C.conceptCards[0].findings.push({ category: "other", severity: "MINOR", detail: "disputed" } as never);
      outputs.D.reviews[2].findings.push({ category: "difficulty-mismatch", severity: "BLOCKING", detail: "rejected" } as never);
    });
    await expect(finishConfirmed(contentRoot, pass.runId)).rejects.toThrow(/pass confirm/);
    expect(await confirmPass({ contentRoot, runId: pass.runId, judgeCodeWrite: judgeWithRunner })).toEqual({ claimCount: 5, units: ["fixture-unit"] });
    // The confirmer judges the claim on its own: it is not told the severity the reviewer gave.
    expect(exportedClaims(contentRoot, pass.runId).every((claim) => !("severity" in claim))).toBe(true);
    writeVerdicts(contentRoot, pass.runId, ({ detail }) => {
      if (detail === "reveals") return { confirmed: true, severity: "BLOCKING", reason: "r" };
      if (detail === "clumsy") return { confirmed: true, severity: "MINOR", reason: "r" };
      if (detail.endsWith("disputed")) return { confirmed: true, severity: "BLOCKING", reason: "r" };
      if (detail === "rejected") return { confirmed: false, reason: "the table supports the rating" };
      return null;
    });
    await expect(finishConfirmed(contentRoot, pass.runId, null)).rejects.toThrow(/name the agent that confirmed them/);
    await expect(finishConfirmed(contentRoot, pass.runId, agent)).rejects.toThrow(/another agent/);
    const log = await finishConfirmed(contentRoot, pass.runId);
    expect(log).toMatchObject({ clean: false, consecutiveCleanPasses: 0, confirmer });
    expect(log.findings.map(({ message, severity, confirmation }) => [message.split(": ").at(-1), severity, confirmation?.status])).toEqual([
      ["reveals", "BLOCKING", "confirmed"],
      ["clumsy", "MINOR", "confirmed"],
      ["no verdict", "BLOCKING", "missing"],
      ["disputed", "BLOCKING", "confirmed"],
      ["rejected", "BLOCKING", "unconfirmed"],
    ]);
    const failing = (gate: "C" | "D") => Object.entries(log.itemResults).filter(([, results]) => results[gate] === "FAIL").map(([itemId]) => itemId);
    expect(failing("C")).toEqual([log.findings[0].itemId, log.findings[2].itemId]);
    expect(failing("D")).toEqual([]);
  });

  it("logs a pass whose only confirmed claims are MINOR as clean, and lists them", async () => {
    const contentRoot = copyFixtureContentRoot();
    const pass = await start(contentRoot, 8);
    writeAgentOutputs(contentRoot, pass.runId, (outputs) => {
      outputs.C.reviews[0].findings.push({ category: "bad-hint", severity: "MINOR", detail: "awkward" } as never);
      outputs.C.reviews[1].findings.push({ category: "bad-hint", severity: "BLOCKING", detail: "invented" } as never);
    });
    await confirmPass({ contentRoot, runId: pass.runId, judgeCodeWrite: judgeWithRunner });
    writeVerdicts(contentRoot, pass.runId, ({ detail }) => (detail === "awkward" ? { confirmed: true, severity: "MINOR", reason: "r" } : { confirmed: false, reason: "r" }));
    const log = await finishConfirmed(contentRoot, pass.runId);
    expect(log).toMatchObject({ clean: true, consecutiveCleanPasses: 1 });
    expect(log.findings.map(({ severity, confirmation }) => [severity, confirmation?.status])).toEqual([["MINOR", "confirmed"], ["BLOCKING", "unconfirmed"]]);
    expect(Object.values(log.itemResults).every((results) => results.C === "PASS")).toBe(true);
  });

  it("counts mechanical findings without confirmation, and needs no confirmer when there is no claim", async () => {
    const contentRoot = copyFixtureContentRoot();
    const pass = await start(contentRoot, 9);
    writeAgentOutputs(contentRoot, pass.runId, (outputs) => outputs.D.reviews.shift());
    expect(await confirmPass({ contentRoot, runId: pass.runId, judgeCodeWrite: judgeWithRunner })).toEqual({ claimCount: 0, units: [] });
    const log = await finish(contentRoot, pass.runId);
    expect(log).toMatchObject({ clean: false, confirmer: null, findings: [{ check: "gate-d-not-reviewed", severity: "BLOCKING", confirmation: { status: "not-required" } }] });
  });

  it("voids a pass whose bank changed, and refuses an unknown pass", async () => {
    const contentRoot = copyFixtureContentRoot();
    const pass = await start(contentRoot, 7);
    writeAgentOutputs(contentRoot, pass.runId);
    const unitPath = loadBank(contentRoot).units[0].filePath;
    writeFileSync(unitPath, readFileSync(unitPath, "utf8").replace("Fixture", "Changed"));
    await expect(finish(contentRoot, pass.runId)).rejects.toThrow(/pass is void/);
    await expect(finish(contentRoot, "run-nothing")).rejects.toThrow(PassRefusal);
  });
});
