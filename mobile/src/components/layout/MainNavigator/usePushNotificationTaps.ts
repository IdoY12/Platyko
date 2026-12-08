import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { CommonActions, useNavigation } from "@react-navigation/native";
import { useAppSelector } from "@/redux/hooks";
import type { RootNavigation } from "@/types/rootNavigation.types";
import { pushTargetRoute } from "./pushTargetRoute";

/** The tap that launched the app is handled once per run, not again when the navigator remounts. */
let launchTapRead = false;

/** A tap on a server push opens what it is about (SPEC 5.2), also when it launched the app. Accounts only. */
export function usePushNotificationTaps(): void {
  const navigation = useNavigation<RootNavigation>();
  const isAuthenticated = useAppSelector((state) => state.session.isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const route = response ? pushTargetRoute(response.notification.request.content.data) : null;
      if (route) navigation.dispatch(CommonActions.navigate({ name: route[0], params: route[1] }));
    };
    if (!launchTapRead) {
      launchTapRead = true;
      void Notifications.getLastNotificationResponseAsync().then(open);
    }
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [isAuthenticated, navigation]);
}
