import { describe, expect, it } from "vitest";
import { greetingKey } from "./greetingKey";

describe("greetingKey", () => {
  it("names each part of the day by the hour on the phone", () => {
    const greetings = [0, 3, 4, 5, 11, 12, 16, 17, 20, 21, 23].map(greetingKey);
    expect(greetings).toEqual([
      "home.greetingNight", "home.greetingNight", "home.greetingNight",
      "home.greetingMorning", "home.greetingMorning",
      "home.greetingAfternoon", "home.greetingAfternoon",
      "home.greetingEvening", "home.greetingEvening",
      "home.greetingNight", "home.greetingNight",
    ]);
  });
});
