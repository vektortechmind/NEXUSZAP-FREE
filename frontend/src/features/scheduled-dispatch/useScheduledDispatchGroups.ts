import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { api } from "../../lib/axios";
import { pruneScheduledDispatchSelectedGroupJids } from "./presentation";
import type { ScheduledDispatchDraft, ScheduledDispatchGroup, ScheduledDispatchTargetType } from "./state";

type GroupListResponse = { groups: ScheduledDispatchGroup[] };

export function useScheduledDispatchGroups(
  instanceId: string,
  targetType: ScheduledDispatchTargetType,
  setDraft: Dispatch<SetStateAction<ScheduledDispatchDraft>>,
) {
  const [groups, setGroups] = useState<ScheduledDispatchGroup[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupsError, setGroupsError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    async function loadGroups() {
      if (targetType !== "group" || !instanceId) {
        if (ignore) return;
        setGroups([]);
        setGroupsError(null);
        setLoadingGroups(false);
        return;
      }

      await Promise.resolve();
      if (ignore) return;
      setLoadingGroups(true);
      try {
        const response = await api.get<GroupListResponse>("/scheduled-dispatches/groups", { params: { instanceId } });
        if (ignore) return;
        setGroups(response.data.groups);
        setGroupsError(null);
        setDraft((current) => ({
          ...current,
          groupJids: pruneScheduledDispatchSelectedGroupJids(response.data.groups, current.groupJids),
        }));
      } catch (error) {
        console.error(error);
        if (ignore) return;
        setGroups([]);
        setGroupsError("Nao foi possivel carregar os grupos desta instancia.");
      } finally {
        if (!ignore) setLoadingGroups(false);
      }
    }

    void loadGroups();
    return () => {
      ignore = true;
    };
  }, [instanceId, setDraft, targetType]);

  return { groups, setGroups, loadingGroups, groupsError, setGroupsError };
}
