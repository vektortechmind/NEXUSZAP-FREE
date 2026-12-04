import { useDeferredValue, useMemo, useRef, useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { isAxiosError } from "axios";
import { useToast } from "../contexts/ToastContext";
import { Button } from "../components/ui/Button";
import { InlineAlert } from "../components/ui/InlineAlert";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { api } from "../lib/axios";
import { buildScheduledDispatchCampaignSummaries, HISTORY_PAGE_SIZE, sortScheduledDispatchHistory, type CampaignHistorySummary } from "../features/scheduled-dispatch/history";
import { formatScheduledDispatchDateTime, pruneScheduledDispatchSelectedGroupJids, resolveScheduledDispatchUploadContentType, SCHEDULED_DISPATCH_CONTENT_TYPE_LABELS, SCHEDULED_DISPATCH_DELIVERY_MODE_LABELS } from "../features/scheduled-dispatch/presentation";
import { resolveScheduledDispatchSubmitError } from "../features/scheduled-dispatch/submission";
import { ScheduledDispatchHistoryPagination } from "../features/scheduled-dispatch/ScheduledDispatchHistoryPagination";
import { ScheduledDispatchCampaignSummaries } from "../features/scheduled-dispatch/ScheduledDispatchCampaignSummaries";
import { ScheduledDispatchHistoryList } from "../features/scheduled-dispatch/ScheduledDispatchHistoryList";
import { ScheduledDispatchViewTabs } from "../features/scheduled-dispatch/ScheduledDispatchViewTabs";
import { ScheduledDispatchHistoryHeader } from "../features/scheduled-dispatch/ScheduledDispatchHistoryHeader";
import { ScheduledDispatchDestination } from "../features/scheduled-dispatch/ScheduledDispatchDestination";
import { ScheduledDispatchTemplates } from "../features/scheduled-dispatch/ScheduledDispatchTemplates";
import { ScheduledDispatchMedia } from "../features/scheduled-dispatch/ScheduledDispatchMedia";
import { ScheduledDispatchButtons } from "../features/scheduled-dispatch/ScheduledDispatchButtons";
import { ScheduledDispatchRhythm } from "../features/scheduled-dispatch/ScheduledDispatchRhythm";
import { ScheduledDispatchSchedule } from "../features/scheduled-dispatch/ScheduledDispatchSchedule";
import { ScheduledDispatchSummary } from "../features/scheduled-dispatch/ScheduledDispatchSummary";
import { ScheduledDispatchStepper, type ScheduledDispatchStep, type ScheduledDispatchStepId } from "../features/scheduled-dispatch/ScheduledDispatchStepper";
import { useScheduledDispatchInstances } from "../features/scheduled-dispatch/useScheduledDispatchInstances";
import { useScheduledDispatchGroups } from "../features/scheduled-dispatch/useScheduledDispatchGroups";
import { useScheduledDispatchHistory } from "../features/scheduled-dispatch/useScheduledDispatchHistory";
import { useScheduledDispatchTemplates } from "../features/scheduled-dispatch/useScheduledDispatchTemplates";
import {
  applyInstanceToDraft,
  applyTemplateToDraft,
  buildScheduledDispatchTemplatePayload,
  calculateScheduledDispatchPreview,
  createInitialScheduledDispatchDraft,
  filterScheduledDispatchGroups,
  isSafeMediaUrl,
  normalizeScheduledDispatchDelay,
  normalizeScheduledDispatchPauseEveryCount,
  normalizeScheduledDispatchButtons,
  normalizeScheduledDispatchPhones,
  resetScheduledDispatchDraftAfterSubmit,
  resolveScheduledDispatchDelayRange,
  resolveScheduledDispatchIso,
  type ScheduledDispatchDraft,
  type ScheduledDispatchGroup,
  type ScheduledDispatchHistoryItem,
  type ScheduledDispatchTemplate,
  validateScheduledDispatchDraft,
} from "../features/scheduled-dispatch/state";

type GroupSyncResponse = { synced: number; groups: ScheduledDispatchGroup[] };
type DispatchMutationResponse = { dispatch: ScheduledDispatchHistoryItem | null; dispatches: ScheduledDispatchHistoryItem[] };
type CancelCampaignResponse = {
  campaignId: string;
  cancelledCount: number;
  scheduledRemainingCount: number;
  processingCount: number;
  sentCount: number;
  failedCount: number;
  alreadyCancelledCount: number;
};
type UploadMediaResponse = { mediaId: string; fileName: string; mimeType: string; mediaUrl: string };
type ClearHistoryResponse = { deleted: number };
type TemplateMutationResponse = { template: ScheduledDispatchTemplate };

const selectClassName = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm transition-colors duration-200 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-emerald-400 dark:focus:ring-emerald-400/25";
const textareaClassName = `${selectClassName} min-h-32 resize-y`;

export function ScheduledDispatchPage() {
  const { addToast } = useToast();
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const summaryRef = useRef<HTMLElement | null>(null);
  const [activeView, setActiveView] = useState<"composer" | "history">("composer");
  const [activeStep, setActiveStep] = useState<ScheduledDispatchStepId>(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [draft, setDraft] = useState<ScheduledDispatchDraft>(() => createInitialScheduledDispatchDraft());
  const { instances, loadingInstances, instancesError } = useScheduledDispatchInstances(setDraft);
  const [groupSearch, setGroupSearch] = useState("");
  const deferredGroupSearch = useDeferredValue(groupSearch);
  const [syncingGroups, setSyncingGroups] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [lastCreatedIds, setLastCreatedIds] = useState<string[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancellingCampaignId, setCancellingCampaignId] = useState<string | null>(null);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [deletingTemplate, setDeletingTemplate] = useState(false);
  const { templates, selectedTemplateId, setSelectedTemplateId, loadingTemplates, loadTemplates } = useScheduledDispatchTemplates(() => addToast("Nao foi possivel carregar os templates.", "error"));
  const { groups, setGroups, loadingGroups, groupsError, setGroupsError } = useScheduledDispatchGroups(draft.instanceId, draft.targetType, setDraft);
  const { history, loadingHistory, historyError, loadHistory } = useScheduledDispatchHistory(draft.instanceId);

  const validation = useMemo(() => validateScheduledDispatchDraft(draft, { hasConnectedInstance: instances.length > 0 }), [draft, instances.length]);
  const visibleGroups = useMemo(() => filterScheduledDispatchGroups(groups, deferredGroupSearch), [deferredGroupSearch, groups]);
  const selectedGroupJidSet = useMemo(() => new Set(draft.groupJids), [draft.groupJids]);
  const selectedGroups = useMemo(() => groups.filter((group) => selectedGroupJidSet.has(group.jid)), [groups, selectedGroupJidSet]);
  const parsedPhones = useMemo(() => normalizeScheduledDispatchPhones(draft.phonesText), [draft.phonesText]);
  const destinationCount = draft.targetType === "number" ? parsedPhones.length : draft.groupJids.length;
  const activeDelayRange = draft.targetType === "number"
    ? resolveScheduledDispatchDelayRange({ fixedSeconds: draft.numberDelaySeconds, minSeconds: draft.numberDelayMinSeconds, maxSeconds: draft.numberDelayMaxSeconds })
    : resolveScheduledDispatchDelayRange({ fixedSeconds: draft.groupDelaySeconds, minSeconds: draft.groupDelayMinSeconds, maxSeconds: draft.groupDelayMaxSeconds });
  const activeDelayMinSeconds = Number.isNaN(activeDelayRange.minSeconds) ? 0 : activeDelayRange.minSeconds;
  const activeDelayMaxSeconds = Number.isNaN(activeDelayRange.maxSeconds) ? activeDelayMinSeconds : activeDelayRange.maxSeconds;
  const activeDelayLabel = activeDelayMinSeconds === activeDelayMaxSeconds ? `${activeDelayMinSeconds}s` : `${activeDelayMinSeconds}-${activeDelayMaxSeconds}s`;
  const pauseEveryCount = normalizeScheduledDispatchPauseEveryCount(draft.pauseEveryCount);
  const pauseDurationSeconds = normalizeScheduledDispatchDelay(draft.pauseDurationSeconds);
  const rhythmPreview = useMemo(() => calculateScheduledDispatchPreview({
    totalDestinations: destinationCount,
    baseScheduledAt: draft.deliveryMode === "scheduled" && !Number.isNaN(new Date(draft.scheduledAt).getTime()) ? new Date(draft.scheduledAt) : new Date(),
    delayMinSeconds: activeDelayMinSeconds,
    delayMaxSeconds: activeDelayMaxSeconds,
    pauseEveryCount: Number.isNaN(pauseEveryCount) ? 0 : pauseEveryCount,
    pauseDurationSeconds: Number.isNaN(pauseDurationSeconds) ? 0 : pauseDurationSeconds,
  }), [activeDelayMaxSeconds, activeDelayMinSeconds, destinationCount, draft.deliveryMode, draft.scheduledAt, pauseEveryCount, pauseDurationSeconds]);
  const mediaPreviewEnabled = draft.contentType !== "text" && isSafeMediaUrl(draft.mediaUrl);
  const hasUploadedMedia = draft.contentType !== "text" && Boolean(draft.mediaUrl.trim());
  const selectedTemplate = useMemo(() => templates.find((template) => template.id === selectedTemplateId) ?? null, [templates, selectedTemplateId]);
  const visibleHistory = useMemo(() => sortScheduledDispatchHistory(history), [history]);
  const campaignSummaries = useMemo(() => buildScheduledDispatchCampaignSummaries(visibleHistory), [visibleHistory]);
  const historyTotalPages = Math.max(1, Math.ceil(visibleHistory.length / HISTORY_PAGE_SIZE));
  const currentHistoryPage = Math.min(historyPage, historyTotalPages);
  const pagedHistory = useMemo(() => {
    const start = (currentHistoryPage - 1) * HISTORY_PAGE_SIZE;
    return visibleHistory.slice(start, start + HISTORY_PAGE_SIZE);
  }, [currentHistoryPage, visibleHistory]);

  const instanceName = instances.find((instance) => instance.id === draft.instanceId)?.name ?? "";
  const scheduledDate = new Date(draft.scheduledAt);
  const scheduledAtLabel = draft.deliveryMode === "scheduled" && !Number.isNaN(scheduledDate.getTime())
    ? formatScheduledDispatchDateTime(scheduledDate.toISOString())
    : "—";
  const finishLabel = rhythmPreview.estimatedMinFinishAt.getTime() === rhythmPreview.estimatedMaxFinishAt.getTime()
    ? formatScheduledDispatchDateTime(rhythmPreview.estimatedMaxFinishAt.toISOString())
    : `${formatScheduledDispatchDateTime(rhythmPreview.estimatedMinFinishAt.toISOString())} ate ${formatScheduledDispatchDateTime(rhythmPreview.estimatedMaxFinishAt.toISOString())}`;

  const steps: ScheduledDispatchStep[] = useMemo(() => [
    {
      id: 1,
      title: "Destino",
      description: "Instancia e quem recebe",
      complete: draft.instanceId !== "" && destinationCount > 0 && !validation.instanceId && !validation.phonesText && !validation.groupJids,
    },
    {
      id: 2,
      title: "Conteudo",
      description: "Mensagem, midia e botoes",
      complete: (draft.body.trim() !== "" || draft.mediaUrl.trim() !== "") && !validation.body && !validation.mediaUrl && !validation.buttons,
    },
    {
      id: 3,
      title: "Ritmo e agendamento",
      description: "Intervalo e quando enviar",
      complete: !validation.numberDelaySeconds && !validation.groupDelaySeconds && !validation.pauseEveryCount && !validation.pauseDurationSeconds && !validation.scheduledAt && (draft.deliveryMode === "immediate" || draft.scheduledAt.trim() !== ""),
    },
    {
      id: 4,
      title: "Revisao e envio",
      description: "Confira e confirme",
      complete: validation.canSubmit,
    },
  ], [draft, destinationCount, validation]);

  function goToStep(step: ScheduledDispatchStepId) {
    setActiveStep(step);
    if (step === 4) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      summaryRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
    }
  }

  async function handleSyncGroups() {
    if (!draft.instanceId) {
      addToast("Selecione uma instancia antes de sincronizar grupos.", "error");
      return;
    }

    setSyncingGroups(true);
    try {
      const res = await api.post<GroupSyncResponse>("/scheduled-dispatches/groups/sync", { instanceId: draft.instanceId });
      setGroups(res.data.groups);
      setGroupsError(null);
      setDraft((current) => ({ ...current, groupJids: pruneScheduledDispatchSelectedGroupJids(res.data.groups, current.groupJids) }));
      addToast(res.data.synced > 0 ? `${res.data.synced} grupo(s) sincronizado(s).` : "Nenhum grupo encontrado para esta instancia.", "success");
    } catch (err) {
      console.error(err);
      setGroupsError("Nao foi possivel sincronizar os grupos desta instancia.");
      addToast("Falha ao sincronizar grupos.", "error");
    } finally {
      setSyncingGroups(false);
    }
  }

  async function handleUploadMedia(file: File) {
    if (!draft.instanceId) {
      addToast("Selecione uma instancia antes de enviar a midia.", "error");
      return;
    }

    const uploadContentType = resolveScheduledDispatchUploadContentType(file);
    if (!uploadContentType) {
      addToast("Selecione uma imagem ou video valido.", "error");
      return;
    }

    setUploadingMedia(true);
    try {
      const form = new FormData();
      form.append("instanceId", draft.instanceId);
      form.append("contentType", uploadContentType);
      form.append("file", file);
      const res = await api.post<UploadMediaResponse>("/scheduled-dispatches/media", form);
      setDraft((current) => ({
        ...current,
        contentType: uploadContentType,
        mediaUrl: res.data.mediaUrl,
        mediaFileName: res.data.fileName,
      }));
      addToast("Midia enviada com sucesso.", "success");
    } catch (err) {
      console.error(err);
      addToast("Nao foi possivel enviar a midia.", "error");
    } finally {
      setUploadingMedia(false);
    }
  }

  function handleClearMedia() {
    setDraft((current) => ({
      ...current,
      contentType: "text",
      mediaUrl: "",
      mediaFileName: "",
    }));
  }

  function handleApplyTemplate() {
    if (!selectedTemplate) {
      addToast("Selecione um template para aplicar.", "error");
      return;
    }
    setDraft((current) => applyTemplateToDraft(current, selectedTemplate));
    setTemplateName(selectedTemplate.name);
    addToast("Template aplicado ao conteudo do disparo.", "success");
  }

  async function handleSaveTemplate(mode: "create" | "update") {
    const name = templateName.trim();
    if (!name) {
      addToast("Informe um nome para o template.", "error");
      return;
    }
    setSavingTemplate(true);
    try {
      const payload = buildScheduledDispatchTemplatePayload(draft, name);
      const res = mode === "update" && selectedTemplateId
        ? await api.patch<TemplateMutationResponse>(`/scheduled-dispatch-templates/${selectedTemplateId}`, payload)
        : await api.post<TemplateMutationResponse>("/scheduled-dispatch-templates", payload);
      await loadTemplates(true);
      setSelectedTemplateId(res.data.template.id);
      setTemplateName(res.data.template.name);
      addToast(mode === "update" ? "Template atualizado." : "Template salvo.", "success");
    } catch (err) {
      console.error(err);
      const data = isAxiosError(err) ? err.response?.data as { error?: string } | undefined : undefined;
      addToast(data?.error ?? "Nao foi possivel salvar o template.", "error");
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleDeleteTemplate() {
    if (!selectedTemplateId) {
      addToast("Selecione um template para excluir.", "error");
      return;
    }
    if (!window.confirm("Excluir este template? Disparos ja criados nao serao alterados.")) return;

    setDeletingTemplate(true);
    try {
      await api.delete(`/scheduled-dispatch-templates/${selectedTemplateId}`);
      setSelectedTemplateId("");
      setTemplateName("");
      await loadTemplates(true);
      addToast("Template excluido.", "success");
    } catch (err) {
      console.error(err);
      addToast("Nao foi possivel excluir o template.", "error");
    } finally {
      setDeletingTemplate(false);
    }
  }

  async function handleSubmit() {
    const currentValidation = validateScheduledDispatchDraft(draft, { hasConnectedInstance: instances.length > 0 });
    if (!currentValidation.canSubmit) {
      addToast("Revise os campos obrigatorios antes de salvar.", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await api.post<DispatchMutationResponse>("/scheduled-dispatches", {
        instanceId: draft.instanceId,
        targetType: draft.targetType,
        phones: draft.targetType === "number" ? normalizeScheduledDispatchPhones(draft.phonesText) : null,
        groupJids: draft.targetType === "group" ? draft.groupJids : null,
        numberDelaySeconds: draft.targetType === "number" ? normalizeScheduledDispatchDelay(draft.numberDelayMinSeconds) : null,
        numberDelayMinSeconds: draft.targetType === "number" ? normalizeScheduledDispatchDelay(draft.numberDelayMinSeconds) : null,
        numberDelayMaxSeconds: draft.targetType === "number" ? normalizeScheduledDispatchDelay(draft.numberDelayMaxSeconds) : null,
        groupDelaySeconds: draft.targetType === "group" ? normalizeScheduledDispatchDelay(draft.groupDelayMinSeconds) : null,
        groupDelayMinSeconds: draft.targetType === "group" ? normalizeScheduledDispatchDelay(draft.groupDelayMinSeconds) : null,
        groupDelayMaxSeconds: draft.targetType === "group" ? normalizeScheduledDispatchDelay(draft.groupDelayMaxSeconds) : null,
        pauseEveryCount: normalizeScheduledDispatchPauseEveryCount(draft.pauseEveryCount),
        pauseDurationSeconds: normalizeScheduledDispatchDelay(draft.pauseDurationSeconds),
        contentType: draft.contentType,
        body: draft.body.trim() || null,
        mediaUrl: draft.contentType === "text" ? null : draft.mediaUrl.trim(),
        buttons: normalizeScheduledDispatchButtons(draft.buttons),
        deliveryMode: draft.deliveryMode,
        scheduledAt: draft.deliveryMode === "scheduled" ? resolveScheduledDispatchIso(draft) : null,
      });
      setLastCreatedIds(res.data.dispatches.map((dispatch) => dispatch.id));
      setDraft((current) => resetScheduledDispatchDraftAfterSubmit(current));
      setHistoryPage(1);
      setActiveStep(1);
      try {
        await loadHistory(draft.instanceId);
      } catch (historyError) {
        console.error(historyError);
        addToast("Disparo salvo, mas nao foi possivel atualizar o historico agora.", "error");
      }
      addToast(
        draft.deliveryMode === "immediate"
          ? `${res.data.dispatches.length} envio(s) imediato(s) colocado(s) na fila.`
          : `${res.data.dispatches.length} disparo(s) agendado(s) salvo(s) com sucesso.`,
        "success"
      );
    } catch (err) {
      console.error(err);
      addToast(resolveScheduledDispatchSubmitError(err), "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel(dispatchId: string) {
    setCancellingId(dispatchId);
    try {
      await api.post<DispatchMutationResponse>(`/scheduled-dispatches/${dispatchId}/cancel`);
      setHistoryPage(1);
      await loadHistory(draft.instanceId);
      addToast("Disparo cancelado.", "success");
    } catch (err) {
      console.error(err);
      addToast("Nao foi possivel cancelar o disparo.", "error");
    } finally {
      setCancellingId(null);
    }
  }

  async function handleCancelCampaign(summary: CampaignHistorySummary) {
    if (summary.scheduled <= 0) return;
    if (!window.confirm("Cancelar todos os disparos pendentes desta campanha?")) {
      return;
    }

    setCancellingCampaignId(summary.campaignId);
    try {
      const res = await api.post<CancelCampaignResponse>(`/scheduled-dispatches/campaigns/${summary.campaignId}/cancel`);
      setHistoryPage(1);
      await loadHistory(draft.instanceId);
      addToast(`${res.data.cancelledCount} disparo(s) pendente(s) cancelado(s).`, "success");
    } catch (err) {
      console.error(err);
      addToast("Nao foi possivel cancelar a campanha.", "error");
    } finally {
      setCancellingCampaignId(null);
    }
  }

  async function handleClearHistory() {
    if (!draft.instanceId) {
      addToast("Selecione uma instancia antes de limpar o historico.", "error");
      return;
    }

    if (!window.confirm("Remover do historico apenas envios finalizados, com falha ou cancelados?")) {
      return;
    }

    setClearingHistory(true);
    try {
      const res = await api.delete<ClearHistoryResponse>("/scheduled-dispatches/history", { params: { instanceId: draft.instanceId } });
      setHistoryPage(1);
      await loadHistory(draft.instanceId);
      addToast(res.data.deleted > 0 ? `${res.data.deleted} item(ns) removido(s) do historico.` : "Nenhum item terminal para remover.", "success");
    } catch (err) {
      console.error(err);
      addToast("Nao foi possivel limpar o historico.", "error");
    } finally {
      setClearingHistory(false);
    }
  }

  const stepNavLabels: Record<ScheduledDispatchStepId, string> = {
    1: "Continuar para conteudo",
    2: "Continuar para ritmo e agendamento",
    3: "Ir para revisao",
    4: "",
  };

  return (
    <section className="space-y-4">
      <PageHeader
        eyebrow="Operacao"
        title="Disparos agendados"
        description="Dispare para numeros ou grupos, com midia local e envio agora ou agendado."
      />

      <ScheduledDispatchViewTabs activeView={activeView} onChange={setActiveView} />

      {activeView === "composer" ? (
        <>
          <ScheduledDispatchStepper steps={steps} activeStep={activeStep} onStepChange={goToStep} />

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-4">
              {activeStep === 1 ? (
                <Panel className="p-4 sm:p-5">
                  <ScheduledDispatchDestination
                    draft={draft}
                    setDraft={setDraft}
                    validation={validation}
                    instances={instances}
                    loadingInstances={loadingInstances}
                    instancesError={instancesError}
                    groups={groups}
                    visibleGroups={visibleGroups}
                    selectedGroupJidSet={selectedGroupJidSet}
                    loadingGroups={loadingGroups}
                    groupsError={groupsError}
                    groupSearch={groupSearch}
                    parsedPhoneCount={parsedPhones.length}
                    selectClassName={selectClassName}
                    textareaClassName={textareaClassName}
                    onInstanceChange={(instanceId) => {
                      setHistoryPage(1);
                      setDraft((current) => applyInstanceToDraft(current, instanceId));
                    }}
                    onGroupSearchChange={setGroupSearch}
                    onSyncGroups={() => void handleSyncGroups()}
                    syncingGroups={syncingGroups}
                  />
                </Panel>
              ) : null}

              {activeStep === 2 ? (
                <Panel className="p-4 sm:p-5">
                  <div className="space-y-4">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">Conteudo</h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Defina mensagem, midia e botoes.</p>
                    </div>

                    <ScheduledDispatchTemplates
                      templates={templates}
                      selectedTemplateId={selectedTemplateId}
                      templateName={templateName}
                      loading={loadingTemplates}
                      saving={savingTemplate}
                      deleting={deletingTemplate}
                      selectClassName={selectClassName}
                      onSelect={(templateId) => {
                        const template = templates.find((item) => item.id === templateId) ?? null;
                        setSelectedTemplateId(templateId);
                        setTemplateName(template?.name ?? "");
                      }}
                      onTemplateNameChange={setTemplateName}
                      onRefresh={() => void loadTemplates(true)}
                      onApply={handleApplyTemplate}
                      onSave={(mode) => void handleSaveTemplate(mode)}
                      onDelete={() => void handleDeleteTemplate()}
                    />
                    <ScheduledDispatchMedia
                      draft={draft}
                      setDraft={setDraft}
                      validation={validation}
                      mediaInputRef={mediaInputRef}
                      uploading={uploadingMedia}
                      hasUploadedMedia={hasUploadedMedia}
                      mediaPreviewEnabled={mediaPreviewEnabled}
                      textareaClassName={textareaClassName}
                      onUpload={(file) => void handleUploadMedia(file)}
                      onClear={handleClearMedia}
                    />
                    <ScheduledDispatchButtons draft={draft} setDraft={setDraft} validation={validation} />
                  </div>
                </Panel>
              ) : null}

              {activeStep === 3 ? (
                <Panel className="p-4 sm:p-5">
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">Ritmo e agendamento</h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Configure intervalo entre destinos, pausas automaticas e quando enviar.</p>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Quando enviar</h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Envie agora ou escolha data e hora.</p>
                      </div>
                      <ScheduledDispatchSchedule
                        draft={draft}
                        setDraft={setDraft}
                        validation={validation}
                        deliveryModeLabels={SCHEDULED_DISPATCH_DELIVERY_MODE_LABELS}
                        selectClassName={selectClassName}
                      />
                    </div>

                    <ScheduledDispatchRhythm draft={draft} setDraft={setDraft} validation={validation} preview={rhythmPreview} delayLabel={activeDelayLabel} formatDateTime={formatScheduledDispatchDateTime} />
                  </div>
                </Panel>
              ) : null}

              {activeStep === 4 ? (
                <Panel className="p-4 sm:p-5">
                  <div className="space-y-4">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">Revisao</h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Confira cada etapa antes de confirmar o envio no resumo.</p>
                    </div>
                    <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                      {steps.map((step) => (
                        <li key={step.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                          {step.complete ? (
                            <CheckCircle2 size={20} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Etapa completa" />
                          ) : (
                            <Circle size={20} className="shrink-0 text-slate-300 dark:text-slate-600" aria-label="Etapa pendente" />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {step.id}. {step.title}
                            </span>
                            <span className="block text-xs text-slate-500 dark:text-slate-400">
                              {step.complete ? "Completo" : "Pendente — revise os campos desta etapa."}
                            </span>
                          </span>
                          <Button variant="ghost" size="sm" onClick={() => goToStep(step.id)}>
                            Editar
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </Panel>
              ) : null}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                {activeStep > 1 ? (
                  <Button variant="secondary" onClick={() => goToStep((activeStep - 1) as ScheduledDispatchStepId)}>
                    Voltar
                  </Button>
                ) : (
                  <span aria-hidden="true" />
                )}
                {activeStep < 4 ? (
                  <Button onClick={() => goToStep((activeStep + 1) as ScheduledDispatchStepId)}>
                    {stepNavLabels[activeStep]}
                  </Button>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Confirme o envio no resumo.
                  </p>
                )}
              </div>
            </div>

            <aside ref={summaryRef} aria-label="Resumo do disparo" className="min-w-0 xl:sticky xl:top-6">
              <Panel className="p-4 sm:p-5">
                <div className="mb-4">
                  <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">Revisao e envio</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    O resumo acompanha o preenchimento. Confira e confirme.
                  </p>
                </div>
                <ScheduledDispatchSummary
                  draft={draft}
                  validation={validation}
                  instanceName={instanceName}
                  selectedGroupCount={selectedGroups.length}
                  lastCreatedIds={lastCreatedIds}
                  destinationCount={destinationCount}
                  delayLabel={activeDelayLabel}
                  pauseCount={rhythmPreview.estimatedPauseCount}
                  contentTypeLabel={draft.contentType === "text" ? "Sem midia" : SCHEDULED_DISPATCH_CONTENT_TYPE_LABELS[draft.contentType]}
                  deliveryModeLabels={SCHEDULED_DISPATCH_DELIVERY_MODE_LABELS}
                  scheduledAtLabel={scheduledAtLabel}
                  finishLabel={finishLabel}
                  saving={saving}
                  uploading={uploadingMedia}
                  onSubmit={() => void handleSubmit()}
                />
              </Panel>
            </aside>
          </div>
        </>
      ) : null}

      {activeView === "history" ? (
        <Panel className="p-4 sm:p-5">
          <div className="space-y-4">
            <ScheduledDispatchHistoryHeader hasInstance={Boolean(draft.instanceId)} loading={loadingHistory} clearing={clearingHistory} onRefresh={() => { setHistoryPage(1); void loadHistory(draft.instanceId); }} onClear={() => void handleClearHistory()} />

            {historyError ? <InlineAlert tone="danger">{historyError}</InlineAlert> : null}
            {loadingHistory ? <InlineAlert tone="info">Carregando historico dos disparos...</InlineAlert> : null}
            {!loadingHistory && !historyError && visibleHistory.length === 0 ? (
              <InlineAlert tone="info">Nenhum disparo encontrado para a instancia selecionada.</InlineAlert>
            ) : null}

            <ScheduledDispatchCampaignSummaries summaries={campaignSummaries} cancellingCampaignId={cancellingCampaignId} onCancelCampaign={(summary) => void handleCancelCampaign(summary)} />

            <ScheduledDispatchHistoryList dispatches={pagedHistory} cancellingId={cancellingId} onCancel={(id) => void handleCancel(id)} />

            {visibleHistory.length > HISTORY_PAGE_SIZE ? <ScheduledDispatchHistoryPagination
              currentPage={currentHistoryPage}
              totalPages={historyTotalPages}
              totalItems={visibleHistory.length}
              onPreviousPage={() => setHistoryPage((current) => Math.max(1, current - 1))}
              onNextPage={() => setHistoryPage((current) => Math.min(historyTotalPages, current + 1))}
            /> : null}
          </div>
        </Panel>
      ) : null}
    </section>
  );
}
