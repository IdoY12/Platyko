import { StyleSheet } from "react-native";
import type { QueueStatusEvent } from "@project/api-contract";
import { AppText } from "@/components/common/AppText/AppText";
import { LipButton } from "@/components/common/LipButton/LipButton";
import { OutlineButton } from "@/components/common/LipButton/OutlineButton";
import { Screen } from "@/components/common/Screen/Screen";
import { Surface } from "@/components/common/Surface/Surface";
import { MascotRoom } from "@/components/mascot/MascotRoom";
import { SpeechBubble } from "@/components/mascot/SpeechBubble";
import { t } from "@/i18n/translate";
import { useAppDispatch } from "@/redux/hooks";
import { queueStatus } from "@/redux/play-slice";
import { playService } from "@/services/playSocket";
import { palette, space, TAB_BAR_CLEARANCE } from "@/theme/tokens";
import { playRequest } from "./playRequest";

/** Waiting for a ranked opponent (SPEC 6.3), the mascot diving meanwhile (SPEC 9.2); after a while, a game against a bot is offered as well. */
export function PlayQueue({ queue }: { queue: QueueStatusEvent }) {
  const dispatch = useAppDispatch();
  const stop = () => {
    playService.leaveQueue();
    dispatch(queueStatus(null));
  };
  const playBot = () => void playRequest(() => playService.playBot());

  return (
    <Screen contentStyle={styles.content}>
      <MascotRoom state="idle" widthShare={0.55} />
      <SpeechBubble state="idle" />
      <AppText variant="cardTitle" align="center">
        {t("play.searching")}
      </AppText>
      <AppText variant="bodyStrong" align="center" color={palette.text.muted} accessibilityLiveRegion="polite" style={styles.countdown}>
        {t("play.waited", { seconds: Math.floor(queue.waitedMs / 1000) })}
      </AppText>
      {queue.ghostOffered ? (
        <Surface style={styles.card}>
          <AppText color={palette.text.secondary}>{t("play.botOffer")}</AppText>
          <LipButton label={t("play.playBot")} onPress={playBot} />
        </Surface>
      ) : null}
      <OutlineButton label={t("play.cancel")} onPress={stop} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Words in the UI font (the code font has no Hebrew); digits of equal width so the count does not jitter.
  countdown: { fontVariant: ["tabular-nums"] },
  // No scrolling: both buttons stay above the floating tab bar, and the mascot takes what height is left.
  content: { paddingBottom: TAB_BAR_CLEARANCE, gap: space.lg },
  card: { gap: space.md },
});
