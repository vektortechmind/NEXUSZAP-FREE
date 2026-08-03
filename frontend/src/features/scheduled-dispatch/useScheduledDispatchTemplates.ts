import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/axios";
import type { ScheduledDispatchTemplate } from "./state";

type TemplateListResponse = { templates: ScheduledDispatchTemplate[] };

export function useScheduledDispatchTemplates(onError: () => void) {
  const [templates, setTemplates] = useState<ScheduledDispatchTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const loadTemplates = useCallback(async (notifyError = false, signal?: AbortSignal) => {
    setLoadingTemplates(true);
    try {
      const response = await api.get<TemplateListResponse>("/scheduled-dispatch-templates", { signal });
      if (signal?.aborted) return false;
      setTemplates(response.data.templates);
      setSelectedTemplateId((current) => current && response.data.templates.some((template) => template.id === current) ? current : "");
      return true;
    } catch (error) {
      if (signal?.aborted) return false;
      console.error(error);
      setTemplates([]);
      if (notifyError) onErrorRef.current();
      return false;
    } finally {
      if (!signal?.aborted) setLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => loadTemplates(false, controller.signal));
    return () => controller.abort();
  }, [loadTemplates]);

  return { templates, selectedTemplateId, setSelectedTemplateId, loadingTemplates, loadTemplates };
}
