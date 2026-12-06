import { useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import type { LeagueResponse } from "@project/api-contract";
import { useRemoteData, type RemoteState } from "@/components/common/RemoteStatus/useRemoteData";
import { useAppSelector } from "@/redux/hooks";
import LeagueService from "@/services/auth-aware/LeagueService";
import { getStreakCalendarDate } from "@/utils/streakCalendar";

const loadLeague = () => new LeagueService().getCurrent(getStreakCalendarDate());

/** The learner's league this week, reloaded whenever the screen showing it comes into focus; `league` is null for a guest (nothing to load) or until it loaded. */
export function useLeague(): { league: LeagueResponse | null; status: RemoteState<LeagueResponse>["status"]; reload: () => void } {
  const isAuthenticated = useAppSelector((state) => state.session.isAuthenticated);
  const { state, reload: reloadLeague } = useRemoteData(loadLeague, "load-league");
  const reload = useCallback(() => { if (isAuthenticated) reloadLeague(); }, [isAuthenticated, reloadLeague]);
  useFocusEffect(reload);
  return { league: isAuthenticated && state.status === "ready" ? state.data : null, status: isAuthenticated ? state.status : "ready", reload };
}
