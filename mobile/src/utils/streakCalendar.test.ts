import { afterEach, describe, expect, it, vi } from "vitest";
import { getStreakCalendarDate } from "@/utils/streakCalendar";

describe("getStreakCalendarDate", () => {
  afterEach(() => vi.useRealTimers());

  it("is the device's local date as zero-padded YYYY-MM-DD", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 5, 23, 30));
    expect(getStreakCalendarDate()).toBe("2026-01-05");
  });
});
