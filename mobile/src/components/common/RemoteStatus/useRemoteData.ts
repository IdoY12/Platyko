import axios from "axios";
import { useCallback, useRef, useState } from "react";
import { logError } from "@/utils/logger";

export type RemoteState<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "notFound" } | { status: "failed" };

/** 404 and 403 mean "not there or not allowed to see it"; anything else (no network, 5xx, timeout) is a failure worth retrying. */
export function failureStatus(error: unknown): "notFound" | "failed" {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  return status === 404 || status === 403 ? "notFound" : "failed";
}

/**
 * Loads one resource and tracks loading / ready / notFound / failed. Calling `reload` again keeps
 * what is already shown, and a response that arrives after a newer request started is ignored.
 */
export function useRemoteData<T>(load: () => Promise<T>, logLabel: string): { state: RemoteState<T>; reload: () => void } {
  const [state, setState] = useState<RemoteState<T>>({ status: "loading" });
  const newestRequest = useRef(0);
  const reload = useCallback(() => {
    const request = ++newestRequest.current;
    setState((current) => (current.status === "ready" ? current : { status: "loading" }));
    load().then(
      (data) => { if (request === newestRequest.current) setState({ status: "ready", data }); },
      (error: unknown) => {
        if (request !== newestRequest.current) return;
        logError("[LOAD]", error, { phase: logLabel });
        setState((current) => (current.status === "ready" ? current : { status: failureStatus(error) }));
      },
    );
  }, [load, logLabel]);
  return { state, reload };
}
