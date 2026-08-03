import { type AnyMessageContent, type WASocket, type WAMessage } from "@whiskeysockets/baileys";
import { prisma } from "../../database/prisma";
import { InstanceManager } from "../../whatsapp/InstanceManager";
import {
  sendCtaUrlInteractiveMessage,
  sendNativeInteractiveMessage,
  type SendCtaUrlInteractiveResult,
  type SendNativeInteractiveResult,
} from "../../whatsapp/interactiveSender";
import type { NativeInteractiveButton } from "../../whatsapp/interactivePayloadHelper";
import {
  type IntegrationNormalizedEventContext,
  normalizeIntegrationEventContext,
} from "./integrationEventCatalog.service";
import {
  type IntegrationDispatchMessageType,
  type IntegrationRenderedDispatchTemplate,
  IntegrationDispatchTemplateRenderError,
  renderIntegrationDispatchTemplateFromContext,
} from "./integrationDispatchTemplate.service";
import {
  createIntegrationDispatchLogService,
  createPrismaIntegrationDispatchStore,
  INTEGRATION_DISPATCH_STATUS,
  type IntegrationDispatchLogRecord,
  type IntegrationDispatchStatus,
} from "./integrationDispatchLog.store";
import {
  IntegrationDispatchInstanceNotFoundError,
  IntegrationDispatchInstanceOfflineError,
  IntegrationDispatchRecipientMissingError,
  IntegrationDispatchRuntimeError,
  IntegrationDispatchSendFailedError,
  type IntegrationProviderSendErrorSummary,
} from "./integrationDispatch.errors";
import { resolveIntegrationDispatchRetryState } from "./integrationDispatchRetry.policy";
import { buildDocumentFallbackBody, buildFollowupPayload, buildImageFallbackBody, buildIntegrationDispatchContextInfo, buildLinkBody, buildTextLinkPayload, resolveIntegrationDispatchDeliveryPath } from "./integrationDispatchPayload.helpers";
import {
  buildIntegrationDispatchFailurePayloadSummary,
  buildIntegrationProviderSendErrorSummary,
  sanitizeIntegrationLookupErrorMessage,
  type IntegrationWhatsappLookupSummary,
  type IntegrationWhatsappLookupStatus,
} from "./integrationDispatchFailureSummary.helpers";
import {
  buildIntegrationMediaInteractiveBody,
  getIntegrationNativeInteractiveConfig,
  shouldSkipIntegrationFollowupAfterInteractive,
} from "./integrationDispatchInteractive.helpers";

export {
  createInMemoryIntegrationDispatchStore,
  createIntegrationDispatchLogService,
  createPrismaIntegrationDispatchStore,
  INTEGRATION_DISPATCH_STATUS,
} from "./integrationDispatchLog.store";
export type {
  IntegrationDispatchLogRecord,
  IntegrationDispatchStatus,
  IntegrationDispatchStore,
  PersistIntegrationDispatchLogInput,
  PrismaIntegrationDispatchClient,
} from "./integrationDispatchLog.store";
export {
  IntegrationDispatchInstanceNotFoundError,
  IntegrationDispatchInstanceOfflineError,
  IntegrationDispatchRecipientMissingError,
  IntegrationDispatchRuntimeError,
  IntegrationDispatchSendFailedError,
} from "./integrationDispatch.errors";
export type { IntegrationProviderSendErrorSummary } from "./integrationDispatch.errors";
export { isRetryableIntegrationDispatchError } from "./integrationDispatchRetry.policy";
export type { IntegrationWhatsappLookupSummary, IntegrationWhatsappLookupStatus } from "./integrationDispatchFailureSummary.helpers";

export const DEFAULT_INTEGRATION_DISPATCH_RETRY_MAX_ATTEMPTS = 3;
export const DEFAULT_INTEGRATION_DISPATCH_RETRY_BACKOFF_MS = [30_000, 120_000, 600_000] as const;

export type IntegrationDownloadedImageAsset = {
  buffer: Buffer;
  mimeType: string | null;
};

export type IntegrationDownloadedDocumentAsset = {
  buffer: Buffer;
  mimeType: string | null;
};

export const DEFAULT_INTEGRATION_IMAGE_FETCH_TIMEOUT_MS = 10_000;

export type IntegrationImageFallbackReason =
  | "missing_image_url"
  | "invalid_image_url"
  | "image_download_failed";

export type IntegrationDocumentFallbackReason =
  | "missing_document_url"
  | "invalid_document_url"
  | "document_download_failed";

export type IntegrationSecondaryDispatchStatus =
  | "not_applicable"
  | "skipped_missing_pix_code"
  | "skipped_interactive_button"
  | "sent"
  | "failed_send";

export type IntegrationSecondaryDispatchFailureCode = "send_failed";

export type IntegrationDispatchDeliveryPath =
  | "image_clean"
  | "text_fallback_image"
  | "text_fallback_document"
  | "interactive_cta_url"
  | "text_fallback_interactive_cta_url"
  | "interactive_native"
  | "text_fallback_interactive_native"
  | "document"
  | "link"
  | "text";
export type IntegrationDispatchTransportPayload = AnyMessageContent;

export type IntegrationDispatchInstanceRecord = {
  id: string;
  status: string;
};

export type IntegrationDispatchServiceDeps = {
  eventCatalogService?: Pick<typeof integrationEventCatalogServiceBridge, "normalizeEventContext">;
  templateService?: Pick<typeof integrationDispatchTemplateServiceBridge, "renderTemplateFromContext">;
  logService?: Pick<ReturnType<typeof createIntegrationDispatchLogService>, "persistLog" | "updateLog">;
  instanceLookup?: (instanceId: string) => Promise<IntegrationDispatchInstanceRecord | null>;
  socketLookup?: (instanceId: string) => WASocket | null;
  imageDownloader?: (imageUrl: string) => Promise<IntegrationDownloadedImageAsset>;
  documentDownloader?: (documentUrl: string) => Promise<IntegrationDownloadedDocumentAsset>;
  wait?: (milliseconds: number) => Promise<void>;
};

export type IntegrationSupplementalMessage = {
  id: string;
  body: string;
  position: number;
  delaySeconds: number;
  enabled: boolean;
};

const integrationEventCatalogServiceBridge = {
  normalizeEventContext: normalizeIntegrationEventContext,
};

const integrationDispatchTemplateServiceBridge = {
  renderTemplateFromContext: renderIntegrationDispatchTemplateFromContext,
};

function shouldUseTextLinkDispatch(template: IntegrationRenderedDispatchTemplate): boolean {
  return template.eventSlug === "pedido_pago";
}

export function buildBaileysDispatchPayload(
  template: IntegrationRenderedDispatchTemplate,
  options: {
    imageBuffer?: Buffer | null;
    imageMimeType?: string | null;
    documentBuffer?: Buffer | null;
    documentMimeType?: string | null;
  } = {},
): AnyMessageContent {
  if (template.messageType === "image") {
    if (options.imageBuffer) {
      return {
        image: options.imageBuffer,
        mimetype: options.imageMimeType ?? undefined,
        caption: template.caption ?? template.body,
      };
    }

    return {
      text: buildImageFallbackBody(template),
      contextInfo: buildIntegrationDispatchContextInfo(template),
    };
  }

  const contextInfo = buildIntegrationDispatchContextInfo(template, options.imageBuffer ?? undefined);

  if (template.messageType === "text") {
    return {
      text: template.body,
      contextInfo,
    };
  }

  if (template.messageType === "link") {
    return {
      text: buildLinkBody(template),
      contextInfo,
    };
  }

  if (options.documentBuffer) {
    return {
      document: options.documentBuffer,
      mimetype: options.documentMimeType ?? template.mimeType!,
      fileName: template.fileName ?? undefined,
      caption: template.caption ?? undefined,
      contextInfo,
    };
  }

  return {
    text: buildDocumentFallbackBody(template),
    contextInfo,
  };
}

async function lookupWhatsappRecipient(sock: WASocket, recipientJid: string): Promise<IntegrationWhatsappLookupSummary> {
  const lookupSocket = sock as {
    onWhatsApp?: (...jids: string[]) => Promise<Array<{ exists?: boolean; jid?: string } | undefined>>;
  };

  if (typeof lookupSocket.onWhatsApp !== "function") {
    return {
      whatsappLookupStatus: "unavailable",
      whatsappLookupJid: null,
      whatsappLookupExists: null,
      whatsappLookupError: null,
    };
  }

  try {
    const [result] = await lookupSocket.onWhatsApp(recipientJid);
    const exists = result?.exists === true;
    const jid = typeof result?.jid === "string" && result.jid.trim() ? result.jid : null;
    return {
      whatsappLookupStatus: exists ? "found" : "not_found",
      whatsappLookupJid: jid,
      whatsappLookupExists: exists,
      whatsappLookupError: null,
    };
  } catch (error) {
    return {
      whatsappLookupStatus: "error",
      whatsappLookupJid: null,
      whatsappLookupExists: null,
      whatsappLookupError: sanitizeIntegrationLookupErrorMessage(error),
    };
  }
}

function buildPayloadSummary(
  template: IntegrationRenderedDispatchTemplate,
  content: IntegrationDispatchTransportPayload,
  imageAsset: IntegrationDownloadedImageAsset | null,
  imageFallbackReason: IntegrationImageFallbackReason | null,
  documentAsset: IntegrationDownloadedDocumentAsset | null,
  documentFallbackReason: IntegrationDocumentFallbackReason | null,
  secondaryProviderMessageId: string | null,
  secondaryDispatchFailureCode: IntegrationSecondaryDispatchFailureCode | null,
  whatsappLookup: IntegrationWhatsappLookupSummary | null,
  recipientJid: string | null = template.context.recipientJid,
  interactiveResult: SendCtaUrlInteractiveResult | SendNativeInteractiveResult | null = null,
) {
  const secondaryDispatchStatus: IntegrationSecondaryDispatchStatus = template.followup
    ? shouldSkipIntegrationFollowupAfterInteractive(template, interactiveResult)
      ? "skipped_interactive_button"
      : secondaryDispatchFailureCode
        ? "failed_send"
        : secondaryProviderMessageId
          ? "sent"
          : "failed_send"
    : template.eventSlug === "pix_gerado"
      ? "skipped_missing_pix_code"
      : "not_applicable";

  return {
    ...buildIntegrationDispatchFailurePayloadSummary(template.context, whatsappLookup, null, recipientJid),
    intendedMessageType: template.messageType,
    dispatchedMessageType: resolveDispatchedMessageType(template, content),
    deliveryPath: "image" in content
      ? resolveIntegrationDispatchDeliveryPath(template, content, imageFallbackReason, documentFallbackReason)
      : interactiveResult?.deliveryPath ?? resolveIntegrationDispatchDeliveryPath(template, content, imageFallbackReason, documentFallbackReason),
    title: template.title,
    linkUrl: template.linkUrl,
    documentUrl: template.documentUrl,
    imageUrl: template.imageUrl,
    fileName: template.fileName,
    hasCaption: Boolean(template.caption),
    customBodyUsed: Boolean(template.context.messageOverride?.body),
    customBodyLength: template.context.messageOverride?.bodyLength ?? null,
    customPixFollowupUsed: Boolean(template.context.messageOverride?.pixFollowupBody),
    customPixFollowupLength: template.context.messageOverride?.pixFollowupBodyLength ?? null,
    ctaUrlButtonRequested: Boolean(template.context.messageOverride?.ctaUrlButton?.enabled),
    ctaUrlButtonAttempted: interactiveResult?.summary.attemptedInteractive ?? false,
    ctaUrlButtonFallbackUsed: interactiveResult?.summary.fallbackUsed ?? false,
    ctaUrlButtonError: interactiveResult?.interactiveError ?? null,
    interactiveButtonKinds: interactiveResult?.summary.interactiveButtonKinds ?? [],
    interactiveButtonCount: interactiveResult?.summary.interactiveButtonCount ?? 0,
    hasExternalAdReply: Boolean(template.externalAdReply),
    fallbackWithoutImage: template.messageType === "image" && !imageAsset,
    imageFallbackReason,
    fallbackWithoutDocument: template.messageType === "document" && !documentAsset,
    documentFallbackReason,
    secondaryDispatchKind: template.followup?.type ?? null,
    secondaryDispatchMessageType: template.followup?.messageType ?? null,
    secondaryDispatchStatus,
    secondaryProviderMessageId,
    secondaryDispatchFailureCode,
  };
}

function resolveEffectiveRecipientJid(
  fallbackRecipientJid: string,
  whatsappLookup: IntegrationWhatsappLookupSummary | null,
): string {
  if (whatsappLookup?.whatsappLookupStatus !== "found") return fallbackRecipientJid;
  const lookupJid = whatsappLookup.whatsappLookupJid?.trim();
  return lookupJid || fallbackRecipientJid;
}

function extractProviderMessageId(message: WAMessage | null | undefined): string | null {
  const keyId = message?.key?.id;
  return typeof keyId === "string" && keyId.trim() ? keyId : null;
}

function toTemplateRenderRuntimeError(error: IntegrationDispatchTemplateRenderError): IntegrationDispatchRuntimeError {
  return new IntegrationDispatchRuntimeError(
    error.message,
    error.statusCode ?? 422,
    error.code ?? "INTEGRATION_DISPATCH_TEMPLATE_RENDER_ERROR",
    INTEGRATION_DISPATCH_STATUS.FAILED_TEMPLATE_RENDER,
  );
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function downloadIntegrationImageAsset(
  imageUrl: string,
  options: { timeoutMs?: number } = {},
): Promise<IntegrationDownloadedImageAsset> {
  if (!isHttpUrl(imageUrl)) {
    throw new Error("Invalid integration image URL");
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_INTEGRATION_IMAGE_FETCH_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error("Integration image fetch timeout must be a positive number");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;

  try {
    response = await fetch(imageUrl, {
      headers: {
        Accept: "image/*,*/*;q=0.8",
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error(`Image download failed with status ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (!buffer.byteLength) {
    throw new Error("Downloaded integration image is empty");
  }

  const mimeType = response.headers.get("content-type");
  return {
    buffer,
    mimeType: mimeType && mimeType.trim() ? mimeType : null,
  };
}

export async function downloadIntegrationDocumentAsset(
  documentUrl: string,
  options: { timeoutMs?: number } = {},
): Promise<IntegrationDownloadedDocumentAsset> {
  if (!isHttpUrl(documentUrl)) {
    throw new Error("Invalid integration document URL");
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_INTEGRATION_IMAGE_FETCH_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error("Integration document fetch timeout must be a positive number");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;

  try {
    response = await fetch(documentUrl, {
      headers: {
        Accept: "application/pdf,application/octet-stream,*/*;q=0.8",
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error(`Document download failed with status ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (!buffer.byteLength) {
    throw new Error("Downloaded integration document is empty");
  }

  const mimeType = response.headers.get("content-type");
  return {
    buffer,
    mimeType: mimeType && mimeType.trim() ? mimeType : null,
  };
}

function resolveDispatchedMessageType(
  template: IntegrationRenderedDispatchTemplate,
  content: IntegrationDispatchTransportPayload,
): IntegrationDispatchMessageType {
  if ("image" in content) return "image";
  if ("document" in content) return "document";
  if (template.messageType === "link") return "link";
  return "text";
}

function resolveRetryState(error: IntegrationDispatchRuntimeError, attemptCount: number, now: Date) {
  return resolveIntegrationDispatchRetryState(error, attemptCount, now, DEFAULT_INTEGRATION_DISPATCH_RETRY_MAX_ATTEMPTS, DEFAULT_INTEGRATION_DISPATCH_RETRY_BACKOFF_MS);
}

export function createIntegrationDispatchRuntimeService(deps: IntegrationDispatchServiceDeps = {}) {
  const eventCatalogService = deps.eventCatalogService ?? integrationEventCatalogServiceBridge;
  const templateService = deps.templateService ?? integrationDispatchTemplateServiceBridge;
  const logService = deps.logService ?? integrationDispatchLogService;
  const instanceLookup = deps.instanceLookup ?? (async (instanceId: string) => prisma.instance.findUnique({ where: { id: instanceId }, select: { id: true, status: true } }));
  const socketLookup = deps.socketLookup ?? ((instanceId: string) => InstanceManager.get(instanceId));
  const imageDownloader = deps.imageDownloader ?? downloadIntegrationImageAsset;
  const documentDownloader = deps.documentDownloader ?? downloadIntegrationDocumentAsset;
  const wait = deps.wait ?? ((milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds)));

  function renderSupplementalBody(body: string, context: IntegrationNormalizedEventContext): string {
    const order = context.raw.order && typeof context.raw.order === "object" ? context.raw.order as Record<string, unknown> : {};
    const access = context.access ?? {};
    const accessValue = (key: string) => typeof access[key] === "string" ? access[key] : null;
    const values: Record<string, string | null> = {
      nome_cliente: context.name, cliente_nome: context.name, email_cliente: context.email, telefone_cliente: context.phone,
      nome_produto: context.productName, produto_nome: context.productName, valor: context.total, moeda: null,
      id_pedido: typeof order.id === "string" || typeof order.id === "number" ? String(order.id) : null,
      status_pedido: null, link_checkout: context.checkoutLink, link_acesso: accessValue("url"), usuario_acesso: accessValue("username"), login_acesso: accessValue("login"),
      email_acesso: accessValue("email"), senha_acesso: accessValue("password") ?? accessValue("temporaryPassword"), plataforma_acesso: accessValue("platform"), instrucoes_acesso: accessValue("instructions"), acesso_expira_em: accessValue("expiresAt"),
      pix: context.pixCopyPaste, boleto_vencimento: context.boletoExpire, boleto_linha_digitavel: context.boletoBarcode, boleto_link: context.boletoUrl,
    };
    return body.replace(/\{([a-z_]+)\}/g, (token, key: string) => values[key] ?? token);
  }

  async function dispatchSupplementalMessages(input: { ingressLogId?: string | null; credentialId?: string | null; instanceId: string; eventSlug: string; dedupKey?: string | null; payload: Record<string, unknown>; messages: readonly IntegrationSupplementalMessage[] }) {
    const context = eventCatalogService.normalizeEventContext(input.eventSlug, input.payload) as IntegrationNormalizedEventContext;
    const instance = await instanceLookup(input.instanceId);
    const sock = instance?.status === "CONNECTED" ? socketLookup(input.instanceId) : null;
    if (!context.recipientJid || !sock) return [];
    const whatsappLookup = await lookupWhatsappRecipient(sock, context.recipientJid);
    const recipientJid = resolveEffectiveRecipientJid(context.recipientJid, whatsappLookup);
    const logs = [];
    for (const message of [...input.messages].filter((item) => item.enabled).sort((left, right) => left.position - right.position)) {
      const dispatchLog = await logService.persistLog({ ingressLogId: input.ingressLogId ?? null, credentialId: input.credentialId ?? null, instanceId: input.instanceId, eventSlug: input.eventSlug, dedupKey: input.dedupKey ?? null, recipientJid, dispatchStatus: INTEGRATION_DISPATCH_STATUS.PENDING_RUNTIME, retryAttemptCount: 1, payloadSummary: { eventSlug: input.eventSlug, supplementalMessageId: message.id, position: message.position } });
      try {
        if (message.delaySeconds > 0) await wait(message.delaySeconds * 1000);
        const sent = await sock.sendMessage(recipientJid, { text: renderSupplementalBody(message.body, context) });
        logs.push(await logService.updateLog(dispatchLog.id, { dispatchStatus: INTEGRATION_DISPATCH_STATUS.SENT, messageType: "text", providerMessageId: extractProviderMessageId(sent as WAMessage | null | undefined), retryable: false, payloadSummary: { eventSlug: input.eventSlug, supplementalMessageId: message.id, position: message.position } }));
      } catch (error) {
        logs.push(await logService.updateLog(dispatchLog.id, { dispatchStatus: INTEGRATION_DISPATCH_STATUS.ERROR, failureCode: "INTEGRATION_SUPPLEMENTAL_MESSAGE_SEND_FAILED", retryable: false, payloadSummary: { eventSlug: input.eventSlug, supplementalMessageId: message.id, position: message.position, error: buildIntegrationProviderSendErrorSummary(error) } }));
      }
    }
    return logs;
  }

  async function executeDispatch(input: {
    dispatchLog: IntegrationDispatchLogRecord;
    instanceId: string;
    eventSlug: string;
    payload: Record<string, unknown>;
    attemptCount: number;
  }) {
    const context = eventCatalogService.normalizeEventContext(input.eventSlug, input.payload) as IntegrationNormalizedEventContext;
    let whatsappLookup: IntegrationWhatsappLookupSummary | null = null;
    let effectiveRecipientJid = context.recipientJid;

    try {
      if (!context.recipientJid) {
        throw new IntegrationDispatchRecipientMissingError(context.eventSlug);
      }

      const instance = await instanceLookup(input.instanceId);
      if (!instance) {
        throw new IntegrationDispatchInstanceNotFoundError(input.instanceId);
      }

      const sock = socketLookup(input.instanceId);
      if (instance.status !== "CONNECTED" || !sock) {
        throw new IntegrationDispatchInstanceOfflineError(input.instanceId);
      }

      whatsappLookup = await lookupWhatsappRecipient(sock, context.recipientJid);
      effectiveRecipientJid = resolveEffectiveRecipientJid(context.recipientJid, whatsappLookup);
      await logService.updateLog(input.dispatchLog.id, {
        recipientJid: effectiveRecipientJid,
        payloadSummary: buildIntegrationDispatchFailurePayloadSummary(context, whatsappLookup, null, effectiveRecipientJid),
      });

      let template: IntegrationRenderedDispatchTemplate;
      try {
        template = templateService.renderTemplateFromContext(context);
      } catch (error) {
        if (error instanceof IntegrationDispatchTemplateRenderError) {
          throw toTemplateRenderRuntimeError(error);
        }
        throw error;
      }

      let imageAsset: IntegrationDownloadedImageAsset | null = null;
      let imageFallbackReason: IntegrationImageFallbackReason | null = null;
      let documentAsset: IntegrationDownloadedDocumentAsset | null = null;
      let documentFallbackReason: IntegrationDocumentFallbackReason | null = null;
      const shouldUseTextLinkPath = shouldUseTextLinkDispatch(template);

      if (template.messageType === "image" && !shouldUseTextLinkPath) {
        if (!template.imageUrl) {
          imageFallbackReason = "missing_image_url";
        } else if (!isHttpUrl(template.imageUrl)) {
          imageFallbackReason = "invalid_image_url";
        } else {
          try {
            imageAsset = await imageDownloader(template.imageUrl);
          } catch {
            imageFallbackReason = "image_download_failed";
          }
        }
      }

      if (template.messageType === "document") {
        if (!template.documentUrl) {
          documentFallbackReason = "missing_document_url";
        } else if (!isHttpUrl(template.documentUrl)) {
          documentFallbackReason = "invalid_document_url";
        } else {
          try {
            documentAsset = await documentDownloader(template.documentUrl);
          } catch {
            documentFallbackReason = "document_download_failed";
          }
        }
      }

      const content = shouldUseTextLinkPath
        ? buildTextLinkPayload(template)
        : buildBaileysDispatchPayload(template, {
          imageBuffer: imageAsset?.buffer ?? null,
          imageMimeType: imageAsset?.mimeType ?? null,
          documentBuffer: documentAsset?.buffer ?? null,
          documentMimeType: documentAsset?.mimeType ?? null,
        });

      try {
        let providerMessageId: string | null;
        let secondaryProviderMessageId: string | null = null;
        let secondaryDispatchFailureCode: IntegrationSecondaryDispatchFailureCode | null = null;
        let interactiveResult: SendCtaUrlInteractiveResult | SendNativeInteractiveResult | null = null;
        const nativeInteractiveConfig = getIntegrationNativeInteractiveConfig(template, content);
        const shouldPreservePrimaryMedia = "image" in content;

        if (nativeInteractiveConfig && shouldPreservePrimaryMedia) {
          if (typeof sock.relayMessage === "function" && typeof sock.waUploadToServer === "function" && imageAsset) {
            interactiveResult = await sendNativeInteractiveMessage(sock, effectiveRecipientJid, {
              body: nativeInteractiveConfig.body,
              buttons: nativeInteractiveConfig.buttons,
            }, {
              fallbackText: buildIntegrationMediaInteractiveBody(template),
              headerImageBuffer: imageAsset.buffer,
              headerImageMimeType: imageAsset.mimeType,
            });
            providerMessageId = interactiveResult.providerMessageId ?? interactiveResult.fallbackProviderMessageId ?? null;
          } else {
            const sentMessage = await sock.sendMessage(effectiveRecipientJid, content);
            providerMessageId = extractProviderMessageId(sentMessage as WAMessage | null | undefined);

            if (typeof sock.relayMessage === "function") {
              interactiveResult = await sendNativeInteractiveMessage(sock, effectiveRecipientJid, {
                body: buildIntegrationMediaInteractiveBody(template),
                buttons: nativeInteractiveConfig.buttons,
              }, { fallbackText: buildIntegrationMediaInteractiveBody(template) });
              secondaryProviderMessageId = interactiveResult.providerMessageId ?? interactiveResult.fallbackProviderMessageId ?? null;
            }
          }
        } else if (nativeInteractiveConfig) {
          if (nativeInteractiveConfig.automatic) {
            interactiveResult = await sendNativeInteractiveMessage(sock, effectiveRecipientJid, {
              body: nativeInteractiveConfig.body,
              buttons: nativeInteractiveConfig.buttons,
            }, { fallbackText: nativeInteractiveConfig.fallbackText });
          } else {
            const urlButtons = nativeInteractiveConfig.buttons
              .filter((button): button is Extract<NativeInteractiveButton, { kind: "cta_url" }> => button.kind === "cta_url")
              .map((button) => ({ text: button.text, url: button.url, useWebview: button.useWebview }));
            interactiveResult = await sendCtaUrlInteractiveMessage(sock, effectiveRecipientJid, {
              body: nativeInteractiveConfig.body,
              buttons: urlButtons,
            }, { fallbackText: nativeInteractiveConfig.fallbackText });
          }
          providerMessageId = interactiveResult.providerMessageId ?? interactiveResult.fallbackProviderMessageId ?? null;
        } else {
          const sentMessage = await sock.sendMessage(effectiveRecipientJid, content);
          providerMessageId = extractProviderMessageId(sentMessage as WAMessage | null | undefined);
        }

        const followupPayload = shouldSkipIntegrationFollowupAfterInteractive(template, interactiveResult) ? null : buildFollowupPayload(template);
        if (followupPayload) {
          try {
            const followupMessage = await sock.sendMessage(effectiveRecipientJid, followupPayload);
            secondaryProviderMessageId = extractProviderMessageId(followupMessage as WAMessage | null | undefined);
          } catch {
            secondaryDispatchFailureCode = "send_failed";
          }
        }

        const finalLog = await logService.updateLog(input.dispatchLog.id, {
          recipientJid: effectiveRecipientJid,
          messageType: resolveDispatchedMessageType(template, content),
          dispatchStatus: INTEGRATION_DISPATCH_STATUS.SENT,
          failureCode: null,
          providerMessageId,
          retryable: false,
          nextRetryAt: null,
          lastRetryError: null,
          retryLockedAt: null,
          retryExhaustedAt: null,
          payloadSummary: buildPayloadSummary(template, content, imageAsset, imageFallbackReason, documentAsset, documentFallbackReason, secondaryProviderMessageId, secondaryDispatchFailureCode, whatsappLookup, effectiveRecipientJid, interactiveResult),
        });

        return {
          context,
          template,
          content,
          providerMessageId,
          secondaryProviderMessageId,
          dispatchLog: finalLog,
        };
      } catch (error) {
        throw new IntegrationDispatchSendFailedError(context.eventSlug, buildIntegrationProviderSendErrorSummary(error));
      }
    } catch (error) {
      if (error instanceof IntegrationDispatchRuntimeError) {
        error.dispatchLogId = input.dispatchLog.id;
        const providerSendError = error instanceof IntegrationDispatchSendFailedError ? error.providerSendError : null;
        const retryState = resolveRetryState(error, input.attemptCount, new Date());
        await logService.updateLog(input.dispatchLog.id, {
          recipientJid: effectiveRecipientJid,
          dispatchStatus: error.dispatchStatus,
          failureCode: error.code,
          retryable: retryState.retryable,
          retryAttemptCount: input.attemptCount,
          nextRetryAt: retryState.nextRetryAt,
          lastRetryError: retryState.lastRetryError,
          retryLockedAt: retryState.retryLockedAt,
          retryExhaustedAt: retryState.retryExhaustedAt,
          payloadSummary: buildIntegrationDispatchFailurePayloadSummary(context, whatsappLookup, providerSendError, effectiveRecipientJid),
        });
        throw error;
      }

      const runtimeError = new IntegrationDispatchRuntimeError(
        "Erro interno ao executar dispatch de integração.",
        500,
        "INTEGRATION_DISPATCH_RUNTIME_ERROR",
        INTEGRATION_DISPATCH_STATUS.ERROR,
      );
      const retryState = resolveRetryState(runtimeError, input.attemptCount, new Date());
      await logService.updateLog(input.dispatchLog.id, {
        recipientJid: effectiveRecipientJid,
        dispatchStatus: INTEGRATION_DISPATCH_STATUS.ERROR,
        failureCode: runtimeError.code,
        retryable: retryState.retryable,
        retryAttemptCount: input.attemptCount,
        nextRetryAt: retryState.nextRetryAt,
        lastRetryError: retryState.lastRetryError,
        retryLockedAt: retryState.retryLockedAt,
        retryExhaustedAt: retryState.retryExhaustedAt,
        payloadSummary: buildIntegrationDispatchFailurePayloadSummary(context, whatsappLookup, null, effectiveRecipientJid),
      });
      throw error;
    }
  }

  return {
    buildBaileysPayload: buildBaileysDispatchPayload,
    async dispatchEvent(input: {
      ingressLogId?: string | null;
      credentialId?: string | null;
      instanceId: string;
      eventSlug: string;
      dedupKey?: string | null;
      payload: Record<string, unknown>;
      extraMessages?: readonly IntegrationSupplementalMessage[];
    }) {
      const context = eventCatalogService.normalizeEventContext(input.eventSlug, input.payload) as IntegrationNormalizedEventContext;
      const dispatchLog = await logService.persistLog({
        ingressLogId: input.ingressLogId ?? null,
        credentialId: input.credentialId ?? null,
        instanceId: input.instanceId,
        eventSlug: input.eventSlug,
        dedupKey: input.dedupKey ?? null,
        recipientJid: context.recipientJid,
        dispatchStatus: INTEGRATION_DISPATCH_STATUS.PENDING_RUNTIME,
        retryAttemptCount: 1,
        payloadSummary: { eventSlug: input.eventSlug },
      });

      const result = await executeDispatch({
        dispatchLog,
        instanceId: input.instanceId,
        eventSlug: input.eventSlug,
        payload: input.payload,
        attemptCount: 1,
      });
      const supplementalDispatchLogs = input.extraMessages?.length
        ? await dispatchSupplementalMessages({ ...input, messages: input.extraMessages })
        : [];
      return { ...result, supplementalDispatchLogs };
    },
    async retryDispatch(input: {
      dispatchLog: IntegrationDispatchLogRecord;
      payload: Record<string, unknown>;
    }) {
      if (!input.dispatchLog.instanceId || !input.dispatchLog.eventSlug) {
        throw new IntegrationDispatchRuntimeError(
          "Dispatch de integração sem instanceId/eventSlug para retry.",
          422,
          "INTEGRATION_DISPATCH_RETRY_CONTEXT_INVALID",
          INTEGRATION_DISPATCH_STATUS.ERROR,
        );
      }

      const attemptCount = input.dispatchLog.retryAttemptCount + 1;
      const pendingLog = await logService.updateLog(input.dispatchLog.id, {
        dispatchStatus: INTEGRATION_DISPATCH_STATUS.PENDING_RUNTIME,
        failureCode: null,
        providerMessageId: null,
        retryAttemptCount: attemptCount,
        nextRetryAt: null,
        retryLockedAt: new Date(),
      });

      return executeDispatch({
        dispatchLog: pendingLog,
        instanceId: input.dispatchLog.instanceId,
        eventSlug: input.dispatchLog.eventSlug,
        payload: input.payload,
        attemptCount,
      });
    },
  };
}

export const prismaIntegrationDispatchStore = createPrismaIntegrationDispatchStore(prisma);
export const integrationDispatchLogService = createIntegrationDispatchLogService(prismaIntegrationDispatchStore);
export const integrationDispatchRuntimeService = createIntegrationDispatchRuntimeService();
