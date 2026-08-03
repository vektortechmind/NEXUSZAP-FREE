import type { AnyMessageContent } from "@whiskeysockets/baileys";
import type { SendCtaUrlInteractiveResult, SendNativeInteractiveResult } from "../../whatsapp/interactiveSender";
import type { NativeInteractiveButton } from "../../whatsapp/interactivePayloadHelper";
import type { IntegrationNormalizedEventContext } from "./integrationEventCatalog.service";
import type { IntegrationRenderedDispatchTemplate } from "./integrationDispatchTemplate.service";
import { buildDocumentFallbackBody, buildImageFallbackBody } from "./integrationDispatchPayload.helpers";

type RuntimeNativeInteractiveConfig = {
  body: string;
  buttons: NativeInteractiveButton[];
  fallbackText: string;
  automatic: boolean;
};

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function getExperimentalCtaUrlConfig(template: IntegrationRenderedDispatchTemplate): { buttons: Array<{ text: string; url: string }> } | null {
  const cta = template.context.messageOverride?.ctaUrlButton;
  if (!cta?.enabled) return null;
  if (cta.buttons?.length) return { buttons: cta.buttons };

  const url = cta.url ?? template.linkUrl ?? template.context.checkoutLink;
  return url ? { buttons: [{ text: cta.text ?? "Abrir link", url }] } : null;
}

function pushUrlButton(buttons: NativeInteractiveButton[], text: string, url: string | null | undefined) {
  if (!url || !isHttpUrl(url) || buttons.length >= 3) return;
  if (buttons.some((button) => button.kind === "cta_url" && button.url === url)) return;
  buttons.push({ kind: "cta_url", text, url });
}

function pushCopyButton(buttons: NativeInteractiveButton[], text: string, copyCode: string | null | undefined) {
  const normalized = copyCode?.trim();
  if (!normalized || buttons.length >= 3) return;
  buttons.push({ kind: "cta_copy", text, copyCode: normalized });
}

function accessContextUrl(context: IntegrationNormalizedEventContext): string | null {
  const access = context.access && typeof context.access === "object" ? context.access as Record<string, unknown> : null;
  const url = typeof access?.url === "string" ? access.url.trim() : null;
  return url && isHttpUrl(url) ? url : null;
}

function stripInteractiveActionValues(body: string, buttons: NativeInteractiveButton[]): string {
  let next = body;
  for (const button of buttons) {
    const value = button.kind === "cta_url" ? button.url : button.copyCode;
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const lineWithValuePattern = new RegExp(`\\n?[^\\n]*\\n${escaped}`, "g");
    const valuePattern = new RegExp(escaped, "g");
    next = next.replace(lineWithValuePattern, "").replace(valuePattern, "");
  }
  return next.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() || body.trim();
}

function stripInteractiveHintLines(body: string, buttons: NativeInteractiveButton[]): string {
  if (!buttons.some((button) => button.kind === "cta_copy")) return body;
  return body
    .split("\n")
    .filter((line) => !/logo abaixo/i.test(line) && !/c[oó]digo pix/i.test(line) && !/linha digit[aá]vel/i.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim() || body;
}

function buildInteractiveFallbackText(template: IntegrationRenderedDispatchTemplate, content: AnyMessageContent): string {
  if ("text" in content && typeof content.text === "string" && content.text.trim()) return content.text;
  if (template.messageType === "document") return buildDocumentFallbackBody(template);
  if (template.messageType === "image") return buildImageFallbackBody(template);
  return template.body;
}

function getAutomaticNativeInteractiveButtons(template: IntegrationRenderedDispatchTemplate): NativeInteractiveButton[] {
  const buttons: NativeInteractiveButton[] = [];
  const automaticButtons = template.context.messageOverride?.automaticButtons;
  const accessUrl = accessContextUrl(template.context);

  switch (template.eventSlug) {
    case "envio_acesso":
      pushUrlButton(buttons, automaticButtons?.accessText ?? "ACESSAR AREA", accessUrl);
      pushUrlButton(buttons, automaticButtons?.checkoutText ?? "ABRIR CHECKOUT", template.context.checkoutLink && template.context.checkoutLink !== accessUrl ? template.context.checkoutLink : null);
      break;
    case "pedido_pago": pushUrlButton(buttons, "ACESSAR PRODUTO", template.linkUrl ?? template.context.checkoutLink); break;
    case "pix_gerado":
      pushUrlButton(buttons, "ABRIR CHECKOUT", template.linkUrl ?? template.context.checkoutLink);
      pushCopyButton(buttons, "COPIAR CODIGO PIX", template.context.pixCopyPaste);
      break;
    case "boleto_gerado":
      pushUrlButton(buttons, "ABRIR BOLETO", template.documentUrl ?? template.context.boletoUrl);
      pushCopyButton(buttons, "COPIAR BOLETO", template.context.boletoBarcode);
      pushUrlButton(buttons, "ABRIR CHECKOUT", template.context.checkoutLink && template.context.checkoutLink !== template.documentUrl ? template.context.checkoutLink : null);
      break;
    case "pagamento_recusado": pushUrlButton(buttons, "TENTAR NOVAMENTE", template.linkUrl ?? template.context.checkoutLink); break;
    case "carrinho_abandonado": pushUrlButton(buttons, "FINALIZAR COMPRA", template.linkUrl ?? template.context.checkoutLink); break;
    case "assinatura_criada": pushUrlButton(buttons, "ACESSAR ASSINATURA", template.linkUrl ?? template.context.checkoutLink); break;
    case "assinatura_em_atraso": pushUrlButton(buttons, "REGULARIZAR", template.linkUrl ?? template.context.checkoutLink); break;
  }
  return buttons;
}

export function getIntegrationNativeInteractiveConfig(template: IntegrationRenderedDispatchTemplate, content: AnyMessageContent): RuntimeNativeInteractiveConfig | null {
  const ctaUrlConfig = getExperimentalCtaUrlConfig(template);
  const fallbackText = buildInteractiveFallbackText(template, content);
  if (ctaUrlConfig && "text" in content && typeof content.text === "string") {
    return { body: content.text, buttons: ctaUrlConfig.buttons.map((button) => ({ kind: "cta_url", ...button })), fallbackText: content.text, automatic: false };
  }
  const buttons = getAutomaticNativeInteractiveButtons(template);
  if (buttons.length === 0) return null;
  return { body: stripInteractiveHintLines(stripInteractiveActionValues(template.body, buttons), buttons), buttons, fallbackText, automatic: true };
}

export function buildIntegrationMediaInteractiveBody(template: IntegrationRenderedDispatchTemplate): string {
  switch (template.eventSlug) {
    case "pix_gerado": return "Use os botoes abaixo para abrir o checkout ou copiar o Pix.";
    case "boleto_gerado": return "Use os botoes abaixo para abrir ou copiar o boleto.";
    case "pedido_pago": return "Use o botao abaixo para acessar seu produto.";
    case "envio_acesso": return "Use os botoes abaixo para acessar sua area.";
    case "carrinho_abandonado": return "Use o botao abaixo para finalizar sua compra.";
    case "assinatura_criada": return "Use o botao abaixo para acessar sua assinatura.";
    case "assinatura_em_atraso": return "Use o botao abaixo para regularizar sua assinatura.";
    default: return "Use os botoes abaixo para continuar.";
  }
}

export function shouldSkipIntegrationFollowupAfterInteractive(template: IntegrationRenderedDispatchTemplate, interactiveResult: SendNativeInteractiveResult | SendCtaUrlInteractiveResult | null): boolean {
  if (!interactiveResult || interactiveResult.summary.fallbackUsed) return false;
  if (template.eventSlug !== "pix_gerado" && template.eventSlug !== "boleto_gerado") return false;
  return interactiveResult.summary.interactiveButtonKinds.some((kind) => kind === "cta_copy");
}
