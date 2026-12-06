import type { PushTarget } from "@project/api-contract";
import type { RootStackParamList } from "@/types/rootNavigation.types";

type Route = { [Name in keyof RootStackParamList]: [Name, RootStackParamList[Name]] }[keyof RootStackParamList];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** The screen a notification's data opens (SPEC 6.2); null for anything the server would not send. */
export function pushTargetRoute(data: unknown): Route | null {
  if (!isRecord(data)) return null;
  const target = data as Partial<PushTarget> & { username?: unknown };
  switch (target.screen) {
    case "play":
      return ["MainTabs", { screen: "PlayTab" }];
    case "home":
      return ["MainTabs", { screen: "Home" }];
    case "friends":
      return ["Friends", undefined];
    case "league":
      return ["League", undefined];
    case "profile":
      return typeof target.username === "string" ? ["UserProfile", { username: target.username }] : null;
    default:
      return null;
  }
}
