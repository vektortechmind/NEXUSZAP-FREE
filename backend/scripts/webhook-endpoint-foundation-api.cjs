"use strict";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://user:pass@localhost:5432/testdb?schema=public";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-with-more-than-32-characters";
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@example.com";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "local-test-password";
process.env.PORT = process.env.PORT || "0";
process.env.APP_URL = process.env.APP_URL || "https://painel.exemplo.com";
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || Buffer.alloc(32, 8).toString("base64");

require("ts-node/register/transpile-only");

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const Fastify = require("fastify");
const { IntegrationDispatchStatus, IntegrationIngressStatus, WebhookDispatchJobStatus, WebhookEndpointStatus, WebhookProviderSourceType } = require("@prisma/client");
const {
  SUPPORTED_INTEGRATION_EVENT_SLUGS,
} = require("../src/services/integrations/integrationEventCatalog.service.ts");
const {
  buildWebhookPublicUrl,
  buildWebhookRuntimePayload,
  createInMemoryWebhookEndpointStore,
  createWebhookEndpointService,
  InvalidWebhookEndpointInputError,
  WebhookEndpointInstanceNotFoundError,
} = require("../src/services/integrations/webhookEndpoint.service.ts");
const {
  createWebhookEndpointRoutes,
} = require("../src/routes/webhook-endpoint.routes.ts");
const {
  caktoResendAccessContract,
  resendCaktoOrderAccess,
} = require("../src/services/integrations/caktoResendAccess.service.ts");
const {
  normalizeWebhookProviderEvent,
} = require("../src/services/integrations/webhookProviderPreset.service.ts");
const {
  WEBHOOK_DEFAULT_TEMPLATE_BODIES,
} = require("../src/services/integrations/webhookTemplate.service.ts");

function read(relativePath) {
  return fs.readFileSync(path.resolve(__dirname, "..", relativePath), "utf8");
}

function assertPrismaContracts() {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260801120000_webhook_endpoint_foundation/migration.sql");
  const notes = read("prisma/migrations/20260801120000_webhook_endpoint_foundation/README.md");
  const overrideMigration = read("prisma/migrations/20260802193000_webhook_event_instance_override/migration.sql");
  const overrideNotes = read("prisma/migrations/20260802193000_webhook_event_instance_override/README.md");

  assert.ok(schema.includes("enum WebhookEndpointStatus"), "schema deve declarar status de webhook");
  assert.ok(schema.includes("enum WebhookProviderSourceType"), "schema deve declarar origem visual do webhook");
  assert.ok(schema.includes("model WebhookEndpoint"), "schema deve persistir webhook");
  assert.ok(schema.includes("sourceType     WebhookProviderSourceType @default(GENERIC)"), "schema deve persistir sourceType com default GENERIC");
  assert.ok(schema.includes("model WebhookEventSetting"), "schema deve persistir configuracao por evento");
  assert.ok(schema.includes("instanceId      String?"), "schema deve permitir override opcional por evento");
  assert.ok(schema.includes("tokenHash      String                @unique"), "token deve ser validado por hash unico");
  assert.ok(schema.includes("@@unique([webhookId, eventSlug])"), "evento deve ser unico por webhook");
  assert.ok(!schema.includes("deletedAt      DateTime?"), "webhook nao deve ter arquivamento/soft delete");

  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS \"WebhookEndpoint\""), "migration deve criar tabela de webhook");
  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS \"WebhookEventSetting\""), "migration deve criar tabela de eventos");
  assert.ok(migration.includes("CREATE UNIQUE INDEX IF NOT EXISTS \"WebhookEndpoint_tokenHash_key\""), "migration deve indexar hash do token");
  assert.ok(migration.includes("CHECK (\"delaySeconds\" >= 0)"), "migration deve impedir delay negativo");
  assert.ok(!migration.includes("\"deletedAt\""), "migration nao deve criar arquivamento");
  assert.ok(notes.includes("## Deploy Strategy"), "migration deve documentar deploy");
  assert.ok(notes.includes("## Rollback Strategy"), "migration deve documentar rollback");
  assert.ok(overrideMigration.includes("ADD COLUMN IF NOT EXISTS \"instanceId\" TEXT"), "override migration deve adicionar coluna nullable");
  assert.ok(overrideMigration.includes("ON DELETE SET NULL"), "override migration deve manter integridade sem apagar eventos");
  assert.ok(overrideNotes.includes("Jobs continue storing the effective `instanceId` at receive time"), "override notes devem orientar sobre jobs");

  const sourceMigration = read("prisma/migrations/20260802140000_webhook_provider_source_type/migration.sql");
  assert.ok(sourceMigration.includes("CREATE TYPE \"WebhookProviderSourceType\" AS ENUM ('GENERIC', 'GETFY', 'CAKTO')"), "migration deve criar enum de presets");
  assert.ok(sourceMigration.includes("ADD COLUMN IF NOT EXISTS \"sourceType\""), "migration deve adicionar sourceType sem recriar tabela");
  assert.ok(sourceMigration.includes("DEFAULT 'GENERIC'"), "migration deve manter webhooks existentes como genericos");
}

function createService() {
  const store = createInMemoryWebhookEndpointStore({
    instances: [
      { id: "instance-a", name: "Vendas", slot: 1, status: "CONNECTED" },
      { id: "instance-b", name: "Suporte", slot: 2, status: "DISCONNECTED" },
      { id: "telegram", name: "Telegram", slot: 0, status: "CONNECTED" },
    ],
  });
  return createWebhookEndpointService(store);
}

async function runServiceScenarios() {
  const service = createService();
  const appUrl = "https://api.exemplo.com";
  const created = await service.createEndpoint({
    name: "  Loja Principal  ",
    instanceId: "instance-a",
    appUrl,
    now: new Date("2026-08-01T12:00:00.000Z"),
  });

  assert.equal(created.name, "Loja Principal");
  assert.equal(created.status, WebhookEndpointStatus.ACTIVE);
  assert.equal(created.instanceId, "instance-a");
  assert.equal(created.instanceName, "Vendas");
  assert.ok(created.secretToken, "criacao deve retornar token completo");
  assert.equal(created.bearerToken, created.secretToken, "Bearer token deve ser o token completo emitido");
  assert.equal(created.publicUrl, `https://api.exemplo.com/api/webhooks/${created.id}`);
  assert.equal(created.eventSettings.length, SUPPORTED_INTEGRATION_EVENT_SLUGS.length);
  assert.deepEqual(
    created.eventSettings.map((item) => item.eventSlug),
    SUPPORTED_INTEGRATION_EVENT_SLUGS,
    "seed deve seguir catalogo de eventos suportados",
  );
  assert.ok(created.eventSettings.every((item) => item.enabled && item.delaySeconds === 0 && item.useDefaultTemplate), "eventos devem nascer ativos, delay 0 e template padrao");
  assert.ok(created.eventSettings.every((item) => item.instanceId === null && item.usesDefaultInstance === true), "eventos devem nascer herdando a instancia padrao");
  assert.ok(created.eventSettings.every((item) => item.defaultTemplateBody && item.templateBody), "eventos devem expor template padrao e corpo atual");

  const listed = await service.listEndpoints({ appUrl });
  assert.equal(listed.length, 1);
  assert.equal(listed[0].bearerToken, null, "listagem nao deve reexpor bearer token completo");
  assert.equal(listed[0].secretToken, null, "listagem nao deve reexpor segredo completo");
  assert.equal(listed[0].publicUrl, created.publicUrl, "URL deve continuar estavel com id proprio do webhook");

  const rotated = await service.rotateEndpoint({
    id: created.id,
    appUrl,
    now: new Date("2026-08-01T12:00:30.000Z"),
  });
  assert.ok(rotated.bearerToken, "rotacao deve retornar Bearer token completo");
  assert.equal(rotated.bearerToken, rotated.secretToken, "Bearer token rotacionado deve ser o segredo completo");
  assert.notEqual(rotated.bearerToken, created.bearerToken, "rotacao deve trocar o token");
  assert.equal(rotated.publicUrl, created.publicUrl, "rotacao do Bearer token nao deve alterar a URL");

  const listedAfterRotate = await service.listEndpoints({ appUrl });
  assert.equal(listedAfterRotate[0].bearerToken, null, "listagem apos rotacao nao deve reexpor bearer token completo");
  assert.equal(listedAfterRotate[0].secretToken, null, "listagem apos rotacao nao deve reexpor segredo completo");
  assert.equal(listedAfterRotate[0].publicUrl, created.publicUrl, "URL listada deve permanecer estavel apos rotacao");

  const getfy = await service.createEndpoint({
    name: "Getfy",
    instanceId: "instance-a",
    sourceType: "getfy",
    appUrl,
    now: new Date("2026-08-01T12:00:40.000Z"),
  });
  assert.equal(getfy.sourceType, "getfy");
  assert.equal(getfy.publicUrl, `https://api.exemplo.com/api/webhooks/${getfy.id}`);
  assert.ok(!getfy.publicUrl.includes("getfy"), "URL Getfy nao deve carregar fornecedor");
  const getfyPix = getfy.eventSettings.find((item) => item.eventSlug === "pix_gerado");
  assert.equal(getfyPix.useDefaultTemplate, false, "preset Getfy deve criar template inicial editavel");
  assert.equal(getfyPix.templateBody, WEBHOOK_DEFAULT_TEMPLATE_BODIES.pix_gerado, "preset Getfy deve iniciar com o texto visual padrao");

  const cakto = await service.createEndpoint({
    name: "Cakto",
    instanceId: "instance-a",
    sourceType: WebhookProviderSourceType.CAKTO,
    appUrl,
    now: new Date("2026-08-01T12:00:50.000Z"),
  });
  assert.equal(cakto.sourceType, "cakto");
  assert.equal(cakto.publicUrl, `https://api.exemplo.com/api/webhooks/${cakto.id}`);
  assert.ok(!cakto.publicUrl.includes("cakto"), "URL Cakto nao deve carregar fornecedor");
  const caktoPaid = cakto.eventSettings.find((item) => item.eventSlug === "pedido_pago");
  assert.equal(caktoPaid.useDefaultTemplate, false, "preset Cakto deve criar template inicial editavel");
  assert.equal(caktoPaid.templateBody, WEBHOOK_DEFAULT_TEMPLATE_BODIES.pedido_pago, "preset Cakto deve iniciar com o texto visual padrao");

  const disabled = await service.disableEndpoint({
    id: created.id,
    appUrl,
    now: new Date("2026-08-01T12:01:00.000Z"),
  });
  assert.equal(disabled.status, WebhookEndpointStatus.DISABLED);
  assert.ok(disabled.disabledAt, "desativacao deve registrar data operacional");

  const enabled = await service.enableEndpoint({
    id: created.id,
    appUrl,
    now: new Date("2026-08-01T12:02:00.000Z"),
  });
  assert.equal(enabled.status, WebhookEndpointStatus.ACTIVE);
  assert.equal(enabled.disabledAt, null, "reativacao deve limpar disabledAt");

  const updated = await service.updateEndpoint({
    id: created.id,
    name: "Webhook Atualizado",
    instanceId: "instance-b",
    appUrl,
    now: new Date("2026-08-01T12:03:00.000Z"),
  });
  assert.equal(updated.name, "Webhook Atualizado");
  assert.equal(updated.instanceId, "instance-b");
  assert.equal(updated.instanceStatus, "DISCONNECTED");

  const disabledEvent = await service.updateEventSetting({
    id: created.id,
    eventSlug: "pedido_cancelado",
    enabled: false,
    delaySeconds: 90,
    appUrl,
    now: new Date("2026-08-01T12:03:30.000Z"),
  });
  const disabledEventSetting = disabledEvent.eventSettings.find((item) => item.eventSlug === "pedido_cancelado");
  assert.equal(disabledEventSetting.enabled, false);
  assert.equal(disabledEventSetting.delaySeconds, 90);
  assert.equal(disabledEventSetting.instanceId, null);
  assert.equal(disabledEventSetting.usesDefaultInstance, true);

  const overrideEvent = await service.updateEventSetting({
    id: created.id,
    eventSlug: "pedido_pago",
    instanceId: "instance-a",
    appUrl,
    now: new Date("2026-08-01T12:03:40.000Z"),
  });
  const overrideEventSetting = overrideEvent.eventSettings.find((item) => item.eventSlug === "pedido_pago");
  assert.equal(overrideEventSetting.instanceId, "instance-a");
  assert.equal(overrideEventSetting.instanceName, "Vendas");
  assert.equal(overrideEventSetting.instanceSlot, 1);
  assert.equal(overrideEventSetting.instanceStatus, "CONNECTED");
  assert.equal(overrideEventSetting.usesDefaultInstance, false);

  const resetOverrideEvent = await service.updateEventSetting({
    id: created.id,
    eventSlug: "pedido_pago",
    instanceId: null,
    appUrl,
    now: new Date("2026-08-01T12:03:50.000Z"),
  });
  const resetOverrideEventSetting = resetOverrideEvent.eventSettings.find((item) => item.eventSlug === "pedido_pago");
  assert.equal(resetOverrideEventSetting.instanceId, null);
  assert.equal(resetOverrideEventSetting.usesDefaultInstance, true);

  await assert.rejects(
    () => service.updateEventSetting({
      id: created.id,
      eventSlug: "pedido_pago",
      instanceId: "telegram",
      appUrl,
    }),
    (error) => error instanceof WebhookEndpointInstanceNotFoundError,
  );

  const customTemplate = await service.updateEventTemplate({
    id: created.id,
    eventSlug: "pedido_pago",
    body: "Olá {nome_cliente}, seu pedido foi aprovado.",
    appUrl,
    now: new Date("2026-08-01T12:04:00.000Z"),
  });
  const paidSetting = customTemplate.eventSettings.find((item) => item.eventSlug === "pedido_pago");
  assert.ok(paidSetting, "template de pedido_pago deve existir");
  assert.equal(paidSetting.useDefaultTemplate, false);
  assert.equal(paidSetting.customTemplateBody, "Olá {nome_cliente}, seu pedido foi aprovado.");
  assert.equal(paidSetting.templateBody, "Olá {nome_cliente}, seu pedido foi aprovado.");

  const runtimePayload = buildWebhookRuntimePayload({
    eventSetting: {
      useDefaultTemplate: paidSetting.useDefaultTemplate,
      customTemplateBody: paidSetting.customTemplateBody,
    },
    payload: {
      customer: { name: "Ana" },
      message: {
        cta_url_button: {
          text: "Nao deve ser preservado",
          url: "https://exemplo.com",
        },
      },
    },
  });
  assert.deepEqual(runtimePayload.message, { body: "Olá {nome_cliente}, seu pedido foi aprovado." }, "override deve injetar somente message.body e preservar botoes automaticos do runtime");

  await assert.rejects(
    () => service.updateEventTemplate({
      id: created.id,
      eventSlug: "pedido_pago",
      body: "undefined",
      appUrl,
    }),
    (error) => error.code === "INTEGRATION_CUSTOM_MESSAGE_INVALID",
  );

  await assert.rejects(
    () => service.updateEventTemplate({
      id: created.id,
      eventSlug: "evento_invalido",
      body: "Texto válido",
      appUrl,
    }),
    (error) => error instanceof InvalidWebhookEndpointInputError,
  );

  const restoredTemplate = await service.restoreEventTemplate({
    id: created.id,
    eventSlug: "pedido_pago",
    appUrl,
    now: new Date("2026-08-01T12:05:00.000Z"),
  });
  const restoredPaidSetting = restoredTemplate.eventSettings.find((item) => item.eventSlug === "pedido_pago");
  assert.equal(restoredPaidSetting.useDefaultTemplate, true);
  assert.equal(restoredPaidSetting.customTemplateBody, null);
  assert.equal(restoredPaidSetting.templateBody, restoredPaidSetting.defaultTemplateBody);

  const withExtra = await service.createEventExtraMessage({
    id: created.id,
    eventSlug: "pix_gerado",
    body: "Lembrete para {nome_cliente}: pague seu PIX.",
    delaySeconds: 15,
    appUrl,
  });
  const extra = withExtra.eventSettings.find((item) => item.eventSlug === "pix_gerado").extraMessages[0];
  assert.equal(extra.position, 1, "a primeira mensagem extra deve receber a primeira posição");
  assert.equal(extra.delaySeconds, 15);

  const updatedExtra = await service.updateEventExtraMessage({ id: created.id, eventSlug: "pix_gerado", messageId: extra.id, enabled: false, appUrl });
  assert.equal(updatedExtra.eventSettings.find((item) => item.eventSlug === "pix_gerado").extraMessages[0].enabled, false);
  const withoutExtra = await service.deleteEventExtraMessage({ id: created.id, eventSlug: "pix_gerado", messageId: extra.id, appUrl });
  assert.equal(withoutExtra.eventSettings.find((item) => item.eventSlug === "pix_gerado").extraMessages.length, 0);

  await assert.rejects(
    () => service.createEventExtraMessage({ id: created.id, eventSlug: "pix_gerado", body: "undefined", appUrl }),
    (error) => error.code === "INTEGRATION_CUSTOM_MESSAGE_INVALID",
  );

  await assert.rejects(
    () => service.createEndpoint({ name: "Telegram", instanceId: "telegram", appUrl }),
    (error) => error instanceof WebhookEndpointInstanceNotFoundError,
  );

  const deleted = await service.deleteEndpoint(created.id);
  assert.equal(deleted.deleted, true);
  await service.deleteEndpoint(getfy.id);
  await service.deleteEndpoint(cakto.id);
  assert.equal((await service.listEndpoints({ appUrl })).length, 0);

  assert.equal(buildWebhookPublicUrl({ appUrl: "https://painel.exemplo.com/", webhookId: "webhook-abc" }), "https://painel.exemplo.com/api/webhooks/webhook-abc");
  assert.equal(buildWebhookPublicUrl({ appUrl: "", webhookId: "webhook-abc" }), null);
}

async function runActivityScenarios() {
  const now = new Date("2026-08-01T12:00:00.000Z");
  const store = createInMemoryWebhookEndpointStore({
    instances: [
      { id: "instance-a", name: "Vendas", slot: 1, status: "CONNECTED" },
    ],
    endpoints: [
      {
        id: "webhook-a",
        name: "Checkout",
        instanceId: "instance-a",
        tokenHash: "hash",
        encryptedToken: "encrypted",
        tokenPreview: "prev****iew",
        status: WebhookEndpointStatus.ACTIVE,
        issuedAt: now,
        lastUsedAt: now,
        disabledAt: null,
        createdAt: now,
        updatedAt: now,
        eventSettings: [],
      },
    ],
    activitySources: {
      "webhook-a": {
        replayKeys: [
          {
            id: "replay-a",
            webhookId: "webhook-a",
            dedupKey: "pedido_pago:order.id:123",
            requestTimestamp: now,
            expiresAt: new Date("2026-08-02T12:00:00.000Z"),
            createdAt: now,
          },
          {
            id: "replay-b",
            webhookId: "webhook-a",
            dedupKey: "pedido_cancelado:order.id:456",
            requestTimestamp: new Date("2026-08-01T12:05:00.000Z"),
            expiresAt: new Date("2026-08-02T12:05:00.000Z"),
            createdAt: new Date("2026-08-01T12:05:00.000Z"),
          },
        ],
        jobs: [
          {
            id: "job-b",
            webhookId: "webhook-a",
            ingressLogId: "ingress-b",
            instanceId: "instance-a",
            eventSlug: "pedido_cancelado",
            dedupKey: "pedido_cancelado:order.id:456",
            scheduledAt: new Date("2026-08-01T12:06:30.000Z"),
            status: WebhookDispatchJobStatus.FAILED,
            failureCode: "WEBHOOK_DISPATCH_JOB_FAILED",
            providerMessageId: null,
            processedAt: new Date("2026-08-01T12:06:31.000Z"),
            createdAt: new Date("2026-08-01T12:05:00.000Z"),
          },
        ],
        ingressLogs: [
          {
            id: "ingress-a",
            instanceId: "instance-a",
            eventSlug: "pedido_pago",
            dedupKey: "pedido_pago:order.id:123",
            status: IntegrationIngressStatus.ACCEPTED,
            failureCode: null,
            receivedAt: now,
            processedAt: null,
          },
          {
            id: "ingress-b",
            instanceId: "instance-a",
            eventSlug: "pedido_cancelado",
            dedupKey: "pedido_cancelado:order.id:456",
            status: IntegrationIngressStatus.ACCEPTED,
            failureCode: null,
            receivedAt: new Date("2026-08-01T12:05:00.000Z"),
            processedAt: null,
          },
        ],
        dispatchLogs: [
          {
            id: "dispatch-a",
            ingressLogId: "ingress-a",
            instanceId: "instance-a",
            eventSlug: "pedido_pago",
            dedupKey: "pedido_pago:order.id:123",
            dispatchStatus: IntegrationDispatchStatus.SENT,
            failureCode: null,
            providerMessageId: "provider-a",
            createdAt: new Date("2026-08-01T12:00:03.000Z"),
            processedAt: new Date("2026-08-01T12:00:03.000Z"),
          },
        ],
      },
    },
  });
  const service = createWebhookEndpointService(store);
  const activity = await service.listEndpointActivity({ id: "webhook-a" });

  assert.equal(activity.webhookId, "webhook-a");
  assert.equal(activity.activity.length, 2);
  assert.equal(activity.activity[0].status, "sent");
  assert.equal(activity.activity[0].providerMessageId, "provider-a");
  assert.equal(activity.activity[1].status, "failed");
  assert.equal(activity.activity[1].scheduledAt.toISOString(), "2026-08-01T12:06:30.000Z");
  assert.equal(activity.activity[1].failureCode, "WEBHOOK_DISPATCH_JOB_FAILED");

  await assert.rejects(
    () => service.listEndpointActivity({ id: "missing" }),
    (error) => error.code === "WEBHOOK_ENDPOINT_NOT_FOUND",
  );
}

async function runRouteScenarios() {
  const app = Fastify();
  await app.register(createWebhookEndpointRoutes({
    service: createService(),
    preValidationHook: async () => {},
    getAppUrl: () => "https://painel.exemplo.com",
  }), { prefix: "/api/webhook-endpoints" });
  await app.ready();

  const createResponse = await app.inject({
    method: "POST",
    url: "/api/webhook-endpoints",
    payload: {
      name: "Checkout",
      instanceId: "instance-a",
    },
  });
  assert.equal(createResponse.statusCode, 201, createResponse.body);
  const created = JSON.parse(createResponse.body);
  assert.equal(created.name, "Checkout");
  assert.ok(created.bearerToken);
  assert.ok(created.publicUrl.startsWith("https://painel.exemplo.com/api/webhooks/"));
  assert.equal(created.eventSettings.length, SUPPORTED_INTEGRATION_EVENT_SLUGS.length);

  const listResponse = await app.inject({ method: "GET", url: "/api/webhook-endpoints" });
  assert.equal(listResponse.statusCode, 200, listResponse.body);
  const listed = JSON.parse(listResponse.body);
  assert.equal(listed.webhooks.length, 1);
  assert.equal(listed.webhooks[0].bearerToken, null);
  assert.equal(listed.webhooks[0].publicUrl, created.publicUrl);

  const rotateResponse = await app.inject({ method: "POST", url: `/api/webhook-endpoints/${created.id}/rotate` });
  assert.equal(rotateResponse.statusCode, 200, rotateResponse.body);
  const rotated = JSON.parse(rotateResponse.body);
  assert.ok(rotated.bearerToken);
  assert.notEqual(rotated.bearerToken, created.bearerToken);
  assert.equal(rotated.publicUrl, created.publicUrl);

  const listAfterRotateResponse = await app.inject({ method: "GET", url: "/api/webhook-endpoints" });
  assert.equal(listAfterRotateResponse.statusCode, 200, listAfterRotateResponse.body);
  const listedAfterRotate = JSON.parse(listAfterRotateResponse.body);
  assert.equal(listedAfterRotate.webhooks[0].bearerToken, null);
  assert.equal(listedAfterRotate.webhooks[0].secretToken, null);
  assert.equal(listedAfterRotate.webhooks[0].publicUrl, rotated.publicUrl);

  const activityResponse = await app.inject({ method: "GET", url: `/api/webhook-endpoints/${created.id}/activity` });
  assert.equal(activityResponse.statusCode, 200, activityResponse.body);
  assert.deepEqual(JSON.parse(activityResponse.body), {
    webhookId: created.id,
    activity: [],
  });

  const disableResponse = await app.inject({ method: "POST", url: `/api/webhook-endpoints/${created.id}/disable` });
  assert.equal(disableResponse.statusCode, 200, disableResponse.body);
  assert.equal(JSON.parse(disableResponse.body).status, "DISABLED");

  const enableResponse = await app.inject({ method: "POST", url: `/api/webhook-endpoints/${created.id}/enable` });
  assert.equal(enableResponse.statusCode, 200, enableResponse.body);
  assert.equal(JSON.parse(enableResponse.body).status, "ACTIVE");

  const updateResponse = await app.inject({
    method: "PATCH",
    url: `/api/webhook-endpoints/${created.id}`,
    payload: {
      name: "Checkout Editado",
      instanceId: "instance-b",
      status: "DISABLED",
    },
  });
  assert.equal(updateResponse.statusCode, 200, updateResponse.body);
  const updated = JSON.parse(updateResponse.body);
  assert.equal(updated.name, "Checkout Editado");
  assert.equal(updated.instanceId, "instance-b");
  assert.equal(updated.status, "DISABLED");

  const eventSettingResponse = await app.inject({
    method: "PATCH",
    url: `/api/webhook-endpoints/${created.id}/events/pedido_cancelado`,
    payload: {
      enabled: false,
      delaySeconds: 120,
      instanceId: "instance-a",
    },
  });
  assert.equal(eventSettingResponse.statusCode, 200, eventSettingResponse.body);
  const eventSettingPayload = JSON.parse(eventSettingResponse.body);
  const routeCanceledSetting = eventSettingPayload.eventSettings.find((item) => item.eventSlug === "pedido_cancelado");
  assert.equal(routeCanceledSetting.enabled, false);
  assert.equal(routeCanceledSetting.delaySeconds, 120);
  assert.equal(routeCanceledSetting.instanceId, "instance-a");
  assert.equal(routeCanceledSetting.usesDefaultInstance, false);

  const templateResponse = await app.inject({
    method: "PATCH",
    url: `/api/webhook-endpoints/${created.id}/events/pedido_pago/template`,
    payload: {
      body: "Mensagem customizada para {nome_cliente}",
    },
  });
  assert.equal(templateResponse.statusCode, 200, templateResponse.body);
  const templatePayload = JSON.parse(templateResponse.body);
  const routePaidSetting = templatePayload.eventSettings.find((item) => item.eventSlug === "pedido_pago");
  assert.equal(routePaidSetting.useDefaultTemplate, false);
  assert.equal(routePaidSetting.customTemplateBody, "Mensagem customizada para {nome_cliente}");
  assert.equal(routePaidSetting.templateBody, "Mensagem customizada para {nome_cliente}");

  const invalidTemplateResponse = await app.inject({
    method: "PATCH",
    url: `/api/webhook-endpoints/${created.id}/events/pedido_pago/template`,
    payload: {
      body: "null",
    },
  });
  assert.equal(invalidTemplateResponse.statusCode, 422, invalidTemplateResponse.body);
  assert.equal(JSON.parse(invalidTemplateResponse.body).code, "INTEGRATION_CUSTOM_MESSAGE_INVALID");

  const restoreTemplateResponse = await app.inject({
    method: "POST",
    url: `/api/webhook-endpoints/${created.id}/events/pedido_pago/template/restore`,
  });
  assert.equal(restoreTemplateResponse.statusCode, 200, restoreTemplateResponse.body);
  const restoredPayload = JSON.parse(restoreTemplateResponse.body);
  const restoredRoutePaidSetting = restoredPayload.eventSettings.find((item) => item.eventSlug === "pedido_pago");
  assert.equal(restoredRoutePaidSetting.useDefaultTemplate, true);
  assert.equal(restoredRoutePaidSetting.customTemplateBody, null);
  assert.equal(restoredRoutePaidSetting.templateBody, restoredRoutePaidSetting.defaultTemplateBody);

  const invalidResponse = await app.inject({
    method: "POST",
    url: "/api/webhook-endpoints",
    payload: {
      name: "Sem Instancia",
      instanceId: "missing",
    },
  });
  assert.equal(invalidResponse.statusCode, 404, invalidResponse.body);
  assert.equal(JSON.parse(invalidResponse.body).code, "WEBHOOK_ENDPOINT_INSTANCE_NOT_FOUND");

  const deleteResponse = await app.inject({ method: "DELETE", url: `/api/webhook-endpoints/${created.id}` });
  assert.equal(deleteResponse.statusCode, 200, deleteResponse.body);
  assert.equal(JSON.parse(deleteResponse.body).deleted, true);

  const missingDeleteResponse = await app.inject({ method: "DELETE", url: `/api/webhook-endpoints/${created.id}` });
  assert.equal(missingDeleteResponse.statusCode, 404, missingDeleteResponse.body);

  await app.close();
}

async function runProviderPresetScenarios() {
  const getfy = normalizeWebhookProviderEvent({
    sourceType: WebhookProviderSourceType.GETFY,
    event: "pix_gerado",
    payload: {
      customer: { phone: "5511999999999", name: "Cliente" },
      order: { id: 90001, status: "pending" },
      product: { name: "Produto" },
      pix: { copy_paste: "000201" },
    },
  });
  assert.equal(getfy.event, "pix_gerado");
  assert.equal(getfy.payload.customer.phone, "5511999999999");

  const cakto = normalizeWebhookProviderEvent({
    sourceType: WebhookProviderSourceType.CAKTO,
    event: "purchase_approved",
    payload: {
      data: {
        secret: "cakto-secret",
        customer: { name: "Cliente Cakto", phone: "+55 (11) 99999-9999", email: "cliente@example.com" },
        id: "order-cakto-1",
        status: "paid",
        amount: 197,
        product: { name: "Produto Cakto" },
        access_link: "https://cakto.example/acesso",
      },
    },
  });
  assert.equal(cakto.event, "pedido_pago");
  assert.equal(cakto.payload.customer.phone, "5511999999999");
  assert.equal(cakto.payload.customer.name, "Cliente Cakto");
  assert.equal(cakto.payload.order.id, "order-cakto-1");
  assert.equal(cakto.payload.product.name, "Produto Cakto");
  assert.equal(cakto.payload.access.url, "https://cakto.example/acesso");
  assert.equal(cakto.payload.checkout_link, null);

  const caktoAbandonment = normalizeWebhookProviderEvent({
    sourceType: WebhookProviderSourceType.CAKTO,
    event: "checkout_abandonment",
    payload: {
      data: {
        secret: "cakto-secret",
        customerName: "Lead Cakto",
        customerEmail: "lead@cakto.com",
        customerCellphone: "34999999999",
        checkoutUrl: "https://pay.cakto.com.br/B8BcHrY",
        product: { name: "Curso Cakto" },
      },
    },
  });
  assert.equal(caktoAbandonment.event, "carrinho_abandonado");
  assert.equal(caktoAbandonment.payload.customer.phone, "5534999999999");
  assert.equal(caktoAbandonment.payload.checkout_link, "https://pay.cakto.com.br/B8BcHrY");

  assert.throws(
    () => normalizeWebhookProviderEvent({
      sourceType: WebhookProviderSourceType.CAKTO,
      event: "purchase_approved",
      payload: { buyer: { name: "Sem telefone" }, purchase: { id: "order-cakto-2" } },
    }),
    (error) => error.code === "WEBHOOK_CAKTO_PHONE_MISSING",
  );
}

async function runCaktoResendAccessContractScenarios() {
  assert.equal(caktoResendAccessContract.baseUrl, "https://api.cakto.com.br");
  assert.equal(caktoResendAccessContract.method, "POST");
  assert.equal(caktoResendAccessContract.pathTemplate, "/public_api/orders/{id}/resend_access/");
  assert.equal(caktoResendAccessContract.authHeader, "Authorization: Bearer {access_token}");
  assert.equal(caktoResendAccessContract.requiredScope, "write orders");

  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return {
      status: 200,
      json: async () => ({ detail: "Acesso enviado com sucesso!" }),
    };
  };

  const success = await resendCaktoOrderAccess({
    orderId: "order-123",
    accessToken: "cakto-token",
    fetchImpl,
  });
  assert.deepEqual(success, { status: "success", statusCode: 200, detail: "Acesso enviado com sucesso!" });
  assert.equal(calls[0].url, "https://api.cakto.com.br/public_api/orders/order-123/resend_access/");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, "Bearer cakto-token");
  assert.ok(!("body" in calls[0].init), "endpoint documentado nao exige body");

  for (const [statusCode, status] of [[400, "order_not_paid"], [401, "unauthenticated"], [404, "not_found"]]) {
    const result = await resendCaktoOrderAccess({
      orderId: "order-123",
      accessToken: "cakto-token",
      fetchImpl: async () => ({
        status: statusCode,
        json: async () => ({ detail: `status ${statusCode}` }),
      }),
    });
    assert.equal(result.statusCode, statusCode);
    assert.equal(result.status, status);
    assert.equal(result.detail, `status ${statusCode}`);
  }

  await assert.rejects(
    () => resendCaktoOrderAccess({
      orderId: "order-123",
      accessToken: "cakto-token",
      fetchImpl: async () => ({
        status: 500,
        json: async () => ({ detail: "erro" }),
      }),
    }),
    (error) => error.code === "CAKTO_RESEND_ACCESS_UNDOCUMENTED_STATUS",
  );
}

(async () => {
  assertPrismaContracts();
  await runServiceScenarios();
  await runProviderPresetScenarios();
  await runCaktoResendAccessContractScenarios();
  await runActivityScenarios();
  await runRouteScenarios();
  console.log("webhook-endpoint-foundation-api: OK");
})().catch((error) => {
  console.error("webhook-endpoint-foundation-api:", error);
  process.exit(1);
});
