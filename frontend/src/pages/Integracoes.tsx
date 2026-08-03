import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/axios";
import { Skeleton } from "../components/ui/Skeleton";
import { useToast } from "../contexts/ToastContext";
import type { IntegrationDashboardResponse } from "../features/dashboard/integrationDashboard";
import {
  EMPTY_INTEGRATION_CREDENTIALS_WORKSPACE,
  getIssuableCredentialInstances,
  type IntegrationCredentialDetail,
  type IntegrationCredentialsWorkspace,
} from "../features/integrations/credentials";
import { IntegrationWorkspacePage } from "../features/integrations/IntegrationWorkspacePage";
import { EMPTY_INTEGRATIONS } from "../features/integrations/workspace";
import {
  EMPTY_WEBHOOK_ENDPOINTS_WORKSPACE,
  type WebhookEndpoint,
  type WebhookActivityItem,
  type WebhookActivityResponse,
  type WebhookEndpointStatus,
  type WebhookEndpointsWorkspace,
  type WebhookSourceType,
} from "../features/integrations/webhooks";

type WebhookDraft = {
  name: string;
  instanceId: string;
  status: WebhookEndpointStatus;
  sourceType: WebhookSourceType;
};

const EMPTY_WEBHOOK_DRAFT: WebhookDraft = {
  name: "",
  instanceId: "",
  status: "ACTIVE",
  sourceType: "generic",
};

function IntegracoesSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-24" />
      <div className="grid gap-4 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-44" />)}
      </div>
      <Skeleton className="h-[34rem]" />
    </div>
  );
}

export function Integracoes() {
  const [overview, setOverview] = useState<IntegrationDashboardResponse | null>(null);
  const [credentialsWorkspace, setCredentialsWorkspace] = useState<IntegrationCredentialsWorkspace>(EMPTY_INTEGRATION_CREDENTIALS_WORKSPACE);
  const [webhooksWorkspace, setWebhooksWorkspace] = useState<WebhookEndpointsWorkspace>(EMPTY_WEBHOOK_ENDPOINTS_WORKSPACE);
  const [expandedCredentialInstanceId, setExpandedCredentialInstanceId] = useState<string | null>(null);
  const [expandedWebhookId, setExpandedWebhookId] = useState<string | null>(null);
  const [credentialDetail, setCredentialDetail] = useState<IntegrationCredentialDetail | null>(null);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueModalInstanceId, setIssueModalInstanceId] = useState<string | null>(null);
  const [webhookModalOpen, setWebhookModalOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookEndpoint | null>(null);
  const [webhookDraft, setWebhookDraft] = useState<WebhookDraft>(EMPTY_WEBHOOK_DRAFT);
  const [expandedWebhookTemplateKey, setExpandedWebhookTemplateKey] = useState<string | null>(null);
  const [webhookTemplateDraft, setWebhookTemplateDraft] = useState("");
  const [webhookActivity, setWebhookActivity] = useState<Record<string, WebhookActivityItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [credentialsLoading, setCredentialsLoading] = useState(true);
  const [webhooksLoading, setWebhooksLoading] = useState(true);
  const [credentialDetailLoading, setCredentialDetailLoading] = useState(false);
  const [credentialActionLoading, setCredentialActionLoading] = useState<"issue" | "rotate" | null>(null);
  const [webhookActionLoading, setWebhookActionLoading] = useState<string | null>(null);
  const [webhookActivityLoading, setWebhookActivityLoading] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { addToast } = useToast();

  const loadOverview = useCallback(async () => {
    try {
      const response = await api.get<IntegrationDashboardResponse>("/dashboard/integrations");
      setOverview(response.data);
      return true;
    } catch {
      addToast("Erro ao carregar área de integrações", "error");
      return false;
    }
  }, [addToast]);

  const loadCredentialDetail = useCallback(async (instanceId: string) => {
    setCredentialDetailLoading(true);
    try {
      const response = await api.get<IntegrationCredentialDetail>(`/dashboard/integrations/credentials/${instanceId}`);
      setCredentialDetail(response.data);
      return true;
    } catch {
      addToast("Erro ao carregar credenciais da instância", "error");
      setCredentialDetail(null);
      return false;
    } finally {
      setCredentialDetailLoading(false);
    }
  }, [addToast]);

  const loadCredentialsWorkspace = useCallback(async (preferredInstanceId?: string | null) => {
    setCredentialsLoading(true);
    try {
      const response = await api.get<IntegrationCredentialsWorkspace>("/dashboard/integrations/credentials");
      setCredentialsWorkspace(response.data);

      setExpandedCredentialInstanceId((current) => {
        const target = preferredInstanceId ?? current;
        if (!target) return null;
        return response.data.instances.some((item) => item.instanceId === target) ? target : null;
      });

      setIssueModalInstanceId((current) => {
        const target = preferredInstanceId ?? current;
        const issuable = getIssuableCredentialInstances(response.data);
        if (target && issuable.some((item) => item.instanceId === target)) return target;
        return issuable[0]?.instanceId ?? null;
      });

      return true;
    } catch {
      addToast("Erro ao carregar workspace de credenciais", "error");
      setCredentialsWorkspace(EMPTY_INTEGRATION_CREDENTIALS_WORKSPACE);
      setExpandedCredentialInstanceId(null);
      setIssueModalInstanceId(null);
      setCredentialDetail(null);
      return false;
    } finally {
      setCredentialsLoading(false);
    }
  }, [addToast]);

  const loadWebhooksWorkspace = useCallback(async (preferredWebhookId?: string | null) => {
    setWebhooksLoading(true);
    try {
      const response = await api.get<WebhookEndpointsWorkspace>("/webhook-endpoints");
      setWebhooksWorkspace(response.data);
      setExpandedWebhookId((current) => {
        const target = preferredWebhookId ?? current;
        if (!target) return null;
        return response.data.webhooks.some((item) => item.id === target) ? target : null;
      });
      setExpandedWebhookTemplateKey((current) => {
        if (!current) return null;
        const [webhookId, eventSlug] = current.split(":");
        const webhook = response.data.webhooks.find((item) => item.id === webhookId);
        return webhook?.eventSettings.some((item) => item.eventSlug === eventSlug) ? current : null;
      });
      setWebhookActivity((current) => Object.fromEntries(
        Object.entries(current).filter(([webhookId]) => response.data.webhooks.some((item) => item.id === webhookId)),
      ));
      return true;
    } catch {
      addToast("Erro ao carregar webhooks", "error");
      setWebhooksWorkspace(EMPTY_WEBHOOK_ENDPOINTS_WORKSPACE);
      setExpandedWebhookId(null);
      setExpandedWebhookTemplateKey(null);
      setWebhookActivity({});
      return false;
    } finally {
      setWebhooksLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    let active = true;
    const loadInitialData = async () => {
      const [overviewLoaded, credentialsLoaded, webhooksLoaded] = await Promise.all([
        loadOverview(),
        loadCredentialsWorkspace(),
        loadWebhooksWorkspace(),
      ]);
      if (!active) return;
      if (!overviewLoaded) {
        setOverview(EMPTY_INTEGRATIONS);
      }
      if (!credentialsLoaded) {
        setCredentialsWorkspace(EMPTY_INTEGRATION_CREDENTIALS_WORKSPACE);
      }
      if (!webhooksLoaded) {
        setWebhooksWorkspace(EMPTY_WEBHOOK_ENDPOINTS_WORKSPACE);
      }
      setLoading(false);
    };
    void loadInitialData();
    return () => {
      active = false;
    };
  }, [loadCredentialsWorkspace, loadOverview, loadWebhooksWorkspace]);

  const refreshOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const [overviewLoaded] = await Promise.all([
        loadOverview(),
        loadCredentialsWorkspace(expandedCredentialInstanceId),
        loadWebhooksWorkspace(expandedWebhookId),
      ]);
      if (expandedCredentialInstanceId) {
        await loadCredentialDetail(expandedCredentialInstanceId);
      }
      if (overviewLoaded) addToast("Visão operacional atualizada", "success");
    } finally {
      setRefreshing(false);
    }
  }, [addToast, expandedCredentialInstanceId, expandedWebhookId, loadCredentialDetail, loadCredentialsWorkspace, loadOverview, loadWebhooksWorkspace]);

  const handleToggleCredentialInstance = useCallback((instanceId: string) => {
    if (expandedCredentialInstanceId === instanceId) {
      setExpandedCredentialInstanceId(null);
      setCredentialDetail(null);
      return;
    }

    setExpandedCredentialInstanceId(instanceId);
    if (credentialDetail?.instanceId === instanceId) return;
    void loadCredentialDetail(instanceId);
  }, [credentialDetail?.instanceId, expandedCredentialInstanceId, loadCredentialDetail]);

  const handleOpenIssueModal = useCallback((instanceId?: string | null) => {
    const issuableInstances = getIssuableCredentialInstances(credentialsWorkspace);
    const nextInstanceId = instanceId && issuableInstances.some((item) => item.instanceId === instanceId)
      ? instanceId
      : issuableInstances[0]?.instanceId ?? null;
    setIssueModalInstanceId(nextInstanceId);
    setIssueModalOpen(true);
  }, [credentialsWorkspace]);

  const handleCloseIssueModal = useCallback(() => {
    setIssueModalOpen(false);
  }, []);

  const handleOpenCreateWebhook = useCallback((sourceType: WebhookSourceType) => {
    const preferredConnected = credentialsWorkspace.instances.find((instance) => instance.instanceStatus === "CONNECTED");
    setEditingWebhook(null);
    setWebhookDraft({
      ...EMPTY_WEBHOOK_DRAFT,
      sourceType,
      instanceId: preferredConnected?.instanceId ?? credentialsWorkspace.instances[0]?.instanceId ?? "",
    });
    setWebhookModalOpen(true);
  }, [credentialsWorkspace.instances]);

  const handleOpenEditWebhook = useCallback((webhook: WebhookEndpoint) => {
    setEditingWebhook(webhook);
    setWebhookDraft({
      name: webhook.name,
      instanceId: webhook.instanceId,
      status: webhook.status,
      sourceType: webhook.sourceType,
    });
    setWebhookModalOpen(true);
  }, []);

  const handleCloseWebhookModal = useCallback(() => {
    setWebhookModalOpen(false);
    setEditingWebhook(null);
    setWebhookDraft(EMPTY_WEBHOOK_DRAFT);
  }, []);

  const handleCopyField = useCallback(async (label: string, value: string | null) => {
    if (!value) {
      addToast(`${label} indisponível para cópia`, "warning");
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      addToast(`${label} copiado`, "success");
    } catch {
      addToast(`Não foi possível copiar ${label}`, "error");
    }
  }, [addToast]);

  const submitCredentialAction = useCallback(async (instanceId: string, action: "issue" | "rotate") => {
    setCredentialActionLoading(action);
    try {
      const response = await api.post<IntegrationCredentialDetail>(`/dashboard/integrations/credentials/${instanceId}/${action}`);
      addToast(action === "issue" ? "secretToken gerado com sucesso" : "secretToken rotacionado com sucesso", "success");
      await loadCredentialsWorkspace(instanceId);
      setExpandedCredentialInstanceId(instanceId);
      setCredentialDetail(response.data);
      if (action === "issue") {
        setIssueModalOpen(false);
      }
    } catch {
      addToast(action === "issue" ? "Erro ao gerar secretToken" : "Erro ao rotacionar secretToken", "error");
    } finally {
      setCredentialActionLoading(null);
    }
  }, [addToast, loadCredentialsWorkspace]);

  const submitWebhook = useCallback(async () => {
    setWebhookActionLoading("save");
    try {
      if (editingWebhook) {
        const response = await api.patch<WebhookEndpoint>(`/webhook-endpoints/${editingWebhook.id}`, webhookDraft);
        addToast("Webhook atualizado", "success");
        await loadWebhooksWorkspace(response.data.id);
        setExpandedWebhookId(response.data.id);
      } else {
        const response = await api.post<WebhookEndpoint>("/webhook-endpoints", webhookDraft);
        addToast("Webhook criado. Copie o Bearer token agora.", "success");
        await loadWebhooksWorkspace(response.data.id);
        setWebhooksWorkspace((current) => ({
          webhooks: current.webhooks.map((webhook) => webhook.id === response.data.id ? response.data : webhook),
        }));
        setExpandedWebhookId(response.data.id);
      }
      handleCloseWebhookModal();
    } catch {
      addToast(editingWebhook ? "Erro ao atualizar webhook" : "Erro ao criar webhook", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, editingWebhook, handleCloseWebhookModal, loadWebhooksWorkspace, webhookDraft]);

  const submitWebhookStatusAction = useCallback(async (webhookId: string, action: "enable" | "disable") => {
    setWebhookActionLoading(`${action}:${webhookId}`);
    try {
      const response = await api.post<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/${action}`);
      setWebhooksWorkspace((current) => ({
        webhooks: current.webhooks.map((webhook) => webhook.id === webhookId ? response.data : webhook),
      }));
      addToast(action === "enable" ? "Webhook ativado" : "Webhook desativado", "success");
    } catch {
      addToast(action === "enable" ? "Erro ao ativar webhook" : "Erro ao desativar webhook", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast]);

  const rotateWebhookToken = useCallback(async (webhookId: string) => {
    setWebhookActionLoading(`rotate:${webhookId}`);
    try {
      const response = await api.post<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/rotate`);
      setWebhooksWorkspace((current) => ({
        webhooks: current.webhooks.map((webhook) => webhook.id === webhookId ? response.data : webhook),
      }));
      setExpandedWebhookId(webhookId);
      addToast("Bearer token rotacionado. Copie o novo token agora.", "success");
    } catch {
      addToast("Erro ao rotacionar Bearer token", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast]);

  const deleteWebhook = useCallback(async (webhook: WebhookEndpoint) => {
    if (!window.confirm(`Excluir o webhook "${webhook.name}"?`)) return;
    setWebhookActionLoading(`delete:${webhook.id}`);
    try {
      await api.delete(`/webhook-endpoints/${webhook.id}`);
      setWebhooksWorkspace((current) => ({
        webhooks: current.webhooks.filter((item) => item.id !== webhook.id),
      }));
      setExpandedWebhookId((current) => current === webhook.id ? null : current);
      setExpandedWebhookTemplateKey((current) => current?.startsWith(`${webhook.id}:`) ? null : current);
      setWebhookActivity((current) => {
        const next = { ...current };
        delete next[webhook.id];
        return next;
      });
      addToast("Webhook excluído", "success");
    } catch {
      addToast("Erro ao excluir webhook", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast]);

  const replaceWebhookInWorkspace = useCallback((nextWebhook: WebhookEndpoint) => {
    setWebhooksWorkspace((current) => ({
      webhooks: current.webhooks.map((webhook) => webhook.id === nextWebhook.id ? nextWebhook : webhook),
    }));
  }, []);

  const handleOpenWebhookTemplateEditor = useCallback((webhook: WebhookEndpoint, eventSlug: string, body: string) => {
    const templateKey = `${webhook.id}:${eventSlug}`;
    setExpandedWebhookId(webhook.id);
    setExpandedWebhookTemplateKey((current) => current === templateKey ? null : templateKey);
    setWebhookTemplateDraft((current) => expandedWebhookTemplateKey === templateKey ? current : body);
  }, [expandedWebhookTemplateKey]);

  const toggleWebhookEventEnabled = useCallback(async (webhookId: string, eventSlug: string, enabled: boolean) => {
    const templateKey = `${webhookId}:${eventSlug}`;
    setWebhookActionLoading(`event:${templateKey}`);
    try {
      const response = await api.patch<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/events/${eventSlug}`, {
        enabled,
      });
      replaceWebhookInWorkspace(response.data);
      addToast(enabled ? "Evento ativado" : "Evento desativado", "success");
    } catch {
      addToast(enabled ? "Erro ao ativar evento" : "Erro ao desativar evento", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, replaceWebhookInWorkspace]);

  const updateWebhookEventDelay = useCallback(async (webhookId: string, eventSlug: string, delaySeconds: number) => {
    const nextDelaySeconds = Number.isFinite(delaySeconds) ? Math.max(0, Math.floor(delaySeconds)) : 0;
    const templateKey = `${webhookId}:${eventSlug}`;
    setWebhookActionLoading(`event:${templateKey}`);
    try {
      const response = await api.patch<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/events/${eventSlug}`, {
        delaySeconds: nextDelaySeconds,
      });
      replaceWebhookInWorkspace(response.data);
      addToast("Delay do evento atualizado", "success");
    } catch {
      addToast("Erro ao atualizar delay do evento", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, replaceWebhookInWorkspace]);

  const updateWebhookEventInstance = useCallback(async (webhookId: string, eventSlug: string, instanceId: string | null) => {
    const templateKey = `${webhookId}:${eventSlug}`;
    setWebhookActionLoading(`event:${templateKey}`);
    try {
      const response = await api.patch<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/events/${eventSlug}`, {
        instanceId,
      });
      replaceWebhookInWorkspace(response.data);
      addToast(instanceId ? "Instância do evento atualizada" : "Evento voltou para a instância padrão", "success");
    } catch {
      addToast("Erro ao atualizar instância do evento", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, replaceWebhookInWorkspace]);

  const loadWebhookActivity = useCallback(async (webhookId: string) => {
    setWebhookActivityLoading(webhookId);
    try {
      const response = await api.get<WebhookActivityResponse>(`/webhook-endpoints/${webhookId}/activity`, {
        params: { limit: 20 },
      });
      setWebhookActivity((current) => ({
        ...current,
        [webhookId]: response.data.activity,
      }));
      return true;
    } catch {
      addToast("Erro ao carregar histórico do webhook", "error");
      return false;
    } finally {
      setWebhookActivityLoading(null);
    }
  }, [addToast]);

  const toggleWebhook = useCallback((webhookId: string) => {
    const openingWebhook = expandedWebhookId !== webhookId;
    setExpandedWebhookId(openingWebhook ? webhookId : null);
    if (openingWebhook && !webhookActivity[webhookId]) {
      void loadWebhookActivity(webhookId);
    }
  }, [expandedWebhookId, loadWebhookActivity, webhookActivity]);

  const saveWebhookTemplate = useCallback(async (webhookId: string, eventSlug: string) => {
    const templateKey = `${webhookId}:${eventSlug}`;
    setWebhookActionLoading(`save-template:${templateKey}`);
    try {
      const response = await api.patch<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/events/${eventSlug}/template`, {
        body: webhookTemplateDraft,
      });
      replaceWebhookInWorkspace(response.data);
      setExpandedWebhookTemplateKey(templateKey);
      const updatedSetting = response.data.eventSettings.find((setting) => setting.eventSlug === eventSlug);
      setWebhookTemplateDraft(updatedSetting?.templateBody ?? webhookTemplateDraft);
      addToast("Template do evento salvo", "success");
    } catch {
      addToast("Erro ao salvar template do evento", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, replaceWebhookInWorkspace, webhookTemplateDraft]);

  const restoreWebhookTemplate = useCallback(async (webhookId: string, eventSlug: string) => {
    const templateKey = `${webhookId}:${eventSlug}`;
    setWebhookActionLoading(`restore-template:${templateKey}`);
    try {
      const response = await api.post<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/events/${eventSlug}/template/restore`);
      replaceWebhookInWorkspace(response.data);
      setExpandedWebhookTemplateKey(templateKey);
      const updatedSetting = response.data.eventSettings.find((setting) => setting.eventSlug === eventSlug);
      setWebhookTemplateDraft(updatedSetting?.templateBody ?? "");
      addToast("Template padrão restaurado", "success");
    } catch {
      addToast("Erro ao restaurar template padrão", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, replaceWebhookInWorkspace]);

  const createWebhookExtraMessage = useCallback(async (webhookId: string, eventSlug: string, body: string) => {
    const templateKey = `${webhookId}:${eventSlug}`;
    setWebhookActionLoading(`extra-message:${templateKey}`);
    try {
      const response = await api.post<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/events/${eventSlug}/extra-messages`, { body });
      replaceWebhookInWorkspace(response.data);
      addToast("Mensagem extra adicionada", "success");
    } catch {
      addToast("Erro ao adicionar mensagem extra", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, replaceWebhookInWorkspace]);

  const deleteWebhookExtraMessage = useCallback(async (webhookId: string, eventSlug: string, messageId: string) => {
    const templateKey = `${webhookId}:${eventSlug}`;
    setWebhookActionLoading(`extra-message:${templateKey}`);
    try {
      const response = await api.delete<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/events/${eventSlug}/extra-messages/${messageId}`);
      replaceWebhookInWorkspace(response.data);
      addToast("Mensagem extra excluída", "success");
    } catch {
      addToast("Erro ao excluir mensagem extra", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, replaceWebhookInWorkspace]);

  const updateWebhookExtraMessage = useCallback(async (webhookId: string, eventSlug: string, messageId: string, input: { body?: string; delaySeconds?: number; enabled?: boolean }) => {
    const templateKey = `${webhookId}:${eventSlug}`;
    setWebhookActionLoading(`extra-message:${templateKey}`);
    try {
      const response = await api.patch<WebhookEndpoint>(`/webhook-endpoints/${webhookId}/events/${eventSlug}/extra-messages/${messageId}`, input);
      replaceWebhookInWorkspace(response.data);
    } catch {
      addToast("Erro ao atualizar mensagem extra", "error");
    } finally {
      setWebhookActionLoading(null);
    }
  }, [addToast, replaceWebhookInWorkspace]);

  if (loading && !overview) {
    return <IntegracoesSkeleton />;
  }

  const data = overview ?? EMPTY_INTEGRATIONS;

  return (
    <IntegrationWorkspacePage
      overview={data}
      credentialsWorkspace={credentialsWorkspace}
      webhooksWorkspace={webhooksWorkspace}
      expandedCredentialInstanceId={expandedCredentialInstanceId}
      expandedWebhookId={expandedWebhookId}
      credentialDetail={credentialDetail}
      issueModalOpen={issueModalOpen}
      issueModalInstanceId={issueModalInstanceId}
      webhookModalOpen={webhookModalOpen}
      editingWebhook={editingWebhook}
      webhookDraft={webhookDraft}
      credentialsLoading={credentialsLoading}
      credentialDetailLoading={credentialDetailLoading}
      webhooksLoading={webhooksLoading}
      credentialActionLoading={credentialActionLoading}
      webhookActionLoading={webhookActionLoading}
      webhookActivity={webhookActivity}
      webhookActivityLoading={webhookActivityLoading}
      expandedWebhookTemplateKey={expandedWebhookTemplateKey}
      webhookTemplateDraft={webhookTemplateDraft}
      refreshing={refreshing}
      onRefresh={() => void refreshOverview()}
      onToggleCredentialInstance={handleToggleCredentialInstance}
      onToggleWebhook={toggleWebhook}
      onRefreshWebhookActivity={(webhookId) => void loadWebhookActivity(webhookId)}
      onOpenIssueModal={handleOpenIssueModal}
      onCloseIssueModal={handleCloseIssueModal}
      onOpenCreateWebhook={handleOpenCreateWebhook}
      onOpenEditWebhook={handleOpenEditWebhook}
      onCloseWebhookModal={handleCloseWebhookModal}
      onChangeWebhookDraft={setWebhookDraft}
      onSubmitWebhook={() => void submitWebhook()}
      onOpenWebhookTemplateEditor={handleOpenWebhookTemplateEditor}
      onChangeWebhookTemplateDraft={setWebhookTemplateDraft}
      onToggleWebhookEventEnabled={(webhookId, eventSlug, enabled) => void toggleWebhookEventEnabled(webhookId, eventSlug, enabled)}
      onUpdateWebhookEventDelay={(webhookId, eventSlug, delaySeconds) => void updateWebhookEventDelay(webhookId, eventSlug, delaySeconds)}
      onUpdateWebhookEventInstance={(webhookId, eventSlug, instanceId) => void updateWebhookEventInstance(webhookId, eventSlug, instanceId)}
      onSaveWebhookTemplate={(webhookId, eventSlug) => void saveWebhookTemplate(webhookId, eventSlug)}
      onRestoreWebhookTemplate={(webhookId, eventSlug) => void restoreWebhookTemplate(webhookId, eventSlug)}
      onCreateWebhookExtraMessage={(webhookId, eventSlug, body) => void createWebhookExtraMessage(webhookId, eventSlug, body)}
      onDeleteWebhookExtraMessage={(webhookId, eventSlug, messageId) => void deleteWebhookExtraMessage(webhookId, eventSlug, messageId)}
      onUpdateWebhookExtraMessage={(webhookId, eventSlug, messageId, input) => void updateWebhookExtraMessage(webhookId, eventSlug, messageId, input)}
      onEnableWebhook={(webhookId) => void submitWebhookStatusAction(webhookId, "enable")}
      onDisableWebhook={(webhookId) => void submitWebhookStatusAction(webhookId, "disable")}
      onRotateWebhookToken={(webhookId) => void rotateWebhookToken(webhookId)}
      onDeleteWebhook={(webhook) => void deleteWebhook(webhook)}
      onSelectIssueInstance={setIssueModalInstanceId}
      onIssueCredential={(instanceId) => void submitCredentialAction(instanceId, "issue")}
      onRotateCredential={(instanceId) => void submitCredentialAction(instanceId, "rotate")}
      onCopyCredentialField={(label, value) => void handleCopyField(label, value)}
      onCopyWebhookField={(label, value) => void handleCopyField(label, value)}
    />
  );
}
