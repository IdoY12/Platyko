/** By the clock on the learner's phone, so it follows their time zone: morning 05-12, afternoon 12-17, evening 17-21, night 21-05. */
export function greetingKey(hour: number) {
  if (hour >= 5 && hour < 12) return "home.greetingMorning" as const;
  if (hour >= 12 && hour < 17) return "home.greetingAfternoon" as const;
  return hour >= 17 && hour < 21 ? ("home.greetingEvening" as const) : ("home.greetingNight" as const);
}
