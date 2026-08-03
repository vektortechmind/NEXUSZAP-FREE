import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { api } from "../../lib/axios";
import type { InstanceStatus } from "../instances/types";
import { applyInstanceToDraft, type ScheduledDispatchDraft } from "./state";

type InstanceOption = { id: string; name: string };

export function useScheduledDispatchInstances(setDraft: Dispatch<SetStateAction<ScheduledDispatchDraft>>) {
  const [instances, setInstances] = useState<InstanceOption[]>([]);
  const [loadingInstances, setLoadingInstances] = useState(true);
  const [instancesError, setInstancesError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    async function loadInstances() {
      if (ignore) return;
      setLoadingInstances(true);
      try {
        const response = await api.get<InstanceStatus[]>("/agent/instances");
        if (ignore) return;
        const nextInstances: InstanceOption[] = [];
        for (const instance of response.data) if (instance.status === "CONNECTED") nextInstances.push({ id: instance.id, name: instance.name });
        setInstances(nextInstances);
        setInstancesError(null);
        setDraft((current) => current.instanceId && nextInstances.some((instance) => instance.id === current.instanceId) ? current : applyInstanceToDraft(current, nextInstances[0]?.id ?? ""));
      } catch (error) {
        console.error(error);
        if (!ignore) setInstancesError("Nao foi possivel carregar as instancias.");
      } finally {
        if (!ignore) setLoadingInstances(false);
      }
    }
    void loadInstances();
    return () => { ignore = true; };
  }, [setDraft]);

  return { instances, loadingInstances, instancesError };
}
