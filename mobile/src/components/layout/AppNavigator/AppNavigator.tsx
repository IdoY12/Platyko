import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer, DefaultTheme, createNavigationContainerRef, type Theme } from "@react-navigation/native";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import type { RootStackParamList } from "@/types/rootNavigation.types";
import { ONBOARDING_SEEN_STORAGE_KEY } from "@/constants/onboardingStorageConstants";
import { logNav } from "@/utils/logger";
import { useAppSelector } from "@/redux/hooks";
import { HydrationLoadingScreen } from "@/components/layout/HydrationLoadingScreen/HydrationLoadingScreen";
import { MainNavigator } from "@/components/layout/MainNavigator/MainNavigator";
import { palette } from "@/theme/tokens";

const navigationRef = createNavigationContainerRef<RootStackParamList>();

const APP_NAV_THEME: Theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: palette.bg.base, card: palette.bg.surface, text: palette.text.primary, border: palette.line.subtle, primary: palette.brand.primary },
};

/**
 * Root navigation: wait for Redux hydration and auth bootstrap, then show the first-launch
 * onboarding wizard once per device (AsyncStorage), otherwise the primary app shell.
 */
export const AppNavigator = React.memo(function AppNavigator() {
  const hasHydrated = useAppSelector((s) => s.session.hasHydrated);
  const authChecked = useAppSelector((s) => s.session.authChecked);
  /** Keys the container: any identity change (guest<->user) remounts it, resetting every stack. */
  const userId = useAppSelector((s) => s.session.userId);
  /** `null` while reading AsyncStorage; then whether the wizard has completed on this device. */
  const [onboardingSeenOnDevice, setOnboardingSeenOnDevice] = React.useState<boolean | null>(null);
  const routeNameRef = React.useRef<string | undefined>(undefined);
  /** "I have an account" on the welcome screen: open sign-in once the navigator is ready. */
  const openSignInWhenReady = React.useRef(false);
  /** Set while sign-in was opened from the welcome screen without finishing the wizard. */
  const cameFromWelcome = React.useRef(false);
  const userIdRef = React.useRef(userId);
  userIdRef.current = userId;

  React.useEffect(() => {
    if (!userId || !cameFromWelcome.current) return;
    cameFromWelcome.current = false;
    void AsyncStorage.setItem(ONBOARDING_SEEN_STORAGE_KEY, "1");
  }, [userId]);

  React.useEffect(() => {
    void AsyncStorage.getItem(ONBOARDING_SEEN_STORAGE_KEY)
      .then((value) => setOnboardingSeenOnDevice(value === "1"))
      .catch(() => setOnboardingSeenOnDevice(false));
  }, []);

  React.useEffect(() => {
    if (!hasHydrated || !authChecked) return;
    if (onboardingSeenOnDevice === null) return;
    logNav("root:route-selected", { route: onboardingSeenOnDevice ? "MainStack" : "Onboarding" });
  }, [hasHydrated, authChecked, onboardingSeenOnDevice]);

  if (!hasHydrated || !authChecked || onboardingSeenOnDevice === null) {
    return <HydrationLoadingScreen />;
  }

  if (!onboardingSeenOnDevice) {
    return (
      <OnboardingFlow
        onFinished={({ openSignIn }) => {
          openSignInWhenReady.current = openSignIn;
          cameFromWelcome.current = openSignIn;
          setOnboardingSeenOnDevice(true);
        }}
      />
    );
  }

  return (
    // The `key` is the navigation convention's reset mechanism (types/rootNavigation.types.ts):
    // auth transitions never navigate — they remount here into the correct clean root.
    <NavigationContainer
      key={userId ?? "guest"}
      ref={navigationRef}
      onReady={() => {
        if (openSignInWhenReady.current && navigationRef.isReady()) {
          openSignInWhenReady.current = false;
          navigationRef.navigate("Auth", { signIn: true });
        }
        const currentRoute = routeNameRef.current;
        logNav("screen:enter", { screen: currentRoute ?? "Home" });
      }}
      onStateChange={(state) => {
        const route = state?.routes[state.index];
        const current = route?.name;
        const previous = routeNameRef.current;

        if (previous && previous !== current) {
          logNav("screen:leave", { screen: previous });
        }

        if (current && previous !== current) {
          logNav("screen:enter", { screen: current });
        }
        if (cameFromWelcome.current && previous === "Auth" && current !== "Auth" && !userIdRef.current) {
          cameFromWelcome.current = false;
          setOnboardingSeenOnDevice(false);
        }
        routeNameRef.current = current;
      }}
      theme={APP_NAV_THEME}
    >
      <MainNavigator />
    </NavigationContainer>
  );
});
