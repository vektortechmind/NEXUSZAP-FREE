"use strict";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://user:pass@localhost:5432/testdb?schema=public";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-with-more-than-32-characters";
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@example.com";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "local-test-password";
process.env.PORT = process.env.PORT || "0";
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || Buffer.alloc(32, 9).toString("base64");

require("ts-node/register/transpile-only");

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const Fastify = require("fastify");
const { WebhookDispatchJobStatus, WebhookEndpointStatus, WebhookProviderSourceType } = require("@prisma/client");
const {
  createInMemoryWebhookIngressStore,
  createWebhookIngressService,
  buildWebhookDedupKey,
} = require("../src/services/integrations/webhookIngress.service.ts");
const { createWebhookRoutes } = require("../src/routes/webhook.routes.ts");
const { createWebhookDispatchWorker } = require("../src/services/integrations/webhookDispatch.worker.ts");
const { hashIntegrationToken } = require("../src/services/integrations/integrationAuth.service.ts");
const {
  createIntegrationIngressService,
  createInMemoryIntegrationIngressStore,
} = require("../src/services/integrations/integrationIngress.service.ts");

function eventSetting(webhookId, eventSlug, overrides = {}) {
  const now = new Date("2026-08-01T12:00:00.000Z");
  return {
    id: `${webhookId}-${eventSlug}`,
    webhookId,
    instanceId: null,
    eventSlug,
    enabled: true,
    delaySeconds: 0,
    useDefaultTemplate: true,
    customTemplateBody: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function webhook({ id, token, status = WebhookEndpointStatus.ACTIVE, sourceType = WebhookProviderSourceType.GENERIC, settings }) {
  return {
    id,
    instanceId: `${id}-instance`,
    tokenHash: hashIntegrationToken(token),
    status,
    sourceType,
    eventSettings: settings,
  };
}

function validPayload(overrides = {}) {
  return {
    customer: {
      name: "Ana",
      phone: "5511999999999",
      email: "ana@example.com",
    },
    order: {
      id: "order-123",
      product: {
        name: "Curso Nexus",
      },
      total: "90,00",
    },
    checkout_link: "https://checkout.exemplo.com/order-123",
    ...overrides,
  };
}

function createHarness() {
  const tokenImmediate = "webhook-token-immediate-1234567890";
  const tokenDelayed = "webhook-token-delayed-1234567890";
  const tokenInactive = "webhook-token-inactive-1234567890";
  const tokenCakto = "webhook-token-cakto-1234567890";
  const store = createInMemoryWebhookIngressStore({
    webhooks: [
      webhook({
        id: "webhook-immediate",
        token: tokenImmediate,
        settings: [
          eventSetting("webhook-immediate", "pedido_pago", {
            customTemplateBody: "Olá {nome_cliente}, aprovado.",
            useDefaultTemplate: false,
          }),
          eventSetting("webhook-immediate", "pedido_cancelado", { enabled: false }),
        ],
      }),
      webhook({
        id: "webhook-delayed",
        token: tokenDelayed,
        settings: [
          eventSetting("webhook-delayed", "pedido_pago", { delaySeconds: 90, instanceId: "webhook-delayed-event-instance" }),
        ],
      }),
      webhook({
        id: "webhook-inactive",
        token: tokenInactive,
        status: WebhookEndpointStatus.DISABLED,
        settings: [
          eventSetting("webhook-inactive", "pedido_pago"),
        ],
      }),
      webhook({
        id: "webhook-cakto",
        token: tokenCakto,
        sourceType: WebhookProviderSourceType.CAKTO,
        settings: [
          eventSetting("webhook-cakto", "pedido_pago"),
          eventSetting("webhook-cakto", "pedido_pendente"),
          eventSetting("webhook-cakto", "carrinho_abandonado"),
          eventSetting("webhook-cakto", "assinatura_criada"),
          eventSetting("webhook-cakto", "assinatura_renovada"),
          eventSetting("webhook-cakto", "assinatura_cancelada"),
          eventSetting("webhook-cakto", "assinatura_em_atraso"),
        ],
      }),
    ],
  });
  const ingressStore = createInMemoryIntegrationIngressStore();
  const ingressService = createIntegrationIngressService(ingressStore);
  const dispatchCalls = [];
  const dispatchRuntimeService = {
    async dispatchEvent(input) {
      dispatchCalls.push(input);
      return {
        providerMessageId: `provider-${dispatchCalls.length}`,
        dispatchLog: {
          id: `dispatch-${dispatchCalls.length}`,
        },
      };
    },
  };
  const service = createWebhookIngressService({
    store,
    ingressService,
    dispatchRuntimeService,
  });

  return {
    tokenImmediate,
    tokenDelayed,
    tokenInactive,
    tokenCakto,
    store,
    ingressStore,
    dispatchCalls,
    service,
  };
}

function assertPayloadFixturesExist() {
  const payloadDir = path.resolve(__dirname, "..", "..", "payloadsgetfy");
  const files = fs.readdirSync(payloadDir).filter((file) => file.endsWith(".md")).join("\n");
  for (const eventSlug of [
    "pedido_pendente",
    "pedido_pago",
    "envio_acesso",
    "pagamento_recusado",
    "pedido_cancelado",
    "reembolso",
    "pix_gerado",
    "boleto_gerado",
    "carrinho_abandonado",
    "assinatura_criada",
    "assinatura_renovada",
    "assinatura_cancelada",
    "assinatura_em_atraso",
  ]) {
    assert.ok(files.includes(eventSlug), `fixture payloadsgetfy deve cobrir ${eventSlug}`);
  }
}

async function runServiceScenarios() {
  const harness = createHarness();
  const now = new Date("2026-08-01T12:00:00.000Z");

  const immediate = await harness.service.receive({
    webhookId: "webhook-immediate",
    bearerToken: harness.tokenImmediate,
    event: "pedido_pago",
    payload: validPayload(),
    timestamp: now.toISOString(),
    dedupKey: "dedup-immediate",
    now,
  });
  assert.equal(immediate.status, "accepted");
  assert.equal(immediate.instanceId, "webhook-immediate-instance");
  assert.equal(harness.dispatchCalls.length, 1);
  assert.equal(harness.dispatchCalls[0].instanceId, "webhook-immediate-instance", "instancia deve vir do webhook");
  assert.deepEqual(harness.dispatchCalls[0].payload.message, { body: "Olá {nome_cliente}, aprovado." }, "template customizado deve virar somente message.body");

  await assert.rejects(
    () => harness.service.receive({
      webhookId: "webhook-immediate",
      bearerToken: harness.tokenImmediate,
      event: "pedido_pago",
      payload: validPayload(),
      timestamp: now.toISOString(),
      dedupKey: "dedup-immediate",
      now,
    }),
    (error) => error.code === "DUPLICATE_WEBHOOK_REQUEST",
  );

  const delayed = await harness.service.receive({
    webhookId: "webhook-delayed",
    bearerToken: harness.tokenDelayed,
    event: "pedido_pago",
    payload: validPayload({ order: { id: "order-delayed", product: { name: "Curso Delay" } } }),
    now,
  });
  assert.equal(delayed.status, "scheduled");
  assert.equal(delayed.instanceId, "webhook-delayed-event-instance");
  assert.equal(delayed.scheduledAt.toISOString(), "2026-08-01T12:01:30.000Z");
  assert.equal(harness.store.jobs.size, 1);
  assert.equal(Array.from(harness.store.jobs.values())[0].instanceId, "webhook-delayed-event-instance", "job deve congelar instancia efetiva do evento");
  assert.equal(harness.dispatchCalls.length, 1, "delay nao deve disparar dentro da request");

  await assert.rejects(
    () => harness.service.receive({
      webhookId: "webhook-missing",
      bearerToken: "token-invalido-1234567890",
      event: "pedido_pago",
      payload: validPayload(),
      now,
    }),
    (error) => error.code === "INVALID_WEBHOOK_TOKEN",
  );

  await assert.rejects(
    () => harness.service.receive({
      webhookId: "webhook-immediate",
      bearerToken: "outro-token-1234567890",
      event: "pedido_pago",
      payload: validPayload({ order: { id: "bearer" } }),
      now,
    }),
    (error) => error.code === "WEBHOOK_BEARER_TOKEN_MISMATCH",
  );

  await assert.rejects(
    () => harness.service.receive({
      webhookId: "webhook-inactive",
      bearerToken: harness.tokenInactive,
      event: "pedido_pago",
      payload: validPayload({ order: { id: "inactive" } }),
      now,
    }),
    (error) => error.code === "INACTIVE_WEBHOOK_ENDPOINT",
  );

  const cakto = await harness.service.receive({
    webhookId: "webhook-cakto",
    bearerToken: harness.tokenCakto,
    event: "purchase_approved",
    payload: {
      data: {
        secret: "cakto-secret",
        customer: { name: "Cliente Cakto", email: "cliente@cakto.com", phone: "+55 (11) 99999-9999" },
        id: "cakto-order-1",
        refId: "REF-123",
        status: "paid",
        amount: 197,
        createdAt: "2026-08-01T12:00:00.000Z",
        paymentMethod: "pix",
        product: { name: "Produto Cakto", id: "prod-1", type: "unique" },
        offer: { id: "offer-1", name: "Oferta Cakto", price: 197 },
        pix: { qrCode: "000201", expirationDate: "2026-08-02T12:00:00.000Z" },
      },
    },
    now,
  });
  assert.equal(cakto.status, "accepted");
  assert.equal(cakto.event, "pedido_pago");
  assert.equal(harness.dispatchCalls.at(-1).payload.customer.phone, "5511999999999");
  assert.equal(harness.dispatchCalls.at(-1).payload.order.id, "cakto-order-1");
  assert.equal(harness.dispatchCalls.at(-1).payload.pix.qrcode, "000201");
  assert.equal(harness.dispatchCalls.at(-1).payload.pix.copy_paste, "000201");
  assert.equal(harness.dispatchCalls.at(-1).payload.checkout_link, null);

  const caktoOfficialEvents = [
    ["subscription_created", "assinatura_criada"],
    ["subscription_renewal_refused", "assinatura_em_atraso"],
    ["openfinance_nubank_gerado", "pedido_pendente"],
    ["initiate_checkout", "pedido_pendente"],
  ];
  for (const [event, expectedSlug] of caktoOfficialEvents) {
    const result = await harness.service.receive({
      webhookId: "webhook-cakto",
      secretToken: harness.tokenCakto,
      event,
      payload: {
        data: {
          secret: harness.tokenCakto,
          customer: { name: "Cliente Cakto", email: "cliente@cakto.com", phone: "11999999999" },
          id: `cakto-${event}`,
          refId: `REF-${event}`,
          status: "pending",
          amount: 197,
          createdAt: "2026-08-01T12:00:00.000Z",
          paymentMethod: "openfinance",
          product: { name: "Produto Cakto", id: "prod-1", type: "unique" },
          offer: { id: "offer-1", name: "Oferta Cakto", price: 197 },
        },
      },
      now,
    });
    assert.equal(result.event, expectedSlug, `evento Cakto ${event} deve normalizar para ${expectedSlug}`);
  }

  await assert.rejects(
    () => harness.service.receive({
      webhookId: "webhook-cakto",
      bearerToken: harness.tokenCakto,
      event: "purchase_approved",
      payload: {
        data: {
          secret: "cakto-secret",
          customer: { name: "Cliente Cakto" },
          id: "cakto-order-sem-telefone",
        },
      },
      now,
    }),
    (error) => error.code === "WEBHOOK_CAKTO_PHONE_MISSING",
  );

  const caktoAbandonment = await harness.service.receive({
    webhookId: "webhook-cakto",
    bearerToken: harness.tokenCakto,
    event: "checkout_abandonment",
    payload: {
      data: {
        secret: "cakto-secret",
        customerName: "Lead Cakto",
        customerEmail: "lead@cakto.com",
        customerCellphone: "34999999999",
        checkoutUrl: "https://pay.cakto.com.br/B8BcHrY",
        product: { name: "Curso Cakto", id: "prod-cakto", type: "unique" },
      },
    },
    now,
  });
  assert.equal(caktoAbandonment.event, "carrinho_abandonado");
  assert.equal(harness.dispatchCalls.at(-1).payload.checkout_link, "https://pay.cakto.com.br/B8BcHrY");
  assert.equal(harness.dispatchCalls.at(-1).payload.customer.phone, "5534999999999");

  await assert.rejects(
    () => harness.service.receive({
      webhookId: "webhook-immediate",
      bearerToken: harness.tokenImmediate,
      event: "pedido_cancelado",
      payload: validPayload({ order: { id: "disabled" } }),
      now,
    }),
    (error) => error.code === "WEBHOOK_EVENT_DISABLED",
  );

  assert.match(buildWebhookDedupKey("pedido_pago", validPayload()), /^pedido_pago:order\.id:order-123$/);
  assert.equal(
    buildWebhookDedupKey("pix_gerado", {
      test: true,
      createdAt: "2026-08-02T12:14:29-03:00",
      order: { id: 90001 },
    }),
    "pix_gerado:test:2026-08-02T12:14:29-03:00",
    "payload de teste deve poder repetir order.id sem cair na deduplicacao de pedido",
  );
  assert.equal(
    buildWebhookDedupKey("pix_gerado", {
      test: true,
      order: { id: 90001, created_at: "2026-08-02T12:15:10-03:00" },
    }),
    "pix_gerado:test:2026-08-02T12:15:10-03:00",
    "payload de teste deve usar order.created_at quando createdAt nao vier na raiz",
  );
  assert.equal(
    buildWebhookDedupKey("pix_gerado", { test: true, createdAt: "2026-08-02T12:14:29-03:00", order: { id: 90001 } }, "manual-dedup"),
    "manual-dedup",
    "dedupKey explicito deve continuar tendo prioridade",
  );

  const worker = createWebhookDispatchWorker({
    store: harness.store,
    ingressService: harness.service,
    intervalMs: 1000,
    batchSize: 10,
  });
  const dispatchCountBeforeWorker = harness.dispatchCalls.length;
  const processed = await worker.runDue(new Date("2026-08-01T12:01:31.000Z"));
  assert.equal(processed, 1);
  assert.equal(harness.dispatchCalls.length, dispatchCountBeforeWorker + 1);
  assert.equal(harness.dispatchCalls.at(-1).instanceId, "webhook-delayed-event-instance", "worker deve usar instancia salva no job");
  const job = Array.from(harness.store.jobs.values())[0];
  assert.equal(job.status, WebhookDispatchJobStatus.SENT);
  assert.equal(job.providerMessageId, `provider-${harness.dispatchCalls.length}`);
}

async function runRouteScenarios() {
  const harness = createHarness();
  const app = Fastify();
  await app.register(createWebhookRoutes({
    ingressService: harness.service,
  }), { prefix: "/api/webhooks" });
  await app.ready();

  const accepted = await app.inject({
    method: "POST",
    url: "/api/webhooks/webhook-immediate",
    headers: {
      authorization: `Bearer ${harness.tokenImmediate}`,
    },
    payload: {
      event: "pedido_pago",
      payload: validPayload({ order: { id: "route-ok", product: { name: "Curso" } } }),
      dedupKey: "route-dedup",
    },
  });
  assert.equal(accepted.statusCode, 202, accepted.body);
  const acceptedPayload = JSON.parse(accepted.body);
  assert.equal(acceptedPayload.success, true);
  assert.equal(acceptedPayload.data.status, "accepted");

  const caktoAccepted = await app.inject({
    method: "POST",
    url: "/api/webhooks/webhook-cakto",
    headers: {
      authorization: `Bearer ${harness.tokenCakto}`,
    },
    payload: {
      event: "purchase_approved",
      secret: "cakto-secret",
      data: {
        customer: { name: "Cliente Cakto", phone: "+55 (11) 99999-9999", email: "cliente@cakto.com" },
        id: "cakto-route-1",
        status: "paid",
        amount: 197,
        product: { name: "Produto Cakto" },
      },
    },
  });
  assert.equal(caktoAccepted.statusCode, 202, caktoAccepted.body);
  assert.equal(JSON.parse(caktoAccepted.body).data.event, "pedido_pago");

  const scheduled = await app.inject({
    method: "POST",
    url: "/api/webhooks/webhook-delayed",
    headers: {
      authorization: `Bearer ${harness.tokenDelayed}`,
    },
    payload: {
      event: "pedido_pago",
      payload: validPayload({ order: { id: "route-delay", product: { name: "Curso" } } }),
    },
  });
  assert.equal(scheduled.statusCode, 202, scheduled.body);
  assert.equal(JSON.parse(scheduled.body).data.status, "scheduled");

  const duplicate = await app.inject({
    method: "POST",
    url: "/api/webhooks/webhook-immediate",
    headers: {
      authorization: `Bearer ${harness.tokenImmediate}`,
    },
    payload: {
      event: "pedido_pago",
      payload: validPayload({ order: { id: "route-ok", product: { name: "Curso" } } }),
      dedupKey: "route-dedup",
    },
  });
  assert.equal(duplicate.statusCode, 409, duplicate.body);
  assert.equal(JSON.parse(duplicate.body).error.code, "DUPLICATE_WEBHOOK_REQUEST");

  const invalid = await app.inject({
    method: "POST",
    url: "/api/webhooks/webhook-missing",
    headers: {
      authorization: "Bearer token-invalido-1234567890",
    },
    payload: {
      event: "pedido_pago",
      payload: validPayload({ order: { id: "route-invalid" } }),
    },
  });
  assert.equal(invalid.statusCode, 401, invalid.body);

  await app.close();
}

(async () => {
  assertPayloadFixturesExist();
  await runServiceScenarios();
  await runRouteScenarios();
  console.log("webhook-ingestion-api: OK");
})().catch((error) => {
  console.error("webhook-ingestion-api:", error);
  process.exit(1);
});
