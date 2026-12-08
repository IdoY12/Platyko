import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { dailyChallengeDate, JUMP_TEST_LENGTH, jumpTestPassMark, jumpTestTrack, nextLessonId, revisionChoice, summaryLessonId } from "@project/learning-logic";
import { AppText } from "@/components/common/AppText/AppText";
import { contentAlign } from "@/components/common/AppText/ContentText";
import { LipButton } from "@/components/common/LipButton/LipButton";
import { OutlineButton } from "@/components/common/LipButton/OutlineButton";
import { Screen } from "@/components/common/Screen/Screen";
import { Surface } from "@/components/common/Surface/Surface";
import { Mascot } from "@/components/mascot/Mascot";
import { SpeechBubble } from "@/components/mascot/SpeechBubble";
import { DailyChallengeGrid } from "./DailyChallengeGrid";
import { useAppSelector } from "@/redux/hooks";
import { learnerProgressOf } from "@/redux/learning-selectors";
import { t } from "@/i18n/translate";
import { sound } from "@/theme/sounds";
import { duration, palette, space } from "@/theme/tokens";
import type { RootStackParamList } from "@/types/rootNavigation.types";

type Props = NativeStackScreenProps<RootStackParamList, "LessonSummary">;

function Stat({ label, value, colour }: { label: string; value: string; colour: string }) {
  return (
    <Surface style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="number" align="ltr" color={colour} style={styles.statValue}>
        {value}
      </AppText>
      <AppText variant="label" color={palette.text.secondary}>
        {label}
      </AppText>
    </Surface>
  );
}

/** The end of a lesson (SPEC 2.3): the mascot releases the XP from its cheeks, then real accuracy, XP and streak. */
export function LessonSummaryScreen({ route, navigation }: Props) {
  const { lessonId, accuracy, xpEarned, flawless, concepts, jumpPassed = false, challengeGrid } = route.params;
  const jumpTrack = jumpTestTrack(lessonId);
  const isChallenge = dailyChallengeDate(lessonId) !== null;
  const isRevision = revisionChoice(lessonId) !== null;
  const map = useAppSelector((state) => state.learning.map);
  const progress = useAppSelector((state) => state.learning.progress);
  const resume = useAppSelector((state) => state.learning.resume);
  const next = map ? nextLessonId(map.units, learnerProgressOf(progress, resume)) : null;
  useEffect(() => sound.finish(), []);
  // SPEC 9.2: `glow` marks a way forward on the map: a unit finished or a jump test passed.
  const unitFinished = map?.units.some((unit) => lessonId === summaryLessonId(unit.unit)) ?? false;
  const mascotState = jumpTrack ? (jumpPassed ? "glow" : "comfort") : unitFinished ? "glow" : "cheer";
  const conceptTitles = concepts.map((concept) => map?.units.flatMap((unit) => unit.lessons).find((lesson) => lesson.concept === concept)?.title ?? concept);

  return (
    <Screen ambient scrollable contentStyle={styles.content}>
      <View style={styles.mascot}>
        <Mascot state={mascotState} />
      </View>
      <SpeechBubble state={mascotState} />
      <Animated.View entering={FadeInUp.delay(duration.emphasis).duration(duration.transition)} style={styles.body}>
        <AppText variant="screenTitle" align="center" accessibilityRole="header">
          {jumpTrack ? (jumpPassed ? t("summary.jumpPassedTitle", { track: t(`map.track.${jumpTrack}`) }) : t("summary.jumpFailedTitle")) : isChallenge ? t("summary.dailyTitle") : isRevision ? t("summary.revisionTitle") : t("summary.title")}
        </AppText>
        {challengeGrid ? <DailyChallengeGrid grid={challengeGrid} date={dailyChallengeDate(lessonId) ?? undefined} /> : null}
        {jumpTrack ? (
          <AppText align="center" color={palette.text.secondary}>
            {jumpPassed ? t("summary.jumpPassedBody") : t("summary.jumpFailedBody", { pass: jumpTestPassMark(JUMP_TEST_LENGTH), count: JUMP_TEST_LENGTH })}
          </AppText>
        ) : null}
        {flawless && !jumpTrack && !isChallenge ? (
          <AppText variant="bodyStrong" align="center" color={palette.brand.glow}>
            {t("summary.flawless")}
          </AppText>
        ) : null}
        <View style={styles.stats}>
          <Stat label={t("summary.accuracy")} value={`${accuracy}%`} colour={palette.state.success} />
          {/* A test pays no XP and keeps no streak: its score is the whole result. */}
          {jumpTrack ? null : (
            <>
              <Stat label={t("summary.xp")} value={`+${xpEarned}`} colour={palette.brand.js} />
              <Stat label={t("summary.streak")} value={String(progress.streak.current)} colour={palette.brand.primary} />
            </>
          )}
        </View>
        {conceptTitles.length > 0 && !jumpTrack && !isChallenge ? (
          <Surface style={styles.concepts}>
            <AppText variant="label" color={palette.text.secondary}>
              {t("summary.concepts")}
            </AppText>
            {conceptTitles.map((title) => (
              <AppText key={title} variant="bodyStrong" align={contentAlign(title)}>
                {title}
              </AppText>
            ))}
          </Surface>
        ) : null}
        {next && !jumpTrack && !isChallenge && !isRevision ? <LipButton label={t("summary.nextLesson")} onPress={() => navigation.replace("LessonPlayer", { lessonId: next })} /> : null}
        <OutlineButton label={t("summary.backToMap")} onPress={() => navigation.goBack()} />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.xl },
  mascot: { width: "70%", alignSelf: "center" },
  body: { gap: space.lg },
  stats: { flexDirection: "row", gap: space.sm },
  stat: { flex: 1, alignItems: "center", gap: space.xs, padding: space.md },
  statValue: { fontSize: 22, lineHeight: 28 },
  concepts: { gap: space.sm },
});
