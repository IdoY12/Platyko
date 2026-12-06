import { useEffect } from "react";
import { Linking } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { parseAppLink } from "@/config/appLinks";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { linkOpened } from "@/redux/play-slice";
import type { RootNavigation } from "@/types/rootNavigation.types";

/** The link that launched the app is read once per run, not again when the navigator remounts. */
let launchLinkRead = false;

/**
 * Room and friend links (SPEC 6.5, 7.6, SPEC 13.4). A guest is sent to sign in first and the
 * link waits; once signed in, a room link opens the Play tab, which previews the room and joins
 * only when the player taps Join, and a friend link opens Friends with the code filled in.
 * Nobody types the code again, and no link acts by itself.
 */
export function useOpenedLinks(): void {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<RootNavigation>();
  const pendingLink = useAppSelector((state) => state.play.pendingLink);
  const isAuthenticated = useAppSelector((state) => state.session.isAuthenticated);

  useEffect(() => {
    const open = (url: string | null) => url && dispatch(linkOpened(parseAppLink(url)));
    if (!launchLinkRead) {
      launchLinkRead = true;
      void Linking.getInitialURL().then(open);
    }
    const subscription = Linking.addEventListener("url", ({ url }) => open(url));
    return () => subscription.remove();
  }, [dispatch]);

  useEffect(() => {
    if (!pendingLink) return;
    if (!isAuthenticated) {
      navigation.navigate("Auth");
      return;
    }
    if (pendingLink.kind === "friend") {
      dispatch(linkOpened(null));
      navigation.navigate("Friends", { friendCode: pendingLink.code });
      return;
    }
    navigation.navigate("MainTabs", { screen: "PlayTab" });
  }, [pendingLink, isAuthenticated, navigation, dispatch]);
}
