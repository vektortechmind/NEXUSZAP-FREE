import { type AnyMessageContent } from "@whiskeysockets/baileys";
import type { IntegrationRenderedDispatchTemplate } from "./integrationDispatchTemplate.service";
import type {
  IntegrationDispatchDeliveryPath,
  IntegrationDispatchTransportPayload,
  IntegrationDocumentFallbackReason,
  IntegrationImageFallbackReason,
} from "./integrationDispatchRuntime.service";

export function buildLinkBody(template: IntegrationRenderedDispatchTemplate): string {
  return `${template.body}\n\n${template.linkUrl ?? ""}`.trim();
}

export function buildImageFallbackBody(template: IntegrationRenderedDispatchTemplate): string {
  return template.linkUrl ? buildLinkBody(template) : template.body;
}

export function buildDocumentFallbackBody(template: IntegrationRenderedDispatchTemplate): string {
  return template.documentUrl ? `${template.body}\n\n↗ *Abrir boleto*\n${template.documentUrl}`.trim() : template.body;
}

export function buildTextLinkPayload(template: IntegrationRenderedDispatchTemplate): AnyMessageContent {
  return { text: buildLinkBody(template) };
}

export function buildFollowupPayload(template: IntegrationRenderedDispatchTemplate): AnyMessageContent | null {
  return template.followup ? { text: template.followup.body } : null;
}

export function buildIntegrationDispatchContextInfo(template: IntegrationRenderedDispatchTemplate, thumbnail?: Buffer): { externalAdReply: { title: string; body: string; sourceUrl: string; mediaType: 1; thumbnail?: Buffer } } | undefined {
  if (!template.externalAdReply) return undefined;
  return { externalAdReply: { ...template.externalAdReply, thumbnail: thumbnail ?? undefined } };
}

export function resolveIntegrationDispatchDeliveryPath(
  template: IntegrationRenderedDispatchTemplate,
  content: IntegrationDispatchTransportPayload,
  imageFallbackReason: IntegrationImageFallbackReason | null,
  documentFallbackReason: IntegrationDocumentFallbackReason | null = null,
): IntegrationDispatchDeliveryPath {
  if ("image" in content) return "image_clean";
  if ("document" in content) return "document";
  if (imageFallbackReason) return "text_fallback_image";
  if (documentFallbackReason) return "text_fallback_document";
  if (template.messageType === "link") return "link";
  return "text";
}
