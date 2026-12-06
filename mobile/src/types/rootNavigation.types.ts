import type { NavigatorScreenParams } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { MainTabParamList } from "./mainTab.types";

/**
 * Root stack param list.
 *
 * NAVIGATION CONVENTION (applies to every screen in the app):
 * 1. Navigation is a function of auth state: `Auth` / `VerifyEmail` are registered
 *    only while unauthenticated (see MainNavigator), so they can never sit under an
 *    authenticated screen.
 * 2. Any identity change (guest -> user, user -> guest) remounts the whole
 *    NavigationContainer via its `key` (see AppNavigator), wiping every stack.
 *    Therefore auth success / sign-out handlers MUST NOT navigate — dispatching the
 *    Redux auth change is the navigation.
 * 3. Multi-step flows advance with `replace`, and exit with `popToTop` — never a
 *    chain of pushes (see Learn and Duel stacks).
 */
export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  /** `signIn`: opens on the sign-in form ("I have an account") instead of account creation. */
  Auth: { signIn?: boolean } | undefined;
  VerifyEmail: { email: string; registrationToken: string };
  ForgotPassword: { email?: string };
  ResetPassword: { email: string };
  /** A lesson, a unit's summary lesson, or a review session (`lessonId` "review"). */
  LessonPlayer: { lessonId: string };
  Settings: undefined;
  RevisionSetup: undefined;
  Achievements: undefined;
  /** `friendCode`: opened from a friend link, filled in ready to send. */
  Friends: { friendCode?: string } | undefined;
  UserProfile: { username: string };
  PlayScoring: undefined;
  League: undefined;
  BlockedUsers: undefined;
  /** `jumpPassed` follows a jump test (`lessonId` "jump:<TRACK>"), `challengeGrid` a daily challenge ("daily:<DATE>"). */
  LessonSummary: { lessonId: string; accuracy: number; xpEarned: number; flawless: boolean; concepts: string[]; jumpPassed?: boolean; challengeGrid?: boolean[] };
};

export type ForgotPasswordNavigation = NativeStackNavigationProp<RootStackParamList, "ForgotPassword">;
export type ResetPasswordNavigation = NativeStackNavigationProp<RootStackParamList, "ResetPassword">;
export type RootNavigation = NativeStackNavigationProp<RootStackParamList>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
