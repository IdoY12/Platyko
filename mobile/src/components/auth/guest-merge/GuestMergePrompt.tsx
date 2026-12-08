import { useMemo, useState } from "react";
import { Alert, Modal, StyleSheet, View } from "react-native";
import axios from "axios";
import { applyAttempt, EMPTY_PROGRESS } from "@project/learning-logic";
import { AppText } from "@/components/common/AppText/AppText";
import { LipButton } from "@/components/common/LipButton/LipButton";
import { OutlineButton } from "@/components/common/LipButton/OutlineButton";
import { Surface } from "@/components/common/Surface/Surface";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { applyServerProgress, clearGuestHistory } from "@/redux/learning-slice";
import ProgressService from "@/services/auth-aware/ProgressService";
import { t } from "@/i18n/translate";
import { palette, space, wash } from "@/theme/tokens";
import { getStreakCalendarDate } from "@/utils/streakCalendar";
import { guestUpload } from "./guestUpload";

/**
 * Shown once after a guest signs in by any method while the device still holds guest progress
 * (SPEC 3.2): "We found progress on this device. Add it to your account?". Accepting sends the
 * attempts, never numbers; the server merges them and returns the account's progress.
 */
export function GuestMergePrompt() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.session.isAuthenticated);
  const history = useAppSelector((state) => state.learning.guestHistory);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<"failed" | "closed" | null>(null);
  /** Android back closes the prompt for now and keeps the history; it returns on the next launch. */
  const [dismissed, setDismissed] = useState(false);

  // The same rules as the server give the numbers to show; the concept does not matter for them.
  const summary = useMemo(() => {
    const replayed = history.attempts.reduce((progress, attempt) => applyAttempt(progress, attempt, attempt.itemId, attempt.localDate).snapshot, EMPTY_PROGRESS);
    return { items: new Set(history.attempts.filter((attempt) => attempt.correct).map((attempt) => attempt.itemId)).size, streak: replayed.streak.current };
  }, [history.attempts]);

  const visible = isAuthenticated && history.attempts.length > 0 && !dismissed;
  const closed = failure === "closed";

  const accept = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const response = await new ProgressService().mergeGuestHistory(guestUpload(history, getStreakCalendarDate(), history.weeklyGoalDays ?? undefined));
      dispatch(applyServerProgress({ response, sentAttemptIds: [], sentLessonIds: [], sentChallengeDates: [] }));
      dispatch(clearGuestHistory());
    } catch (error) {
      setFailure(axios.isAxiosError(error) && error.response?.status === 409 ? "closed" : "failed");
    } finally {
      setBusy(false);
    }
  };

  // Deleting the history cannot be undone, so it is confirmed first (SPEC 3.2).
  const decline = () =>
    Alert.alert(t("merge.discardTitle"), t("merge.discardBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("merge.discardConfirm"), style: "destructive", onPress: () => dispatch(clearGuestHistory()) },
    ]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setDismissed(true)}>
      <View style={styles.scrim}>
        <Surface level="raised" style={styles.card}>
          <AppText variant="cardTitle" accessibilityRole="header">
            {t("merge.title")}
          </AppText>
          <AppText color={palette.text.secondary}>{t("merge.body", { items: summary.items, streak: summary.streak })}</AppText>
          {failure ? <AppText color={palette.state.danger}>{t(failure === "closed" ? "merge.closed" : "merge.failed")}</AppText> : null}
          {/* A closed merge cannot succeed on this sign-in: Close keeps the history for the next one. */}
          <LipButton label={t(closed ? "common.close" : "merge.accept")} loading={busy} onPress={closed ? () => setDismissed(true) : () => void accept()} />
          <OutlineButton label={t("merge.decline")} disabled={busy} onPress={decline} />
        </Surface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: "center", padding: space.xl, backgroundColor: wash.scrim },
  card: { gap: space.lg },
});
