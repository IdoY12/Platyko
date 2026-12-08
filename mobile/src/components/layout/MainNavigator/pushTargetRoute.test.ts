import { describe, expect, it } from "vitest";
import { pushTargetRoute } from "./pushTargetRoute";

describe("where a notification tap leads (SPEC 5.2)", () => {
  it("opens the screen each kind of push is about", () => {
    expect(pushTargetRoute({ screen: "play" })).toEqual(["MainTabs", { screen: "PlayTab" }]);
    expect(pushTargetRoute({ screen: "home" })).toEqual(["MainTabs", { screen: "Home" }]);
    expect(pushTargetRoute({ screen: "friends" })).toEqual(["Friends", undefined]);
    expect(pushTargetRoute({ screen: "league" })).toEqual(["League", undefined]);
    expect(pushTargetRoute({ screen: "profile", username: "bob" })).toEqual(["UserProfile", { username: "bob" }]);
  });

  it("ignores anything that is not a known target", () => {
    for (const data of [null, undefined, "play", {}, { screen: "settings" }, { screen: "profile" }, { screen: "profile", username: 7 }]) expect(pushTargetRoute(data)).toBeNull();
  });
});
