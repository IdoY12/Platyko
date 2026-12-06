import { describe, expect, it } from "vitest";
import type { ReleaseStatus } from "@project/content-tools";
import { contentSeedMessage } from "./seedContent.js";

const released: ReleaseStatus = {
  releasable: true,
  reason: "the latest pass is consecutive clean full pass number 3 over the current bank, with no counted BLOCKING finding",
  runId: "run-20270101-000000",
  consecutiveCleanPasses: 3,
  minorFindingCount: 0,
};

describe("content seed message", () => {
  it("names the release run and says why the items are LIVE", () => {
    expect(contentSeedMessage(604, released, released.runId)).toBe(
      "Content: 604 items loaded as LIVE from verification run run-20270101-000000 — the latest pass is consecutive clean full pass number 3 over the current bank, with no counted BLOCKING finding; no MINOR finding.",
    );
  });

  it("lists the confirmed MINOR findings a release still carries", () => {
    expect(contentSeedMessage(604, { ...released, minorFindingCount: 2 }, released.runId)).toContain("2 confirmed MINOR finding(s) to fix in a later pass.");
  });

  it("loads DRAFT items and gives the reason when the bank is not releasable", () => {
    const refused: ReleaseStatus = { ...released, releasable: false, reason: "the latest pass has 1 confirmed BLOCKING finding(s)", consecutiveCleanPasses: 0 };
    expect(contentSeedMessage(604, refused, null)).toBe("Content: 604 items loaded as DRAFT — the bank is not releasable (the latest pass has 1 confirmed BLOCKING finding(s)).");
  });
});
