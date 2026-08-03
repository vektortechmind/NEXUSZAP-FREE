import { redactSensitiveText, safeErrorMessage } from "../../utils/redaction";
import type { IntegrationNormalizedEventContext } from "./integrationEventCatalog.service";
import type { IntegrationProviderSendErrorSummary } from "./integrationDispatch.errors";

export type IntegrationWhatsappLookupStatus = "found" | "not_found" | "error" | "unavailable";

export type IntegrationWhatsappLookupSummary = {
  whatsappLookupStatus: IntegrationWhatsappLookupStatus;
  whatsappLookupJid: string | null;
  whatsappLookupExists: boolean | null;
  whatsappLookupError: string | null;
};

function sanitizeRedactedSecretLabels(value: string): string {
  return value.replace(/\b(?:authorization|token|password|api[_-]?key|secret|cookie)\s*[:=]\s*\[REDACTED\]/gi, "[REDACTED]");
}

export function sanitizeIntegrationLookupErrorMessage(error: unknown): string {
  return sanitizeRedactedSecretLabels(safeErrorMessage(error, "Falha ao consultar WhatsApp"));
}

function sanitizeProviderErrorText(value: string | null, maxLength = 300): string | null {
  if (!value?.trim()) return null;
  return sanitizeRedactedSecretLabels(redactSensitiveText(value.trim(), maxLength));
}

function readErrorProperty(error: unknown, property: string): unknown {
  if (!error || (typeof error !== "object" && typeof error !== "function")) return null;
  return (error as Record<string, unknown>)[property];
}

function stringFromErrorProperty(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

export function buildIntegrationProviderSendErrorSummary(error: unknown): IntegrationProviderSendErrorSummary {
  const code = stringFromErrorProperty(readErrorProperty(error, "code"))
    ?? stringFromErrorProperty(readErrorProperty(error, "statusCode"))
    ?? stringFromErrorProperty(readErrorProperty(error, "status"));
  const type = error instanceof Error && error.name && error.name !== "Error"
    ? error.name
    : stringFromErrorProperty(readErrorProperty(error, "name"));

  return {
    providerSendErrorCode: sanitizeProviderErrorText(code, 120),
    providerSendErrorType: sanitizeProviderErrorText(type, 120),
    providerSendErrorMessage: sanitizeRedactedSecretLabels(safeErrorMessage(error, "Falha do provider no sendMessage")),
  };
}

function buildProviderSendErrorPayloadSummary(providerSendError: IntegrationProviderSendErrorSummary | null) {
  return {
    providerSendErrorCode: providerSendError?.providerSendErrorCode ?? null,
    providerSendErrorType: providerSendError?.providerSendErrorType ?? null,
    providerSendErrorMessage: providerSendError?.providerSendErrorMessage ?? null,
  };
}

function buildWhatsappLookupPayloadSummary(whatsappLookup: IntegrationWhatsappLookupSummary | null) {
  return {
    whatsappLookupStatus: whatsappLookup?.whatsappLookupStatus ?? null,
    whatsappLookupJid: whatsappLookup?.whatsappLookupJid ?? null,
    whatsappLookupExists: whatsappLookup?.whatsappLookupExists ?? null,
    whatsappLookupError: whatsappLookup?.whatsappLookupError ?? null,
  };
}

export function buildIntegrationDispatchFailurePayloadSummary(
  context: IntegrationNormalizedEventContext,
  whatsappLookup: IntegrationWhatsappLookupSummary | null,
  providerSendError: IntegrationProviderSendErrorSummary | null = null,
  recipientJid: string | null = context.recipientJid,
) {
  return {
    eventSlug: context.eventSlug,
    rawPhone: context.phone,
    normalizedPhone: context.phoneDigits,
    recipientJid,
    ...buildWhatsappLookupPayloadSummary(whatsappLookup),
    ...buildProviderSendErrorPayloadSummary(providerSendError),
  };
}
