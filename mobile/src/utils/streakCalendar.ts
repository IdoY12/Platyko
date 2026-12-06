/** Current time-unit token for streak comparisons and streak-qualifying API payloads (the device's local YYYY-MM-DD). */
export function getStreakCalendarDate(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
