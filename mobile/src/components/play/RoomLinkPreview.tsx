import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { PLAY_ERRORS, type PlayError, type RoomPreview } from "@project/api-contract";
import { AppText } from "@/components/common/AppText/AppText";
import { LipButton } from "@/components/common/LipButton/LipButton";
import { TextButton } from "@/components/common/LipButton/TextButton";
import { Surface } from "@/components/common/Surface/Surface";
import { t } from "@/i18n/translate";
import { useAppDispatch } from "@/redux/hooks";
import { linkOpened } from "@/redux/play-slice";
import { playService } from "@/services/playSocket";
import { palette, space } from "@/theme/tokens";
import { playRequest } from "./playRequest";

type Preview = { status: "loading" } | { status: "ready"; room: RoomPreview } | { status: "refused"; error: PlayError | null };

/**
 * A room link that was opened (SPEC 7.6): the room's settings first, and the player joins only by
 * tapping, so a link fired by another app or web page never puts anyone into a room unasked.
 */
export function RoomLinkPreview({ code }: { code: string }) {
  const dispatch = useAppDispatch();
  const [preview, setPreview] = useState<Preview>({ status: "loading" });
  const [joining, setJoining] = useState(false);
  const dismiss = () => dispatch(linkOpened(null));

  useEffect(() => {
    let current = true;
    playService.peekRoom(code).then(
      (reply) => current && setPreview(reply.room ? { status: "ready", room: reply.room } : { status: "refused", error: reply.error && (PLAY_ERRORS as readonly string[]).includes(reply.error) ? reply.error : null }),
      () => current && setPreview({ status: "refused", error: null }),
    );
    return () => {
      current = false;
    };
  }, [code]);

  const join = async () => {
    setJoining(true);
    const reply = await playRequest(() => playService.joinRoom(code));
    setJoining(false);
    if (reply) dismiss();
  };

  return (
    <Surface style={styles.card}>
      <AppText variant="cardTitle">{t("play.roomLinkTitle", { code })}</AppText>
      {preview.status === "ready" ? (
        <AppText color={palette.text.secondary}>
          {[t(`map.track.${preview.room.track}`), t(`play.variant.${preview.room.variant}`), `${t("play.rounds")} ${preview.room.rounds}`, `${t("play.players")} ${preview.room.players}/${preview.room.maxPlayers}`].join(" · ")}
        </AppText>
      ) : null}
      {preview.status === "refused" ? <AppText color={palette.text.secondary}>{preview.error ? t(`play.error.${preview.error}`) : t("play.offline")}</AppText> : null}
      <View style={styles.actions}>
        <TextButton label={t("common.cancel")} onPress={dismiss} />
        {preview.status === "ready" ? <LipButton label={t("play.join")} loading={joining} onPress={() => void join()} style={styles.join} /> : null}
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: space.md },
  join: { flex: 1 },
});
