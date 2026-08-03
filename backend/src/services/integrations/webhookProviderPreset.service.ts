import { WebhookProviderSourceType } from "@prisma/client";
import { normalizeOperationalPhoneDigits } from "../../utils/phoneNormalization";
import {
  SUPPORTED_INTEGRATION_EVENT_SLUGS,
  type SupportedIntegrationEventSlug,
} from "./integrationEventCatalog.service";

export type WebhookProviderPresetSeed = {
  eventSlug: SupportedIntegrationEventSlug;
  enabled: boolean;
  delaySeconds: number;
  useDefaultTemplate: boolean;
  customTemplateBody: string | null;
};

export class InvalidWebhookProviderPresetError extends Error {
  statusCode = 400;
  code = "WEBHOOK_PROVIDER_PRESET_INVALID";

  constructor(message = "Preset de webhook inválido.") {
    super(message);
    this.name = "WEBHOOK_PROVIDER_PRESET_INVALID";
  }
}

export class InvalidWebhookProviderPayloadError extends Error {
  statusCode = 422;
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = code;
    this.code = code;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function getByPath(source: unknown, path: string): unknown {
  let current = source;
  for (const key of path.split(".")) {
    if (!current || typeof current !== "object" || !(key in current)) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function firstDefined(source: unknown, paths: string[]): unknown {
  for (const path of paths) {
    const value = getByPath(source, path);
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

function normalizeString(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim();
  return normalized || null;
}

function normalizeUrl(value: unknown): string | null {
  const normalized = normalizeString(value);
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function isSupportedEventSlug(value: string): value is SupportedIntegrationEventSlug {
  return (SUPPORTED_INTEGRATION_EVENT_SLUGS as readonly string[]).includes(value);
}

const GETFY_TEMPLATE_OVERRIDES: Partial<Record<SupportedIntegrationEventSlug, string>> = {
  pix_gerado: [
    "*Pix gerado*",
    "Olá {nome_cliente}, seu pedido do *{nome_produto}* está aguardando pagamento.",
    "Valor: {valor}",
    "Use o código Pix enviado na próxima mensagem para concluir.",
  ].join("\n\n"),
  pedido_pago: [
    "*Pagamento aprovado*",
    "Olá {nome_cliente}, seu pedido do *{nome_produto}* foi confirmado.",
    "Em breve você recebe as informações de acesso.",
  ].join("\n\n"),
  envio_acesso: [
    "*Acesso liberado*",
    "Olá {nome_cliente}, seu acesso ao *{nome_produto}* está pronto.",
    "Acesse: {link_acesso}",
  ].join("\n\n"),
};

const CAKTO_TEMPLATE_OVERRIDES: Partial<Record<SupportedIntegrationEventSlug, string>> = {
  pedido_pago: [
    "*Compra aprovada*",
    "Olá {nome_cliente}, sua compra do *{nome_produto}* foi aprovada.",
    "Se o acesso for reenviado pela Cakto, este evento pode chegar novamente; o NexusZAP aplica deduplicação por pedido e evento.",
  ].join("\n\n"),
  envio_acesso: [
    "*Acesso Cakto*",
    "Olá {nome_cliente}, seu acesso ao *{nome_produto}* foi liberado.",
    "Acesse pelo link informado: {link_acesso}",
  ].join("\n\n"),
  pagamento_recusado: [
    "*Pagamento recusado*",
    "Olá {nome_cliente}, não conseguimos aprovar o pagamento do *{nome_produto}*.",
    "Você pode tentar novamente pelo checkout: {link_checkout}",
  ].join("\n\n"),
};

const CAKTO_EVENT_ALIASES: Record<string, SupportedIntegrationEventSlug> = {
  purchase_approved: "pedido_pago",
  purchase_refused: "pagamento_recusado",
  pix_gerado: "pix_gerado",
  boleto_gerado: "boleto_gerado",
  openfinance_nubank_gerado: "pedido_pendente",
  picpay_gerado: "pedido_pendente",
  initiate_checkout: "pedido_pendente",
  refund: "reembolso",
  chargeback: "reembolso",
  subscription_created: "assinatura_criada",
  subscription_canceled: "assinatura_cancelada",
  subscription_renewed: "assinatura_renovada",
  subscription_renewal_refused: "assinatura_em_atraso",
  checkout_abandonment: "carrinho_abandonado",
  order_approved: "pedido_pago",
  paid_order: "pedido_pago",
  payment_refused: "pagamento_recusado",
  order_canceled: "pedido_cancelado",
  purchase_canceled: "pedido_cancelado",
  refunded: "reembolso",
};

export function normalizeWebhookProviderSourceType(value: unknown): WebhookProviderSourceType {
  if (value === undefined || value === null || value === "") return WebhookProviderSourceType.GENERIC;
  const normalized = String(value).trim().toUpperCase();
  if (normalized === WebhookProviderSourceType.GENERIC) return WebhookProviderSourceType.GENERIC;
  if (normalized === WebhookProviderSourceType.GETFY) return WebhookProviderSourceType.GETFY;
  if (normalized === WebhookProviderSourceType.CAKTO) return WebhookProviderSourceType.CAKTO;
  throw new InvalidWebhookProviderPresetError(`Preset de webhook não suportado: ${value}.`);
}

export function formatWebhookProviderSourceType(sourceType: WebhookProviderSourceType): "generic" | "getfy" | "cakto" {
  if (sourceType === WebhookProviderSourceType.GETFY) return "getfy";
  if (sourceType === WebhookProviderSourceType.CAKTO) return "cakto";
  return "generic";
}

export function getWebhookProviderPresetSeeds(sourceType: WebhookProviderSourceType): WebhookProviderPresetSeed[] {
  const overrides = sourceType === WebhookProviderSourceType.GETFY
    ? GETFY_TEMPLATE_OVERRIDES
    : sourceType === WebhookProviderSourceType.CAKTO
      ? CAKTO_TEMPLATE_OVERRIDES
      : {};

  return SUPPORTED_INTEGRATION_EVENT_SLUGS.map((eventSlug) => {
    const customTemplateBody = overrides[eventSlug] ?? null;
    return {
      eventSlug,
      enabled: true,
      delaySeconds: 0,
      useDefaultTemplate: !customTemplateBody,
      customTemplateBody,
    };
  });
}

function normalizeCaktoEvent(event: string): SupportedIntegrationEventSlug {
  const normalized = event.trim();
  if (isSupportedEventSlug(normalized)) return normalized;
  const alias = CAKTO_EVENT_ALIASES[normalized];
  if (alias) return alias;
  throw new InvalidWebhookProviderPayloadError("WEBHOOK_CAKTO_EVENT_UNSUPPORTED", `Evento Cakto não suportado: ${event}.`);
}

function getCaktoPhone(payload: Record<string, unknown>): string | null {
  return normalizeString(firstDefined(payload, [
    "customer.phone",
    "customerCellphone",
    "buyer.phone",
    "client.phone",
    "order.customer.phone",
    "order.buyer.phone",
    "phone",
  ]));
}

function normalizeCaktoPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const root = asRecord(payload.data) ?? payload;
  const customer = asRecord(root.customer) ?? asRecord(root.buyer) ?? asRecord(root.client) ?? asRecord(getByPath(root, "order.customer")) ?? {};
  const product = asRecord(root.product) ?? asRecord(getByPath(root, "order.product")) ?? {};
  const offer = asRecord(root.offer) ?? asRecord(getByPath(root, "order.offer")) ?? {};
  const order = asRecord(root.order) ?? asRecord(root.purchase) ?? {};
  const subscription = asRecord(root.subscription) ?? {};
  const access = asRecord(root.access) ?? asRecord(root.access_link) ?? {};
  const pix = asRecord(root.pix) ?? {};
  const boleto = asRecord(root.boleto) ?? {};
  const checkoutSession = asRecord(root.checkout_session) ?? {};
  const tracking = asRecord(root.tracking) ?? {};
  const phone = getCaktoPhone(root);
  const phoneDigits = normalizeOperationalPhoneDigits(phone);

  if (!phoneDigits) {
    throw new InvalidWebhookProviderPayloadError("WEBHOOK_CAKTO_PHONE_MISSING", "Payload Cakto não possui telefone válido para disparo.");
  }

  const checkoutLink = normalizeString(firstDefined(root, ["checkoutUrl", "checkout_link", "checkoutLink", "checkout.url", "order.checkout_url"]));
  const orderId = normalizeString(firstDefined(root, ["order.id", "id", "purchase.id", "refId", "transaction.id"]));
  const amount = firstDefined(root, ["order.amount", "order.total", "purchase.amount", "amount", "baseAmount", "total"]);
  const paymentMethod = normalizeString(firstDefined(root, ["paymentMethod", "payment.method", "order.paymentMethod"]));
  const customerName = normalizeString(firstDefined(root, ["customer.name", "customerName", "buyer.name", "client.name", "order.customer.name"])) ?? normalizeString((customer as Record<string, unknown>).name);
  const customerEmail = normalizeString(firstDefined(root, ["customer.email", "customerEmail", "buyer.email", "client.email", "order.customer.email"])) ?? normalizeString((customer as Record<string, unknown>).email);
  const customerCpf = normalizeString(firstDefined(root, ["customer.cpf", "customer.docNumber", "customer.doc_number", "docNumber", "doc_number", "order.customer.cpf"]));
  const productName = normalizeString(firstDefined(root, ["product.name", "order.product.name", "offer.name", "item.name"])) ?? normalizeString((product as Record<string, unknown>).name);
  const productId = normalizeString(firstDefined(root, ["product.id", "order.product.id"])) ?? normalizeString((product as Record<string, unknown>).id);
  const productType = normalizeString(firstDefined(root, ["product.type", "order.product.type"])) ?? normalizeString((product as Record<string, unknown>).type);
  const subscriptionPlan = asRecord(root.subscription_plan) ?? asRecord(subscription.subscription_plan) ?? null;
  const pixQrcode = normalizeString(firstDefined(root, ["pix.qrCode", "pix.qrcode"]));
  const pixCopyPaste = normalizeString(firstDefined(root, ["pix.copy_paste", "pix.copyPaste"])) ?? pixQrcode;
  const pixTransactionId = normalizeString(firstDefined(root, ["pix.transaction_id", "pix.transactionId"]));
  const boletoAmount = normalizeString(firstDefined(root, ["boleto.amount", "amount"]));
  const boletoExpireAt = normalizeString(firstDefined(root, ["boleto.expirationDate", "boleto.expire_at", "expirationDate", "expire_at"]));
  const boletoBarcode = normalizeString(firstDefined(root, ["boleto.barcode", "barcode"]));
  const boletoPdfUrl = normalizeUrl(firstDefined(root, ["boleto.boletoUrl", "boleto.pdf_url", "boleto.pdfUrl", "boletoUrl"]));

  return {
    ...root,
    secret: normalizeString(root.secret) ?? normalizeString(payload.secret),
    customer: {
      ...customer,
      name: customerName,
      email: customerEmail,
      phone: phoneDigits,
      cpf: customerCpf ?? normalizeString((customer as Record<string, unknown>).cpf) ?? null,
    },
    order: {
      ...order,
      id: normalizeString((order as Record<string, unknown>).id) ?? orderId,
      status: normalizeString(firstDefined(root, ["order.status", "purchase.status", "status"])),
      amount,
      total: firstDefined(root, ["order.total", "total", "baseAmount"]) ?? amount,
      createdAt: normalizeString(firstDefined(root, ["createdAt", "order.createdAt", "order.created_at"])),
      paidAt: normalizeString(firstDefined(root, ["paidAt", "order.paidAt"])),
      paymentMethod,
      paymentMethodName: normalizeString(firstDefined(root, ["paymentMethodName", "payment.methodName"])),
      couponCode: firstDefined(root, ["couponCode", "order.couponCode"]),
      product: {
        ...product,
        id: productId ?? normalizeString((product as Record<string, unknown>).id),
        name: productName ?? normalizeString((product as Record<string, unknown>).name),
        type: productType ?? normalizeString((product as Record<string, unknown>).type),
      },
      offer: {
        ...offer,
        id: normalizeString((offer as Record<string, unknown>).id) ?? normalizeString(firstDefined(root, ["offer.id"])),
        name: normalizeString((offer as Record<string, unknown>).name) ?? normalizeString(firstDefined(root, ["offer.name"])),
        price: firstDefined(root, ["offer.price"]),
      },
      subscription_plan: subscriptionPlan,
    },
    product: {
      ...product,
      id: productId ?? normalizeString((product as Record<string, unknown>).id),
      name: productName ?? normalizeString((product as Record<string, unknown>).name),
      type: productType ?? normalizeString((product as Record<string, unknown>).type),
    },
    access: {
      ...access,
      url: normalizeString(firstDefined(root, ["access.url", "access_link", "accessLink", "order.access_url"])),
      login: normalizeString(firstDefined(root, ["access.login", "login"])),
      email: normalizeString(firstDefined(root, ["access.email", "accessEmail"])),
      username: normalizeString(firstDefined(root, ["access.username", "username"])),
      password: normalizeString(firstDefined(root, ["access.password", "password"])),
    },
    checkout_session: {
      ...checkoutSession,
      name: customerName ?? normalizeString((checkoutSession as Record<string, unknown>).name) ?? null,
      email: customerEmail ?? normalizeString((checkoutSession as Record<string, unknown>).email) ?? null,
      phone: phoneDigits,
      checkoutUrl: checkoutLink,
      product: {
        ...(asRecord(checkoutSession.product) ?? {}),
        id: productId ?? normalizeString((asRecord(checkoutSession.product) ?? {}).id),
        name: productName ?? normalizeString((asRecord(checkoutSession.product) ?? {}).name),
        type: productType ?? normalizeString((asRecord(checkoutSession.product) ?? {}).type),
      },
    },
    subscription: {
      ...subscription,
      product: {
        ...(asRecord(subscription.product) ?? {}),
        id: productId ?? normalizeString((asRecord(subscription.product) ?? {}).id),
        name: productName ?? normalizeString((asRecord(subscription.product) ?? {}).name),
        type: productType ?? normalizeString((asRecord(subscription.product) ?? {}).type),
      },
      subscription_plan: subscriptionPlan,
    },
    pix: pixQrcode || pixCopyPaste || pixTransactionId ? {
      ...pix,
      qrcode: pixQrcode,
      copy_paste: pixCopyPaste,
      transaction_id: pixTransactionId,
    } : null,
    boleto: boletoAmount || boletoExpireAt || boletoBarcode || boletoPdfUrl ? {
      ...boleto,
      amount: boletoAmount,
      expire_at: boletoExpireAt,
      barcode: boletoBarcode,
      pdf_url: boletoPdfUrl,
    } : null,
    payment: paymentMethod ? {
      ...(asRecord(root.payment) ?? {}),
      method: paymentMethod,
      gateway: normalizeString(firstDefined(root, ["payment.gateway"])),
      gateway_transaction_id: normalizeString(firstDefined(root, ["payment.gateway_transaction_id"])),
    } : asRecord(root.payment) ?? {},
    tracking: Object.keys(tracking).length > 0 ? tracking : undefined,
    checkout_link: checkoutLink,
    checkoutUrl: checkoutLink,
    customerName,
    customerEmail,
    customerCellphone: phoneDigits,
    subscription_period: firstDefined(root, ["subscription_period"]),
    baseAmount: firstDefined(root, ["baseAmount"]),
    paymentMethod,
    paymentMethodName: normalizeString(firstDefined(root, ["paymentMethodName", "payment.methodName"])),
    status: normalizeString(firstDefined(root, ["status"])),
    createdAt: normalizeString(firstDefined(root, ["createdAt"])),
  };
}

export function normalizeWebhookProviderEvent(input: {
  sourceType: WebhookProviderSourceType;
  event: string;
  payload: Record<string, unknown>;
}): { event: SupportedIntegrationEventSlug | string; payload: Record<string, unknown> } {
  if (input.sourceType === WebhookProviderSourceType.CAKTO) {
    return {
      event: normalizeCaktoEvent(input.event),
      payload: normalizeCaktoPayload(input.payload),
    };
  }

  return {
    event: input.event,
    payload: input.payload,
  };
}
