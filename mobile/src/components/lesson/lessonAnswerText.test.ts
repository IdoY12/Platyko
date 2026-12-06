import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import { t } from "@/i18n/translate";
import { judgeFailureText } from "./lessonAnswerText";

const httpError = (status: number) => new AxiosError("failed", "ERR_BAD_RESPONSE", undefined, undefined, { status } as never);

describe("judgeFailureText", () => {
  it("names the rate limit, a server fault and a missing connection differently", () => {
    expect(judgeFailureText(httpError(429))).toBe(t("lesson.judgeRateLimited"));
    expect(judgeFailureText(httpError(503))).toBe(t("lesson.judgeServerError"));
    expect(judgeFailureText(new AxiosError("Network Error", "ERR_NETWORK"))).toBe(t("lesson.offlineCodeWrite"));
  });
});
