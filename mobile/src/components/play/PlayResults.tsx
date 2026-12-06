import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type { MatchEndEvent, MatchStartEvent } from "@project/api-contract";
import { AppText } from "@/components/common/AppText/AppText";
import { LipButton } from "@/components/common/LipButton/LipButton";
import { OutlineButton } from "@/components/common/LipButton/OutlineButton";
import { TextButton } from "@/components/common/LipButton/TextButton";
import { Screen } from "@/components/common/Screen/Screen";
import { Surface } from "@/components/common/Surface/Surface";
import { Mascot } from "@/components/mascot/Mascot";
import { SpeechBubble } from "@/components/mascot/SpeechBubble";
import { shareCard } from "@/components/share/shareCard";
import { t } from "@/i18n/translate";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { leavePlay, lobbyChanged, queueStatus } from "@/redux/play-slice";
import { playService } from "@/services/playSocket";
import { sound } from "@/theme/sounds";
import { palette, space } from "@/theme/tokens";
import { playRequest } from "./playRequest";
import { PlayPodium } from "./PlayPodium";
import { PlayStandings } from "./PlayStandings";
import { useInviteToDuel } from "./useInviteToDuel";

/**
 * The end of a game (SPEC 7.1, 7.6): the podium of a room, the full table, the rating change of a
 * ranked game and the XP; then the same game again, or back to the room or the Play tab.
 */
/** The game whose end was last heard: the results screen remounts when the learner switches tabs. */
let lastFinishedMatchId = "";

export function PlayResults({ match, end }: { match: MatchStartEvent; end: MatchEndEvent }) {
  useEffect(() => {
    if (end.matchId === lastFinishedMatchId) return;
    lastFinishedMatchId = end.matchId;
    sound.finish();
  }, [end.matchId]);
  const dispatch = useAppDispatch();
  const selfId = useAppSelector((state) => state.session.userId);
  const own = end.standings.find((standing) => standing.userId === selfId);
  const sharedFirst = end.standings.filter((standing) => standing.place === 1).length > 1;
  const headline = own?.place === 1 ? t(sharedFirst ? "play.draw" : "play.youWon") : t("play.place", { place: own?.place ?? end.standings.length });
  // SPEC 10.4: a win dances, a loss shrugs; a shared first place is neither, and cheers.
  const mascotState = own?.place === 1 ? (sharedFirst ? "cheer" : "victory") : "defeat";
  const signedChange = end.ratingChange === null ? null : `${end.ratingChange > 0 ? "+" : ""}${end.ratingChange}`;
  const lobby = useAppSelector((state) => state.play.lobby);
  const opponent = match.seats.find((seat) => seat.userId !== selfId && !seat.isGhost);
  const inviteToDuel = useInviteToDuel();
  /** Again in the same way: the queue for ranked and ghost games, the same friend for a friends duel. */
  const playAgain = async () => {
    dispatch(leavePlay());
    if (match.mode === "friend" && opponent) {
      inviteToDuel({ id: opponent.userId, username: opponent.username });
      return;
    }
    const reply = await playRequest(() => playService.joinQueue(match.track));
    if (reply) dispatch(queueStatus({ searching: true, waitedMs: 0, ghostOffered: false }));
  };
  const backToPlay = () => {
    if (lobby) playService.leaveRoom();
    dispatch(lobbyChanged(null));
    dispatch(leavePlay());
  };

  return (
    <Screen scrollable contentStyle={styles.content}>
      <View style={styles.mascot}>
        <Mascot state={mascotState} streakLength={0} mood={own?.place === 1 ? 1 : 0} />
      </View>
      <SpeechBubble state={mascotState} />
      <AppText variant="display" align="center" color={own?.place === 1 && !sharedFirst ? palette.brand.js : palette.text.primary}>
        {headline}
      </AppText>
      <Surface style={styles.summary}>
        <AppText variant="cardTitle" align="center">
          {t("play.score", { points: own?.points ?? 0 })}
        </AppText>
        <View style={styles.rewards}>
          {signedChange ? <AppText variant="bodyStrong" color={palette.brand.glow}>{t("play.ratingChange", { change: signedChange })}</AppText> : null}
          {end.xpEarned > 0 ? <AppText variant="bodyStrong" color={palette.state.success}>{t("play.xp", { xp: end.xpEarned })}</AppText> : null}
        </View>
      </Surface>
      {match.seats.length > 2 ? <PlayPodium standings={end.standings} seats={match.seats} /> : null}
      <AppText variant="label" color={palette.text.secondary}>
        {t("play.results")}
      </AppText>
      <PlayStandings standings={end.standings} seats={match.seats} selfId={selfId} />
      {match.mode === "room" ? (
        lobby ? <LipButton label={t("play.backToLobby")} onPress={() => dispatch(leavePlay())} /> : null
      ) : (
        <LipButton label={t("play.again")} onPress={() => void playAgain()} />
      )}
      <OutlineButton label={t("play.backToPlay")} onPress={backToPlay} />
      {own ? <TextButton label={t("summary.share")} onPress={() => void shareCard({ title: headline, subtitle: `${t(`play.mode.${match.mode}`)} · ${t("play.score", { points: own.points })}` }, t("play.shareResult", { mode: t(`play.mode.${match.mode}`), place: own.place, players: end.standings.length, points: own.points }))} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mascot: { width: "50%", alignSelf: "center" },
  content: { gap: space.xl, paddingTop: space.xxl },
  summary: { gap: space.md },
  rewards: { flexDirection: "row", justifyContent: "center", gap: space.xl },
});
