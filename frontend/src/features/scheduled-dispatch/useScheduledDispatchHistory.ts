import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/axios";
import type { ScheduledDispatchHistoryItem } from "./state";

type DispatchListResponse = { dispatches: ScheduledDispatchHistoryItem[] };

export function useScheduledDispatchHistory(instanceId: string) {
  const [history, setHistory] = useState<ScheduledDispatchHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadHistory = useCallback(async (nextInstanceId: string, signal?: AbortSignal) => {
    if (!nextInstanceId) {
      if (signal?.aborted) return false;
      setHistory([]);
      setHistoryError(null);
      setLoadingHistory(false);
      return true;
    }

    setLoadingHistory(true);
    try {
      const response = await api.get<DispatchListResponse>("/scheduled-dispatches", { params: { instanceId: nextInstanceId }, signal });
      if (signal?.aborted) return false;
      setHistory(response.data.dispatches);
      setHistoryError(null);
      return true;
    } catch (error) {
      if (signal?.aborted) return false;
      console.error(error);
      setHistory([]);
      setHistoryError("Nao foi possivel carregar o historico de disparos.");
      return false;
    } finally {
      if (!signal?.aborted) setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => loadHistory(instanceId, controller.signal));
    return () => controller.abort();
  }, [instanceId, loadHistory]);

  return { history, loadingHistory, historyError, loadHistory };
}
