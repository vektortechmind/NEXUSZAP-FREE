export type WebhookEndpointStatus = "ACTIVE" | "DISABLED";
export type WebhookSourceType = "generic" | "getfy" | "cakto";

export type WebhookEventSetting = {
  id: string;
  eventSlug: string;
  instanceId: string | null;
  instanceName: string | null;
  instanceSlot: number | null;
  instanceStatus: string | null;
  usesDefaultInstance: boolean;
  enabled: boolean;
  delaySeconds: number;
  useDefaultTemplate: boolean;
  customTemplateBody: string | null;
  defaultTemplateBody: string;
  templateBody: string;
  templateVariables: readonly string[];
  extraMessages: WebhookEventExtraMessage[];
};

export type WebhookEventExtraMessage = {
  id: string;
  body: string;
  position: number;
  delaySeconds: number;
  enabled: boolean;
};

export type WebhookEndpoint = {
  id: string;
  name: string;
  status: WebhookEndpointStatus;
  sourceType: WebhookSourceType;
  instanceId: string;
  instanceName: string | null;
  instanceSlot: number | null;
  instanceStatus: string | null;
  publicUrl: string | null;
  tokenPreview: string;
  bearerToken: string | null;
  secretToken: string | null;
  issuedAt: string;
  lastUsedAt: string | null;
  disabledAt: string | null;
  createdAt: string;
  updatedAt: string;
  eventSettings: WebhookEventSetting[];
};

export type WebhookProviderPresetCard = {
  sourceType: WebhookSourceType;
  title: string;
  description: string;
};

export type WebhookActivityStatus = "accepted" | "scheduled" | "processing" | "sent" | "failed" | "rejected";

export type WebhookActivityItem = {
  id: string;
  webhookId: string;
  eventSlug: string | null;
  dedupKey: string;
  status: WebhookActivityStatus;
  receivedAt: string;
  scheduledAt: string | null;
  processedAt: string | null;
  failureCode: string | null;
  providerMessageId: string | null;
};

export type WebhookActivityResponse = {
  webhookId: string;
  activity: WebhookActivityItem[];
};

export type WebhookEndpointsWorkspace = {
  webhooks: WebhookEndpoint[];
};

export const EMPTY_WEBHOOK_ENDPOINTS_WORKSPACE: WebhookEndpointsWorkspace = {
  webhooks: [],
};

export const WEBHOOK_PROVIDER_PRESET_CARDS: readonly WebhookProviderPresetCard[] = [
  {
    sourceType: "generic",
    title: "Generico",
    description: "Endpoint flexivel para qualquer sistema com payload compativel.",
  },
  {
    sourceType: "getfy",
    title: "Getfy",
    description: "Mesmo webhook generico, com eventos e mapeamento prontos para Getfy.",
  },
  {
    sourceType: "cakto",
    title: "Cakto",
    description: "Mesmo webhook generico, com preset Cakto e compatibilidade documentada.",
  },
] as const;

const EVENT_LABELS: Record<string, string> = {
  pedido_pendente: "Pedido pendente",
  pedido_pago: "Pedido pago",
  envio_acesso: "Envio de acesso",
  pagamento_recusado: "Pagamento recusado",
  pedido_cancelado: "Pedido cancelado",
  reembolso: "Reembolso",
  pix_gerado: "Pix gerado",
  boleto_gerado: "Boleto gerado",
  carrinho_abandonado: "Carrinho abandonado",
  assinatura_criada: "Assinatura criada",
  assinatura_renovada: "Assinatura renovada",
  assinatura_cancelada: "Assinatura cancelada",
  assinatura_em_atraso: "Assinatura em atraso",
};

export function formatWebhookStatus(status: WebhookEndpointStatus): string {
  return status === "ACTIVE" ? "Ativo" : "Inativo";
}

export function formatWebhookSourceType(sourceType: WebhookSourceType): string {
  switch (sourceType) {
    case "getfy":
      return "Getfy";
    case "cakto":
      return "Cakto";
    case "generic":
    default:
      return "Generico";
  }
}

export function webhookStatusTone(status: WebhookEndpointStatus): "success" | "warning" {
  return status === "ACTIVE" ? "success" : "warning";
}

export function formatWebhookEventLabel(eventSlug: string): string {
  return EVENT_LABELS[eventSlug] ?? eventSlug;
}

export function formatDelaySeconds(delaySeconds: number): string {
  const safeSeconds = Number.isFinite(delaySeconds) && delaySeconds > 0 ? Math.floor(delaySeconds) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function parseDelayText(value: string | number): number {
  const normalized = String(value || "").replace(/[^0-9:]/g, "");
  if (normalized.includes(":")) {
    const [minutes, seconds] = normalized.split(":");
    return Math.max(0, Number(minutes || 0) * 60 + Math.min(59, Number(seconds || 0)));
  }
  return normalized.length <= 2
    ? Number(normalized || 0)
    : Number(normalized.slice(0, -2)) * 60 + Math.min(59, Number(normalized.slice(-2)));
}

export function normalizeDelayText(value: string | number): string {
  const digits = String(value || "").replace(/\D/g, "").slice(-4);
  if (digits === "") return "00:00";
  if (digits.length <= 2) return formatDelaySeconds(Number(digits));
  const minutes = Number(digits.slice(0, -2));
  const seconds = Math.min(59, Number(digits.slice(-2)));
  return formatDelaySeconds((minutes * 60) + seconds);
}

export function getWebhookTokenLabel(webhook: WebhookEndpoint): string {
  return webhook.bearerToken ?? webhook.secretToken ?? webhook.tokenPreview;
}

export function formatWebhookActivityStatus(status: WebhookActivityStatus): string {
  switch (status) {
    case "accepted":
      return "Aceito";
    case "scheduled":
      return "Agendado";
    case "processing":
      return "Processando";
    case "sent":
      return "Enviado";
    case "failed":
      return "Falhou";
    case "rejected":
      return "Rejeitado";
    default:
      return status;
  }
}
