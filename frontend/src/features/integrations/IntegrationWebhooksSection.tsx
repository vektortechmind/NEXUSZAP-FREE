import { useState, type ReactNode } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clock3, Copy, Edit3, Maximize2, Minimize2, Power, PowerOff, RefreshCw, RotateCcw, Trash2, Webhook, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { InlineAlert } from "../../components/ui/InlineAlert";
import { Panel } from "../../components/ui/Panel";
import { Skeleton } from "../../components/ui/Skeleton";
import { StatusDot } from "../../components/ui/StatusDot";
import type { IntegrationCredentialsWorkspaceInstance } from "./credentials";
import { INTEGRATION_AUDIT_SCROLL_CONTAINER_CLASSNAME } from "./integrationAuditOverview";
import { WEBHOOK_DOCUMENTATION_ROUTE } from "./webhookDocumentationContent";
import {
  formatDelaySeconds,
  formatWebhookActivityStatus,
  formatWebhookEventLabel,
  formatWebhookSourceType,
  formatWebhookStatus,
  getWebhookTokenLabel,
  normalizeDelayText,
  parseDelayText,
  WEBHOOK_PROVIDER_PRESET_CARDS,
  type WebhookActivityItem,
  type WebhookEndpoint,
  type WebhookEndpointStatus,
  type WebhookEndpointsWorkspace,
  type WebhookEventExtraMessage,
  type WebhookSourceType,
  webhookStatusTone,
} from "./webhooks";

type WebhookDraft = {
  name: string;
  instanceId: string;
  status: WebhookEndpointStatus;
  sourceType: WebhookSourceType;
};

const WEBHOOK_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const WEBHOOK_ACTIVITY_METRIC_TONE_CLASSES = {
  default: "text-slate-600 dark:text-slate-400",
  success: "text-emerald-700 dark:text-emerald-400",
  info: "text-blue-700 dark:text-blue-400",
  danger: "text-red-700 dark:text-red-400",
};

type IntegrationWebhooksSectionProps = {
  workspace: WebhookEndpointsWorkspace;
  instances: IntegrationCredentialsWorkspaceInstance[];
  expandedWebhookId: string | null;
  modalOpen: boolean;
  editingWebhook: WebhookEndpoint | null;
  draft: WebhookDraft;
  loading: boolean;
  actionLoading: string | null;
  activity: Record<string, WebhookActivityItem[]>;
  activityLoading: string | null;
  expandedTemplateKey: string | null;
  templateDraft: string;
  onOpenCreate: (sourceType: WebhookSourceType) => void;
  onOpenEdit: (webhook: WebhookEndpoint) => void;
  onCloseModal: () => void;
  onChangeDraft: (draft: WebhookDraft) => void;
  onSubmit: () => void;
  onOpenTemplateEditor: (webhook: WebhookEndpoint, eventSlug: string, body: string) => void;
  onChangeTemplateDraft: (body: string) => void;
  onToggleEventEnabled: (webhookId: string, eventSlug: string, enabled: boolean) => void;
  onUpdateEventDelay: (webhookId: string, eventSlug: string, delaySeconds: number) => void;
  onUpdateEventInstance: (webhookId: string, eventSlug: string, instanceId: string | null) => void;
  onSaveTemplate: (webhookId: string, eventSlug: string) => void;
  onRestoreTemplate: (webhookId: string, eventSlug: string) => void;
  onCreateExtraMessage: (webhookId: string, eventSlug: string, body: string) => void;
  onDeleteExtraMessage: (webhookId: string, eventSlug: string, messageId: string) => void;
  onUpdateExtraMessage: (webhookId: string, eventSlug: string, messageId: string, input: { body?: string; delaySeconds?: number; enabled?: boolean }) => void;
  onToggleWebhook: (webhookId: string) => void;
  onRefreshActivity: (webhookId: string) => void;
  onEnable: (webhookId: string) => void;
  onDisable: (webhookId: string) => void;
  onRotateToken: (webhookId: string) => void;
  onDelete: (webhook: WebhookEndpoint) => void;
  onCopyField: (label: string, value: string | null) => void;
};

function formatInstanceStatus(status: string | null) {
  switch (status) {
    case "CONNECTED":
      return "Conectado";
    case "DISCONNECTED":
      return "Desconectado";
    case null:
      return "Sem instância";
    default:
      return status;
  }
}

function formatDateTime(value: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return WEBHOOK_DATE_TIME_FORMATTER.format(date);
}

function summarizeWebhookActivity(items: WebhookActivityItem[]) {
  return {
    total: items.length,
    sent: items.filter((item) => item.status === "sent").length,
    active: items.filter((item) => item.status === "accepted" || item.status === "scheduled" || item.status === "processing").length,
    failed: items.filter((item) => item.status === "failed" || item.status === "rejected").length,
  };
}

function WebhookActivityMetric({
  label,
  value,
  icon,
  tone = "default",
}: {
  label: string;
  value: number;
  icon: ReactNode;
  tone?: "default" | "success" | "info" | "danger";
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</p>
          <p className="mt-1 text-2xl font-semibold leading-none text-slate-950 dark:text-slate-50">{value}</p>
        </div>
        <span className={`rounded-lg bg-slate-100 p-2 dark:bg-slate-800 ${WEBHOOK_ACTIVITY_METRIC_TONE_CLASSES[tone]}`}>{icon}</span>
      </div>
    </div>
  );
}

function getPresetIcon(sourceType: WebhookSourceType) {
  if (sourceType === "getfy") return "/integrations/getfy.png";
  if (sourceType === "cakto") return "/integrations/cakto.svg";
  return "/integrations/webhook.png";
}

function WebhookModal({
  open,
  editingWebhook,
  instances,
  draft,
  actionLoading,
  onClose,
  onChangeDraft,
  onSubmit,
}: Pick<IntegrationWebhooksSectionProps, "modalOpen" | "editingWebhook" | "instances" | "draft" | "actionLoading" | "onCloseModal" | "onChangeDraft" | "onSubmit"> & {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <Panel className="w-full max-w-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/35">
          <div>
            <h3 className="text-lg font-semibold text-slate-950 dark:text-slate-50">{editingWebhook ? "Editar webhook" : "Criar webhook"}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">Configure nome, instância e status inicial do endpoint.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Fechar webhook"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Nome</span>
            <input
              value={draft.name}
              onChange={(event) => onChangeDraft({ ...draft, name: event.target.value })}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50"
              placeholder="Ex: Checkout principal"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Instância</span>
            <select
              value={draft.instanceId}
              onChange={(event) => onChangeDraft({ ...draft, instanceId: event.target.value })}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50"
            >
              <option value="">Selecione uma instância</option>
              {instances.map((instance) => (
                <option key={instance.instanceId} value={instance.instanceId}>
                  Slot {instance.instanceSlot} - {instance.instanceName} - {formatInstanceStatus(instance.instanceStatus)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Status</span>
            <select
              value={draft.status}
              onChange={(event) => onChangeDraft({ ...draft, status: event.target.value as WebhookEndpointStatus })}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50"
            >
              <option value="ACTIVE">Ativo</option>
              <option value="DISABLED">Inativo</option>
            </select>
          </label>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>Fechar</Button>
            <Button onClick={onSubmit} loading={actionLoading === "save"} disabled={!draft.name.trim() || !draft.instanceId}>
              <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />
              {editingWebhook ? "Salvar webhook" : "Criar webhook"}
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function RotateWebhookTokenModal({
  webhook,
  actionLoading,
  onClose,
  onConfirm,
}: {
  webhook: WebhookEndpoint | null;
  actionLoading: string | null;
  onClose: () => void;
  onConfirm: (webhookId: string) => void;
}) {
  if (!webhook) return null;

  const loading = actionLoading === `rotate:${webhook.id}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <Panel className="w-full max-w-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/35">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">Segurança do webhook</p>
            <h3 className="mt-1 text-lg font-semibold text-slate-950 dark:text-slate-50">Rotacionar Bearer token</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Fechar confirmação"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">{webhook.name}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">O Bearer token atual deixa de funcionar e um novo token completo será exibido uma única vez para copiar.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={loading}>Cancelar</Button>
            <Button
              onClick={() => onConfirm(webhook.id)}
              loading={loading}
            >
              <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
              Rotacionar Bearer token
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}

type ExtraMessageModalState = {
  webhookId: string;
  eventSlug: string;
  message: WebhookEventExtraMessage | null;
};

function ExtraMessageModal({
  modal,
  actionLoading,
  onClose,
  onCreate,
  onUpdate,
}: {
  modal: ExtraMessageModalState;
  actionLoading: string | null;
  onClose: () => void;
  onCreate: (webhookId: string, eventSlug: string, body: string) => void;
  onUpdate: (webhookId: string, eventSlug: string, messageId: string, input: { body?: string; delaySeconds?: number; enabled?: boolean }) => void;
}) {
  const isEditing = modal.message !== null;
  const [body, setBody] = useState(modal.message?.body ?? "");
  const [delaySeconds, setDelaySeconds] = useState(modal.message?.delaySeconds ?? 0);
  const [enabled, setEnabled] = useState(modal.message?.enabled ?? true);
  const loading = actionLoading === `extra-message:${modal.webhookId}:${modal.eventSlug}`;

  const handleSubmit = () => {
    const normalizedBody = body.trim();
    if (!normalizedBody) return;

    if (modal.message) {
      onUpdate(modal.webhookId, modal.eventSlug, modal.message.id, { body: normalizedBody, delaySeconds, enabled });
    } else {
      onCreate(modal.webhookId, modal.eventSlug, normalizedBody);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-labelledby="extra-message-modal-title">
      <Panel className="w-full max-w-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/35">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">Mensagem extra</p>
            <h3 id="extra-message-modal-title" className="mt-1 text-lg font-semibold text-slate-950 dark:text-slate-50">{isEditing ? "Editar mensagem" : "Adicionar mensagem"}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800" aria-label="Fechar mensagem extra">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <div>
            <label htmlFor="extra-message-body" className="text-sm font-medium text-slate-800 dark:text-slate-200">Texto da mensagem</label>
            <textarea id="extra-message-body" value={body} onChange={(event) => setBody(event.currentTarget.value)} rows={6} autoFocus className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" placeholder="Use as mesmas variáveis disponíveis no template principal." />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">O texto principal é enviado primeiro; as extras seguem a ordem configurada.</p>
          </div>
          {isEditing ? (
            <div className="grid gap-4 sm:grid-cols-[10rem_1fr] sm:items-end">
              <div>
                <label htmlFor="extra-message-delay" className="text-sm font-medium text-slate-800 dark:text-slate-200">Atraso (segundos)</label>
                <input id="extra-message-delay" type="number" min="0" value={delaySeconds} onChange={(event) => setDelaySeconds(Math.max(0, Number(event.currentTarget.value) || 0))} className="mt-2 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              </div>
              <label className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.currentTarget.checked)} />
                Mensagem ativa
              </label>
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-4 sm:flex-row sm:justify-end dark:border-slate-800 dark:bg-slate-950/35">
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancelar</Button>
          <Button onClick={handleSubmit} loading={loading} disabled={!body.trim()}>{isEditing ? "Salvar mensagem" : "Adicionar mensagem"}</Button>
        </div>
      </Panel>
    </div>
  );
}

export function IntegrationWebhooksSection({
  workspace,
  instances,
  expandedWebhookId,
  modalOpen,
  editingWebhook,
  draft,
  loading,
  actionLoading,
  activity,
  activityLoading,
  expandedTemplateKey,
  templateDraft,
  onOpenCreate,
  onOpenEdit,
  onCloseModal,
  onChangeDraft,
  onSubmit,
  onOpenTemplateEditor,
  onChangeTemplateDraft,
  onToggleEventEnabled,
  onUpdateEventDelay,
  onUpdateEventInstance,
  onSaveTemplate,
  onRestoreTemplate,
  onCreateExtraMessage,
  onDeleteExtraMessage,
  onUpdateExtraMessage,
  onToggleWebhook,
  onRefreshActivity,
  onEnable,
  onDisable,
  onRotateToken,
  onDelete,
  onCopyField,
}: IntegrationWebhooksSectionProps) {
  const [delayDrafts, setDelayDrafts] = useState<Record<string, string>>({});
  const [rotateConfirmWebhook, setRotateConfirmWebhook] = useState<WebhookEndpoint | null>(null);
  const [detailedActivityWebhookIds, setDetailedActivityWebhookIds] = useState<Set<string>>(() => new Set());
  const [extraMessageModal, setExtraMessageModal] = useState<ExtraMessageModalState | null>(null);

  if (loading && workspace.webhooks.length === 0) {
    return <Skeleton className="h-[24rem]" />;
  }

  const hasMissingPublicUrl = workspace.webhooks.some((webhook) => !webhook.publicUrl);
  const eligibleInstances = instances.filter((instance) => instance.instanceSlot > 0);

  return (
    <>
      <div className="space-y-4">
        <Panel className="p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">Webhooks</p>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Endpoints operacionais com URL estável por webhook, Bearer token separado, instância vinculada e eventos configuráveis.</p>
            </div>
            <Link
              to={WEBHOOK_DOCUMENTATION_ROUTE}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-700 dark:hover:text-emerald-300"
            >
              Abrir documentação
            </Link>
          </div>
          {instances.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Cadastre uma instância WhatsApp para criar webhooks.</p>
          ) : null}
          <InlineAlert className="mt-4" tone="info" title="Para que servem os eventos">
            Cada evento representa uma etapa da venda: pedido pendente inicia o contato; Pix ou boleto gerado envia a cobrança; pagamento aprovado confirma a compra; envio de acesso entrega o produto; carrinho abandonado recupera a venda; e assinaturas acompanham renovação, cancelamento e atraso. Quando ele chega, dispara a mensagem principal e as mensagens extras ativas que você configurou.
          </InlineAlert>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {WEBHOOK_PROVIDER_PRESET_CARDS.map((preset) => (
              <button
                key={preset.sourceType}
                type="button"
                onClick={() => onOpenCreate(preset.sourceType)}
                disabled={instances.length === 0}
                className="group flex min-h-28 items-start gap-3 rounded-lg border border-slate-200 bg-white px-3 py-3 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/20"
              >
                <span className="mt-0.5 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 transition group-hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-950 dark:group-hover:border-emerald-800">
                  <img
                    src={getPresetIcon(preset.sourceType)}
                    alt=""
                    className="max-h-full max-w-full object-contain"
                    aria-hidden="true"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-950 dark:text-slate-50">{preset.title}</span>
                  <span className="mt-1 block text-xs leading-5 text-slate-600 dark:text-slate-400">{preset.description}</span>
                </span>
              </button>
            ))}
          </div>
        </Panel>

        {hasMissingPublicUrl ? (
          <InlineAlert tone="warning">Configure `APP_URL` no backend para o painel entregar a URL pública completa do webhook.</InlineAlert>
        ) : null}

        {workspace.webhooks.length === 0 ? (
          <EmptyState
            icon={<Webhook size={22} aria-hidden="true" />}
            title="Nenhum webhook configurado"
            description="Crie um endpoint para receber eventos externos usando URL pública estável e Bearer token separado."
          />
        ) : (
          <div className="space-y-4">
            {workspace.webhooks.map((webhook) => {
              const expanded = expandedWebhookId === webhook.id;
              const tokenLabel = getWebhookTokenLabel(webhook);
              const tokenCopyValue = webhook.bearerToken ?? webhook.secretToken;
              const webhookActivityItems = activity[webhook.id] ?? [];
              const activitySummary = summarizeWebhookActivity(webhookActivityItems);
              const activityCompact = !detailedActivityWebhookIds.has(webhook.id);
              return (
                <Panel key={webhook.id} className="overflow-hidden">
                  <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/35">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusDot tone={webhookStatusTone(webhook.status)} pulse={webhook.status === "ACTIVE"} label={formatWebhookStatus(webhook.status)} className="text-xs font-semibold text-slate-800 dark:text-slate-200" />
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            {webhook.instanceSlot ? `Instância ${webhook.instanceSlot}` : "Instância"}
                          </span>
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            {formatInstanceStatus(webhook.instanceStatus)}
                          </span>
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                            {formatWebhookSourceType(webhook.sourceType)}
                          </span>
                        </div>
                        <h3 className="mt-2 text-base font-semibold text-slate-950 dark:text-slate-50">{webhook.name}</h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{webhook.instanceName ?? webhook.instanceId}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" onClick={() => setRotateConfirmWebhook(webhook)} loading={actionLoading === `rotate:${webhook.id}`} aria-label="Rotacionar Bearer token">
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => onOpenEdit(webhook)} aria-label="Editar webhook">
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        {webhook.status === "ACTIVE" ? (
                          <Button variant="secondary" size="sm" onClick={() => onDisable(webhook.id)} loading={actionLoading === `disable:${webhook.id}`} aria-label="Desativar webhook">
                            <PowerOff className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        ) : (
                          <Button variant="secondary" size="sm" onClick={() => onEnable(webhook.id)} loading={actionLoading === `enable:${webhook.id}`} aria-label="Ativar webhook">
                            <Power className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                        <Button variant="danger" size="sm" onClick={() => onDelete(webhook)} loading={actionLoading === `delete:${webhook.id}`} aria-label="Excluir webhook">
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 p-4">
                    <div className="grid gap-3 lg:grid-cols-2">
                      <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-3 dark:border-slate-800 dark:bg-slate-900">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">URL</p>
                        <div className="mt-2 flex min-w-0 items-center gap-2">
                          <code className="block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded-lg bg-slate-50 px-2 py-1 font-mono text-[12px] text-slate-900 dark:bg-slate-950/60 dark:text-slate-100" title={webhook.publicUrl ?? "APP_URL não configurado"}>
                            {webhook.publicUrl ?? "APP_URL não configurado"}
                          </code>
                          <Button variant="secondary" size="sm" onClick={() => onCopyField("URL do webhook", webhook.publicUrl)} aria-label="Copiar URL do webhook">
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                      <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-3 dark:border-slate-800 dark:bg-slate-900">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Bearer token</p>
                        <div className="mt-2 flex min-w-0 items-center gap-2">
                          <code className="block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded-lg bg-slate-50 px-2 py-1 font-mono text-[12px] text-slate-900 dark:bg-slate-950/60 dark:text-slate-100" title={tokenLabel}>
                            {tokenLabel}
                          </code>
                          <Button variant="secondary" size="sm" onClick={() => onCopyField("Bearer token", tokenCopyValue)} aria-label="Copiar Bearer token">
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {webhook.bearerToken || webhook.secretToken ? (
                      <InlineAlert tone="warning">Copie o Bearer token agora. Depois a listagem mostra apenas o preview seguro.</InlineAlert>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => onToggleWebhook(webhook.id)}
                      className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      {expanded ? "Ocultar eventos" : "Ver eventos"}
                    </button>

                    {expanded ? (
                      <>
                        <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                          {webhook.eventSettings.map((eventSetting) => {
                            const templateKey = `${webhook.id}:${eventSetting.eventSlug}`;
                            const editingTemplate = expandedTemplateKey === templateKey;
                            const delayDraftKey = `${templateKey}:${eventSetting.delaySeconds}`;
                            const delayDraft = delayDrafts[delayDraftKey] ?? formatDelaySeconds(eventSetting.delaySeconds);
                            return (
                              <div key={eventSetting.id} className="border-b border-slate-200 bg-white last:border-b-0 dark:border-slate-800 dark:bg-slate-900">
                                <div className={`grid gap-3 px-3 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto_minmax(10rem,14rem)_auto] md:items-center ${editingTemplate ? "border-l-4 border-emerald-500 bg-slate-50/80 dark:bg-slate-950/35" : "border-l-4 border-transparent"}`}>
                                  <button
                                    type="button"
                                    role="switch"
                                    onClick={() => onToggleEventEnabled(webhook.id, eventSetting.eventSlug, !eventSetting.enabled)}
                                    disabled={actionLoading === `event:${templateKey}`}
                                    className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition disabled:cursor-wait disabled:opacity-70 ${eventSetting.enabled ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"}`}
                                    aria-label={eventSetting.enabled ? "Desativar evento" : "Ativar evento"}
                                    aria-checked={eventSetting.enabled}
                                    title={eventSetting.enabled ? "Evento ativo" : "Evento pausado"}
                                  >
                                    <span className={`h-5 w-5 rounded-full bg-white shadow transition ${eventSetting.enabled ? "translate-x-5" : "translate-x-0"}`} />
                                  </button>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">{formatWebhookEventLabel(eventSetting.eventSlug)}</p>
                                    </div>
                                    <p className="mt-1 font-mono text-[12px] text-slate-500 dark:text-slate-400">{eventSetting.eventSlug}</p>
                                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                      {eventSetting.usesDefaultInstance
                                        ? "Instância padrão do webhook"
                                        : `${eventSetting.instanceName ?? "Instância"} • Slot ${eventSetting.instanceSlot ?? "-"} • ${formatInstanceStatus(eventSetting.instanceStatus)}`}
                                    </p>
                                  </div>
                                  <input
                                    value={delayDraft}
                                    inputMode="numeric"
                                    disabled={actionLoading === `event:${templateKey}`}
                                    onFocus={(event) => event.currentTarget.select()}
                                    onChange={(event) => {
                                      const normalized = normalizeDelayText(event.currentTarget.value);
                                      setDelayDrafts((current) => ({ ...current, [delayDraftKey]: normalized }));
                                    }}
                                    onBlur={() => {
                                      const delaySeconds = parseDelayText(delayDraft);
                                      const normalized = formatDelaySeconds(delaySeconds);
                                      setDelayDrafts((current) => ({ ...current, [delayDraftKey]: normalized }));
                                      if (delaySeconds !== eventSetting.delaySeconds) {
                                        onUpdateEventDelay(webhook.id, eventSetting.eventSlug, delaySeconds);
                                      }
                                    }}
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") {
                                        event.currentTarget.blur();
                                      }
                                    }}
                                    className="h-8 w-20 shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-center font-mono text-xs text-slate-900 outline-none transition focus:border-emerald-500 disabled:cursor-wait disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                    placeholder="00:30"
                                    aria-label="Delay"
                                  />
                                  <select
                                    value={eventSetting.instanceId ?? ""}
                                    disabled={actionLoading === `event:${templateKey}`}
                                    onChange={(event) => onUpdateEventInstance(webhook.id, eventSetting.eventSlug, event.currentTarget.value === "" ? null : event.currentTarget.value)}
                                    className="h-8 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none transition focus:border-emerald-500 disabled:cursor-wait disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                    aria-label="Instância do evento"
                                    title={eventSetting.usesDefaultInstance ? "Instância padrão do webhook" : eventSetting.instanceName ?? "Instância do evento"}
                                  >
                                    <option value="">Instância padrão</option>
                                    {eligibleInstances.map((instance) => (
                                      <option key={instance.instanceId} value={instance.instanceId}>
                                        Slot {instance.instanceSlot} - {instance.instanceName} - {instance.instanceStatus}
                                      </option>
                                    ))}
                                  </select>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => onOpenTemplateEditor(webhook, eventSetting.eventSlug, eventSetting.templateBody)}
                                    aria-label="Editar template do evento"
                                  >
                                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                                  </Button>
                                </div>

                                {editingTemplate ? (
                                  <div className="space-y-3 border-t border-slate-200 bg-slate-50/70 px-3 py-3 dark:border-slate-800 dark:bg-slate-950/35">
                                    <label className="block">
                                      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Texto da mensagem</span>
                                      <textarea
                                        value={templateDraft}
                                        onChange={(event) => onChangeTemplateDraft(event.target.value)}
                                        className="mt-2 min-h-36 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50"
                                      />
                                    </label>
                                    <details className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                                      <summary className="cursor-pointer text-sm font-semibold text-slate-700 dark:text-slate-200">Inserir variável</summary>
                                      <div className="mt-3 flex flex-wrap gap-2">
                                        {eventSetting.templateVariables.map((variable) => (
                                          <button
                                            key={variable}
                                            type="button"
                                            onClick={() => onChangeTemplateDraft(`${templateDraft}${templateDraft.endsWith(" ") || templateDraft.length === 0 ? "" : " "}${variable}`)}
                                            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-emerald-700 dark:hover:text-emerald-300"
                                          >
                                            {variable}
                                          </button>
                                        ))}
                                      </div>
                                    </details>
                                    <InlineAlert tone="info">Este editor altera somente o texto principal. Pix, boleto, checkout, acesso e botões continuam automáticos pelo runtime.</InlineAlert>
                                    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                                      <Button
                                        variant="secondary"
                                        onClick={() => onRestoreTemplate(webhook.id, eventSetting.eventSlug)}
                                        loading={actionLoading === `restore-template:${templateKey}`}
                                      >
                                        <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                                        Restaurar padrão
                                      </Button>
                                      <Button
                                        onClick={() => onSaveTemplate(webhook.id, eventSetting.eventSlug)}
                                        loading={actionLoading === `save-template:${templateKey}`}
                                        disabled={!templateDraft.trim()}
                                      >
                                        <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />
                                        Salvar texto
                                      </Button>
                                    </div>
                                  </div>
                                ) : null}
                                <div className="border-t border-slate-200 bg-slate-50/70 px-3 py-3 dark:border-slate-800 dark:bg-slate-950/35">
                                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Mensagens extras após o evento</p>
                                  <div className="mt-2 space-y-2">
                                    {(eventSetting.extraMessages ?? []).map((message) => (
                                      <div key={message.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
                                        <span className="font-mono text-xs text-slate-500">{message.position}.</span>
                                        <p className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-100">{message.body}</p>
                                        <span className="hidden rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600 sm:inline dark:bg-slate-800 dark:text-slate-300">{message.enabled ? "Ativa" : "Pausada"} • {message.delaySeconds}s</span>
                                        <Button variant="ghost" size="sm" onClick={() => setExtraMessageModal({ webhookId: webhook.id, eventSlug: eventSetting.eventSlug, message })} aria-label="Editar mensagem extra"><Edit3 className="h-4 w-4" aria-hidden="true" /></Button>
                                        <Button variant="ghost" size="sm" onClick={() => onDeleteExtraMessage(webhook.id, eventSetting.eventSlug, message.id)} aria-label="Excluir mensagem extra"><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
                                      </div>
                                    ))}
                                  </div>
                                  <button type="button" onClick={() => setExtraMessageModal({ webhookId: webhook.id, eventSlug: eventSetting.eventSlug, message: null })} className="mt-2 text-xs font-semibold text-emerald-700 transition hover:text-emerald-600 dark:text-emerald-400">+ Adicionar mensagem extra</button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/50">
                            <div>
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Histórico recente</p>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Lista compacta com rolagem, do mais novo para o mais antigo.</p>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDetailedActivityWebhookIds((current) => {
                                  const next = new Set(current);
                                  if (next.has(webhook.id)) {
                                    next.delete(webhook.id);
                                  } else {
                                    next.add(webhook.id);
                                  }
                                  return next;
                                })}
                                aria-label={activityCompact ? "Detalhar histórico do webhook" : "Compactar histórico do webhook"}
                              >
                                {activityCompact ? <Maximize2 className="h-4 w-4" aria-hidden="true" /> : <Minimize2 className="h-4 w-4" aria-hidden="true" />}
                                <span className="ml-2 hidden sm:inline">{activityCompact ? "Detalhar" : "Compactar"}</span>
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onRefreshActivity(webhook.id)}
                                loading={activityLoading === webhook.id}
                                aria-label="Atualizar histórico do webhook"
                              >
                                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>
                          <div className="grid gap-2 border-b border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/30 sm:grid-cols-2 xl:grid-cols-4">
                            <WebhookActivityMetric label="Recentes" value={activitySummary.total} icon={<Activity size={18} aria-hidden="true" />} tone="info" />
                            <WebhookActivityMetric label="Enviados" value={activitySummary.sent} icon={<CheckCircle2 size={18} aria-hidden="true" />} tone="success" />
                            <WebhookActivityMetric label="Em andamento" value={activitySummary.active} icon={<Clock3 size={18} aria-hidden="true" />} tone="info" />
                            <WebhookActivityMetric label="Falhas" value={activitySummary.failed} icon={<AlertTriangle size={18} aria-hidden="true" />} tone="danger" />
                          </div>
                          {activityLoading === webhook.id && webhookActivityItems.length === 0 ? (
                            <div className="px-3 py-3 text-sm text-slate-500 dark:text-slate-400">Carregando histórico...</div>
                          ) : webhookActivityItems.length === 0 ? (
                            <div className="px-3 py-3 text-sm text-slate-500 dark:text-slate-400">Sem atividade registrada para este webhook.</div>
                          ) : (
                            <div className={INTEGRATION_AUDIT_SCROLL_CONTAINER_CLASSNAME}>
                              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                                {webhookActivityItems.map((item) => (
                                  activityCompact ? (
                                    <div key={item.id} className="grid gap-2 bg-white px-3 py-2 text-xs dark:bg-slate-900 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
                                      <div className="min-w-0">
                                        <p className="truncate font-semibold text-slate-900 dark:text-slate-100" title={item.eventSlug ? formatWebhookEventLabel(item.eventSlug) : "Evento"}>
                                          {item.eventSlug ? formatWebhookEventLabel(item.eventSlug) : "Evento"}
                                        </p>
                                        {item.failureCode ? <p className="mt-0.5 truncate font-mono text-[11px] text-red-600 dark:text-red-300">{item.failureCode}</p> : null}
                                      </div>
                                      <span className="w-fit rounded-full border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                                        {formatWebhookActivityStatus(item.status)}
                                      </span>
                                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 sm:text-right">{formatDateTime(item.receivedAt)}</p>
                                    </div>
                                  ) : (
                                    <div key={item.id} className="grid gap-2 bg-white px-3 py-3 text-xs dark:bg-slate-900 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
                                      <div className="min-w-0">
                                        <p className="font-semibold text-slate-900 dark:text-slate-100">{item.eventSlug ? formatWebhookEventLabel(item.eventSlug) : "Evento"}</p>
                                        <p className="mt-1 truncate font-mono text-slate-500 dark:text-slate-400" title={item.dedupKey}>{item.dedupKey}</p>
                                        {item.failureCode ? <p className="mt-1 font-mono text-red-600 dark:text-red-300">{item.failureCode}</p> : null}
                                      </div>
                                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                                        {formatWebhookActivityStatus(item.status)}
                                      </span>
                                      <div className="text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                        <p>Recebido {formatDateTime(item.receivedAt)}</p>
                                        {item.scheduledAt ? <p>Agendado {formatDateTime(item.scheduledAt)}</p> : null}
                                        {item.processedAt ? <p>Processado {formatDateTime(item.processedAt)}</p> : null}
                                      </div>
                                    </div>
                                  )
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    ) : null}
                  </div>
                </Panel>
              );
            })}
          </div>
        )}
      </div>

      <WebhookModal
        open={modalOpen}
        modalOpen={modalOpen}
        editingWebhook={editingWebhook}
        instances={instances}
        draft={draft}
        actionLoading={actionLoading}
        onClose={onCloseModal}
        onCloseModal={onCloseModal}
        onChangeDraft={onChangeDraft}
        onSubmit={onSubmit}
      />
      <RotateWebhookTokenModal
        webhook={rotateConfirmWebhook}
        actionLoading={actionLoading}
        onClose={() => setRotateConfirmWebhook(null)}
        onConfirm={(webhookId) => {
          setRotateConfirmWebhook(null);
          onRotateToken(webhookId);
        }}
      />
      {extraMessageModal ? (
        <ExtraMessageModal
          key={`${extraMessageModal.webhookId}:${extraMessageModal.eventSlug}:${extraMessageModal.message?.id ?? "new"}`}
          modal={extraMessageModal}
          actionLoading={actionLoading}
          onClose={() => setExtraMessageModal(null)}
          onCreate={onCreateExtraMessage}
          onUpdate={onUpdateExtraMessage}
        />
      ) : null}
    </>
  );
}
