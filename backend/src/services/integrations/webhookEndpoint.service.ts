import { randomUUID } from "crypto";
import { IntegrationDispatchStatus, IntegrationIngressStatus, Prisma, WebhookDispatchJobStatus, WebhookEndpointStatus, WebhookProviderSourceType, type PrismaClient } from "@prisma/client";
import { prisma } from "../../database/prisma";
import { encryptSecret, maskSecret } from "../crypto.service";
import { TELEGRAM_INSTANCE_SLOT } from "../instances/instance.service";
import {
  normalizeIntegrationCustomMessageBody,
  SUPPORTED_INTEGRATION_EVENT_SLUGS,
  type SupportedIntegrationEventSlug,
} from "./integrationEventCatalog.service";
import {
  generateIntegrationToken,
  hashIntegrationToken,
} from "./integrationAuth.service";
import {
  getWebhookDefaultTemplateBody,
  WEBHOOK_TEMPLATE_VARIABLES,
} from "./webhookTemplate.service";
import {
  formatWebhookProviderSourceType,
  getWebhookProviderPresetSeeds,
  normalizeWebhookProviderSourceType,
  type WebhookProviderPresetSeed,
} from "./webhookProviderPreset.service";
import { mapWebhookEndpointActivity } from "./webhookEndpointActivity.helpers";
import { cloneWebhookEndpoint } from "./webhookEndpointClone.helpers";
export { buildWebhookRuntimePayload } from "./webhookRuntimePayload.helpers";

export type WebhookEndpointRecord = {
  id: string;
  name: string;
  instanceId: string;
  tokenHash: string;
  encryptedToken: string;
  tokenPreview: string;
  status: WebhookEndpointStatus;
  sourceType: WebhookProviderSourceType;
  issuedAt: Date;
  lastUsedAt: Date | null;
  disabledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  instance?: WebhookEndpointInstanceRef | null;
  eventSettings?: WebhookEventSettingRecord[];
};

export type WebhookEventSettingRecord = {
  id: string;
  webhookId: string;
  instanceId: string | null;
  eventSlug: string;
  enabled: boolean;
  delaySeconds: number;
  useDefaultTemplate: boolean;
  customTemplateBody: string | null;
  extraMessages?: Array<Pick<WebhookEventExtraMessageRecord, "id" | "body" | "position" | "delaySeconds" | "enabled">>;
  createdAt: Date;
  updatedAt: Date;
  instance?: WebhookEndpointInstanceRef | null;
};

export type WebhookEventExtraMessageRecord = {
  id: string;
  eventSettingId: string;
  body: string;
  position: number;
  delaySeconds: number;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type WebhookEndpointInstanceRef = {
  id: string;
  name: string;
  slot: number;
  status: string;
};

export type WebhookEndpointView = {
  id: string;
  name: string;
  status: WebhookEndpointStatus;
  sourceType: "generic" | "getfy" | "cakto";
  instanceId: string;
  instanceName: string | null;
  instanceSlot: number | null;
  instanceStatus: string | null;
  publicUrl: string | null;
  tokenPreview: string;
  bearerToken: string | null;
  secretToken: string | null;
  issuedAt: Date;
  lastUsedAt: Date | null;
  disabledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  eventSettings: WebhookEventSettingView[];
};

export type WebhookEventSettingView = {
  id: string;
  eventSlug: SupportedIntegrationEventSlug;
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
  extraMessages: WebhookEventExtraMessageView[];
};

export type WebhookEventExtraMessageView = Omit<WebhookEventExtraMessageRecord, "eventSettingId" | "createdAt" | "updatedAt">;

type WebhookReplayKeyRecord = {
  id: string;
  webhookId: string;
  dedupKey: string;
  requestTimestamp: Date;
  expiresAt: Date;
  createdAt: Date;
};

type WebhookActivityJobRecord = {
  id: string;
  webhookId: string;
  ingressLogId: string | null;
  instanceId: string;
  eventSlug: string;
  dedupKey: string;
  scheduledAt: Date;
  status: WebhookDispatchJobStatus;
  failureCode: string | null;
  providerMessageId: string | null;
  processedAt: Date | null;
  createdAt: Date;
};

type WebhookActivityIngressRecord = {
  id: string;
  instanceId: string | null;
  eventSlug: string | null;
  dedupKey: string | null;
  status: IntegrationIngressStatus;
  failureCode: string | null;
  receivedAt: Date;
  processedAt: Date | null;
};

type WebhookActivityDispatchRecord = {
  id: string;
  ingressLogId: string | null;
  instanceId: string | null;
  eventSlug: string | null;
  dedupKey: string | null;
  dispatchStatus: IntegrationDispatchStatus;
  failureCode: string | null;
  providerMessageId: string | null;
  createdAt: Date;
  processedAt: Date | null;
};

export type WebhookActivityStatus = "accepted" | "scheduled" | "processing" | "sent" | "failed" | "rejected";

export type WebhookActivityItem = {
  id: string;
  webhookId: string;
  eventSlug: string | null;
  dedupKey: string;
  status: WebhookActivityStatus;
  receivedAt: Date;
  scheduledAt: Date | null;
  processedAt: Date | null;
  failureCode: string | null;
  providerMessageId: string | null;
};

type WebhookActivitySources = {
  replayKeys: WebhookReplayKeyRecord[];
  jobs: WebhookActivityJobRecord[];
  ingressLogs: WebhookActivityIngressRecord[];
  dispatchLogs: WebhookActivityDispatchRecord[];
};

export interface WebhookEndpointStore {
  listEndpoints(): Promise<WebhookEndpointRecord[]>;
  findEndpointById(id: string): Promise<WebhookEndpointRecord | null>;
  findInstanceById(instanceId: string): Promise<WebhookEndpointInstanceRef | null>;
  createEndpointWithEventSettings(input: {
    name: string;
    instanceId: string;
    tokenHash: string;
    encryptedToken: string;
    tokenPreview: string;
    status: WebhookEndpointStatus;
    issuedAt: Date;
    sourceType: WebhookProviderSourceType;
    eventSettings: readonly WebhookProviderPresetSeed[];
  }): Promise<WebhookEndpointRecord>;
  updateEndpoint(input: {
    id: string;
    name?: string;
    instanceId?: string;
    status?: WebhookEndpointStatus;
    tokenHash?: string;
    encryptedToken?: string;
    tokenPreview?: string;
    issuedAt?: Date;
    disabledAt?: Date | null;
    now: Date;
  }): Promise<WebhookEndpointRecord | null>;
  deleteEndpoint(id: string): Promise<boolean>;
  updateEventTemplate(input: {
    webhookId: string;
    eventSlug: SupportedIntegrationEventSlug;
    customTemplateBody: string | null;
    useDefaultTemplate: boolean;
    now: Date;
  }): Promise<WebhookEndpointRecord | null>;
  updateEventSetting(input: {
    webhookId: string;
    eventSlug: SupportedIntegrationEventSlug;
    enabled?: boolean;
    delaySeconds?: number;
    instanceId?: string | null;
    now: Date;
  }): Promise<WebhookEndpointRecord | null>;
  createEventExtraMessage(input: { webhookId: string; eventSlug: SupportedIntegrationEventSlug; body: string; delaySeconds: number; enabled: boolean; now: Date }): Promise<WebhookEndpointRecord | null>;
  updateEventExtraMessage(input: { webhookId: string; eventSlug: SupportedIntegrationEventSlug; messageId: string; body?: string; delaySeconds?: number; enabled?: boolean; now: Date }): Promise<WebhookEndpointRecord | null>;
  deleteEventExtraMessage(input: { webhookId: string; eventSlug: SupportedIntegrationEventSlug; messageId: string; now: Date }): Promise<WebhookEndpointRecord | null>;
  listEndpointActivity(input: { webhookId: string; instanceId: string; limit: number }): Promise<WebhookActivitySources>;
}

export class WebhookEndpointNotFoundError extends Error {
  statusCode = 404;
  code = "WEBHOOK_ENDPOINT_NOT_FOUND";

  constructor(message = "Webhook não encontrado.") {
    super(message);
    this.name = "WEBHOOK_ENDPOINT_NOT_FOUND";
  }
}

export class WebhookEndpointInstanceNotFoundError extends Error {
  statusCode = 404;
  code = "WEBHOOK_ENDPOINT_INSTANCE_NOT_FOUND";

  constructor(message = "Instância não encontrada para o webhook.") {
    super(message);
    this.name = "WEBHOOK_ENDPOINT_INSTANCE_NOT_FOUND";
  }
}

export class InvalidWebhookEndpointInputError extends Error {
  statusCode = 400;
  code = "WEBHOOK_ENDPOINT_INVALID";

  constructor(message: string) {
    super(message);
    this.name = "WEBHOOK_ENDPOINT_INVALID";
  }
}

export class WebhookEventSettingNotFoundError extends Error {
  statusCode = 404;
  code = "WEBHOOK_EVENT_SETTING_NOT_FOUND";

  constructor(message = "Configuração de evento do webhook não encontrada.") {
    super(message);
    this.name = "WEBHOOK_EVENT_SETTING_NOT_FOUND";
  }
}

export class WebhookEventExtraMessageNotFoundError extends Error {
  statusCode = 404;
  code = "WEBHOOK_EVENT_EXTRA_MESSAGE_NOT_FOUND";

  constructor(message = "Mensagem extra do evento não encontrada.") {
    super(message);
    this.name = "WEBHOOK_EVENT_EXTRA_MESSAGE_NOT_FOUND";
  }
}

function normalizeWebhookName(value: string): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized) {
    throw new InvalidWebhookEndpointInputError("Nome do webhook é obrigatório.");
  }
  if (normalized.length > 120) {
    throw new InvalidWebhookEndpointInputError("Nome do webhook excede 120 caracteres.");
  }
  return normalized;
}

function isSupportedWebhookEventSlug(value: string): value is SupportedIntegrationEventSlug {
  return (SUPPORTED_INTEGRATION_EVENT_SLUGS as readonly string[]).includes(value);
}

function mapEventSetting(record: WebhookEventSettingRecord): WebhookEventSettingView {
  if (!isSupportedWebhookEventSlug(record.eventSlug)) {
    throw new InvalidWebhookEndpointInputError(`Evento do webhook não suportado: ${record.eventSlug}.`);
  }
  return {
    id: record.id,
    eventSlug: record.eventSlug,
    instanceId: record.instanceId ?? null,
    instanceName: record.instance?.name ?? null,
    instanceSlot: record.instance?.slot ?? null,
    instanceStatus: record.instance?.status ?? null,
    usesDefaultInstance: (record.instanceId ?? null) === null,
    enabled: record.enabled,
    delaySeconds: record.delaySeconds,
    useDefaultTemplate: record.useDefaultTemplate,
    customTemplateBody: record.customTemplateBody,
    defaultTemplateBody: getWebhookDefaultTemplateBody(record.eventSlug),
    templateBody: record.useDefaultTemplate ? getWebhookDefaultTemplateBody(record.eventSlug) : record.customTemplateBody ?? getWebhookDefaultTemplateBody(record.eventSlug),
    templateVariables: WEBHOOK_TEMPLATE_VARIABLES,
    extraMessages: (record.extraMessages ?? [])
      .map(({ id, body, position, delaySeconds, enabled }) => ({ id, body, position, delaySeconds, enabled }))
      .sort((left, right) => left.position - right.position),
  };
}

function buildTokenSeed() {
  const secretToken = generateIntegrationToken();
  return {
    secretToken,
    tokenHash: hashIntegrationToken(secretToken),
    encryptedToken: encryptSecret(secretToken),
    tokenPreview: maskSecret(secretToken),
  };
}

function normalizeWebhookEventSlug(value: string): SupportedIntegrationEventSlug {
  const normalized = value.trim();
  if (!isSupportedWebhookEventSlug(normalized)) {
    throw new InvalidWebhookEndpointInputError(`Evento do webhook não suportado: ${value}.`);
  }
  return normalized;
}

function normalizeDelaySeconds(value: number): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new InvalidWebhookEndpointInputError("Delay do evento deve ser um inteiro maior ou igual a zero.");
  }
  return value;
}

function normalizeBaseUrl(appUrl?: string | null): string | null {
  const normalized = appUrl?.trim().replace(/\/+$/, "");
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    return parsed.origin;
  } catch {
    return null;
  }
}

export function buildWebhookPublicUrl(input: { appUrl?: string | null; webhookId: string }): string | null {
  const baseUrl = normalizeBaseUrl(input.appUrl);
  if (!baseUrl) return null;
  return new URL(`/api/webhooks/${encodeURIComponent(input.webhookId)}`, baseUrl).toString();
}

function mapEndpointView(input: {
  endpoint: WebhookEndpointRecord;
  publicUrl: string | null;
  secretToken?: string | null;
}): WebhookEndpointView {
  const endpoint = input.endpoint;
  return {
    id: endpoint.id,
    name: endpoint.name,
    status: endpoint.status,
    sourceType: formatWebhookProviderSourceType(endpoint.sourceType),
    instanceId: endpoint.instanceId,
    instanceName: endpoint.instance?.name ?? null,
    instanceSlot: endpoint.instance?.slot ?? null,
    instanceStatus: endpoint.instance?.status ?? null,
    publicUrl: input.publicUrl,
    tokenPreview: endpoint.tokenPreview,
    bearerToken: input.secretToken ?? null,
    secretToken: input.secretToken ?? null,
    issuedAt: endpoint.issuedAt,
    lastUsedAt: endpoint.lastUsedAt,
    disabledAt: endpoint.disabledAt,
    createdAt: endpoint.createdAt,
    updatedAt: endpoint.updatedAt,
    eventSettings: (endpoint.eventSettings ?? [])
      .map(mapEventSetting)
      .sort((left, right) => SUPPORTED_INTEGRATION_EVENT_SLUGS.indexOf(left.eventSlug) - SUPPORTED_INTEGRATION_EVENT_SLUGS.indexOf(right.eventSlug)),
  };
}

export function createPrismaWebhookEndpointStore(db: PrismaClient = prisma): WebhookEndpointStore {
  const endpointInclude = {
    instance: {
      select: {
        id: true,
        name: true,
        slot: true,
        status: true,
      },
    },
    eventSettings: {
      orderBy: {
        createdAt: "asc" as const,
      },
      include: {
        instance: {
          select: {
            id: true,
            name: true,
            slot: true,
            status: true,
          },
        },
        extraMessages: { orderBy: { position: "asc" as const } },
      },
    },
  };

  return {
    async listEndpoints() {
      return db.webhookEndpoint.findMany({
        orderBy: [
          { createdAt: "desc" },
        ],
        include: endpointInclude,
      });
    },

    async findEndpointById(id) {
      return db.webhookEndpoint.findUnique({
        where: { id },
        include: endpointInclude,
      });
    },

    async findInstanceById(instanceId) {
      return db.instance.findFirst({
        where: {
          id: instanceId,
          slot: { gt: TELEGRAM_INSTANCE_SLOT },
        },
        select: {
          id: true,
          name: true,
          slot: true,
          status: true,
        },
      });
    },

    async createEndpointWithEventSettings(input) {
      try {
        return await db.$transaction(async (tx) => {
          const endpoint = await tx.webhookEndpoint.create({
            data: {
              name: input.name,
              instanceId: input.instanceId,
              tokenHash: input.tokenHash,
              encryptedToken: input.encryptedToken,
              tokenPreview: input.tokenPreview,
              status: input.status,
              sourceType: input.sourceType,
              issuedAt: input.issuedAt,
              eventSettings: {
                create: input.eventSettings.map((setting) => ({
                  eventSlug: setting.eventSlug,
                  enabled: setting.enabled,
                  delaySeconds: setting.delaySeconds,
                  useDefaultTemplate: setting.useDefaultTemplate,
                  customTemplateBody: setting.customTemplateBody,
                })),
              },
            },
            include: endpointInclude,
          });
          return endpoint;
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new InvalidWebhookEndpointInputError("Token de webhook duplicado. Tente novamente.");
        }
        throw error;
      }
    },

    async updateEndpoint(input) {
      try {
        return await db.webhookEndpoint.update({
          where: { id: input.id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.instanceId !== undefined ? { instanceId: input.instanceId } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.tokenHash !== undefined ? { tokenHash: input.tokenHash } : {}),
            ...(input.encryptedToken !== undefined ? { encryptedToken: input.encryptedToken } : {}),
            ...(input.tokenPreview !== undefined ? { tokenPreview: input.tokenPreview } : {}),
            ...(input.issuedAt !== undefined ? { issuedAt: input.issuedAt } : {}),
            ...(input.disabledAt !== undefined ? { disabledAt: input.disabledAt } : {}),
            updatedAt: input.now,
          },
          include: endpointInclude,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
          return null;
        }
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new InvalidWebhookEndpointInputError("Token de webhook duplicado. Tente novamente.");
        }
        throw error;
      }
    },

    async deleteEndpoint(id) {
      try {
        await db.webhookEndpoint.delete({ where: { id } });
        return true;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
          return false;
        }
        throw error;
      }
    },

    async updateEventTemplate(input) {
      try {
        await db.webhookEventSetting.update({
          where: {
            webhookId_eventSlug: {
              webhookId: input.webhookId,
              eventSlug: input.eventSlug,
            },
          },
          data: {
            customTemplateBody: input.customTemplateBody,
            useDefaultTemplate: input.useDefaultTemplate,
            updatedAt: input.now,
          },
        });
        return db.webhookEndpoint.findUnique({
          where: { id: input.webhookId },
          include: endpointInclude,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
          return null;
        }
        throw error;
      }
    },

    async updateEventSetting(input) {
      try {
        await db.webhookEventSetting.update({
          where: {
            webhookId_eventSlug: {
              webhookId: input.webhookId,
              eventSlug: input.eventSlug,
            },
          },
          data: {
            ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
            ...(input.delaySeconds !== undefined ? { delaySeconds: input.delaySeconds } : {}),
            ...(input.instanceId !== undefined ? { instanceId: input.instanceId } : {}),
            updatedAt: input.now,
          },
        });
        return db.webhookEndpoint.findUnique({
          where: { id: input.webhookId },
          include: endpointInclude,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
          return null;
        }
        throw error;
      }
    },

    async createEventExtraMessage(input) {
      try {
        const setting = await db.webhookEventSetting.findUnique({ where: { webhookId_eventSlug: { webhookId: input.webhookId, eventSlug: input.eventSlug } }, select: { id: true } });
        if (!setting) return null;
        const last = await db.webhookEventExtraMessage.aggregate({ where: { eventSettingId: setting.id }, _max: { position: true } });
        await db.webhookEventExtraMessage.create({ data: { eventSettingId: setting.id, body: input.body, position: (last._max.position ?? 0) + 1, delaySeconds: input.delaySeconds, enabled: input.enabled } });
        return db.webhookEndpoint.findUnique({ where: { id: input.webhookId }, include: endpointInclude });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return null;
        throw error;
      }
    },

    async updateEventExtraMessage(input) {
      const setting = await db.webhookEventSetting.findUnique({ where: { webhookId_eventSlug: { webhookId: input.webhookId, eventSlug: input.eventSlug } }, select: { id: true } });
      if (!setting) return null;
      try {
        const updated = await db.webhookEventExtraMessage.updateMany({ where: { id: input.messageId, eventSettingId: setting.id }, data: { ...(input.body !== undefined ? { body: input.body } : {}), ...(input.delaySeconds !== undefined ? { delaySeconds: input.delaySeconds } : {}), ...(input.enabled !== undefined ? { enabled: input.enabled } : {}), updatedAt: input.now } });
        if (updated.count === 0) return null;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return null;
        throw error;
      }
      return db.webhookEndpoint.findUnique({ where: { id: input.webhookId }, include: endpointInclude });
    },

    async deleteEventExtraMessage(input) {
      const setting = await db.webhookEventSetting.findUnique({ where: { webhookId_eventSlug: { webhookId: input.webhookId, eventSlug: input.eventSlug } }, select: { id: true } });
      if (!setting) return null;
      try {
        const deleted = await db.webhookEventExtraMessage.deleteMany({ where: { id: input.messageId, eventSettingId: setting.id } });
        if (deleted.count === 0) return null;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return null;
        throw error;
      }
      return db.webhookEndpoint.findUnique({ where: { id: input.webhookId }, include: endpointInclude });
    },

    async listEndpointActivity(input) {
      const replayKeys = await db.webhookReplayKey.findMany({
        where: { webhookId: input.webhookId },
        orderBy: { requestTimestamp: "desc" },
        take: input.limit,
      });
      const dedupKeys = replayKeys.map((item) => item.dedupKey);
      if (dedupKeys.length === 0) {
        return {
          replayKeys: [],
          jobs: [],
          ingressLogs: [],
          dispatchLogs: [],
        };
      }

      const [jobs, ingressLogs] = await Promise.all([
        db.webhookDispatchJob.findMany({
          where: {
            webhookId: input.webhookId,
            dedupKey: { in: dedupKeys },
          },
          orderBy: { createdAt: "desc" },
        }),
        db.integrationIngressLog.findMany({
          where: {
            instanceId: input.instanceId,
            dedupKey: { in: dedupKeys },
          },
          orderBy: { receivedAt: "desc" },
        }),
      ]);
      const ingressIds = ingressLogs.map((log) => log.id);
      const dispatchLogs = await db.integrationDispatchLog.findMany({
        where: {
          OR: [
            ...(ingressIds.length > 0 ? [{ ingressLogId: { in: ingressIds } }] : []),
            {
              instanceId: input.instanceId,
              dedupKey: { in: dedupKeys },
            },
          ],
        },
        orderBy: { createdAt: "desc" },
      });

      return { replayKeys, jobs, ingressLogs, dispatchLogs };
    },
  };
}

export function createWebhookEndpointService(store: WebhookEndpointStore) {
  async function ensureInstance(instanceId: string) {
    const instance = await store.findInstanceById(instanceId);
    if (!instance) {
      throw new WebhookEndpointInstanceNotFoundError();
    }
    return instance;
  }

  async function ensureEndpoint(id: string) {
    const endpoint = await store.findEndpointById(id);
    if (!endpoint) {
      throw new WebhookEndpointNotFoundError();
    }
    return endpoint;
  }

  function endpointPublicUrl(endpoint: WebhookEndpointRecord, appUrl?: string | null): string | null {
    return buildWebhookPublicUrl({ appUrl, webhookId: endpoint.id });
  }

  const service = {
    async listEndpoints(input?: { appUrl?: string | null }): Promise<WebhookEndpointView[]> {
      const endpoints = await store.listEndpoints();
      return endpoints.map((endpoint) => mapEndpointView({
        endpoint,
        publicUrl: endpointPublicUrl(endpoint, input?.appUrl),
      }));
    },

    async getEndpoint(input: { id: string; appUrl?: string | null }) {
      const endpoint = await ensureEndpoint(input.id);
      return mapEndpointView({
        endpoint,
        publicUrl: endpointPublicUrl(endpoint, input.appUrl),
      });
    },

    async createEndpoint(input: {
      name: string;
      instanceId: string;
      status?: WebhookEndpointStatus;
      sourceType?: WebhookProviderSourceType | string;
      appUrl?: string | null;
      now?: Date;
    }) {
      await ensureInstance(input.instanceId);
      const now = input.now ?? new Date();
      const tokenSeed = buildTokenSeed();
      const status = input.status ?? WebhookEndpointStatus.ACTIVE;
      const sourceType = normalizeWebhookProviderSourceType(input.sourceType);
      const endpoint = await store.createEndpointWithEventSettings({
        name: normalizeWebhookName(input.name),
        instanceId: input.instanceId,
        tokenHash: tokenSeed.tokenHash,
        encryptedToken: tokenSeed.encryptedToken,
        tokenPreview: tokenSeed.tokenPreview,
        status,
        sourceType,
        issuedAt: now,
        eventSettings: getWebhookProviderPresetSeeds(sourceType),
      });

      return mapEndpointView({
        endpoint,
        publicUrl: buildWebhookPublicUrl({ appUrl: input.appUrl, webhookId: endpoint.id }),
        secretToken: tokenSeed.secretToken,
      });
    },

    async updateEndpoint(input: {
      id: string;
      name?: string;
      instanceId?: string;
      status?: WebhookEndpointStatus;
      appUrl?: string | null;
      now?: Date;
    }) {
      await ensureEndpoint(input.id);
      if (input.instanceId !== undefined) {
        await ensureInstance(input.instanceId);
      }

      const nextStatus = input.status;
      const now = input.now ?? new Date();
      const endpoint = await store.updateEndpoint({
        id: input.id,
        name: input.name !== undefined ? normalizeWebhookName(input.name) : undefined,
        instanceId: input.instanceId,
        status: nextStatus,
        disabledAt: nextStatus === WebhookEndpointStatus.DISABLED ? now : nextStatus === WebhookEndpointStatus.ACTIVE ? null : undefined,
        now,
      });
      if (!endpoint) {
        throw new WebhookEndpointNotFoundError();
      }

      return mapEndpointView({
        endpoint,
        publicUrl: endpointPublicUrl(endpoint, input.appUrl),
      });
    },

    async enableEndpoint(input: { id: string; appUrl?: string | null; now?: Date }) {
      return this.updateEndpoint({
        id: input.id,
        status: WebhookEndpointStatus.ACTIVE,
        appUrl: input.appUrl,
        now: input.now,
      });
    },

    async disableEndpoint(input: { id: string; appUrl?: string | null; now?: Date }) {
      return this.updateEndpoint({
        id: input.id,
        status: WebhookEndpointStatus.DISABLED,
        appUrl: input.appUrl,
        now: input.now,
      });
    },

    async rotateEndpoint(input: { id: string; appUrl?: string | null; now?: Date }) {
      await ensureEndpoint(input.id);
      const now = input.now ?? new Date();
      const tokenSeed = buildTokenSeed();
      const endpoint = await store.updateEndpoint({
        id: input.id,
        tokenHash: tokenSeed.tokenHash,
        encryptedToken: tokenSeed.encryptedToken,
        tokenPreview: tokenSeed.tokenPreview,
        issuedAt: now,
        now,
      });
      if (!endpoint) {
        throw new WebhookEndpointNotFoundError();
      }

      return mapEndpointView({
        endpoint,
        publicUrl: buildWebhookPublicUrl({ appUrl: input.appUrl, webhookId: endpoint.id }),
        secretToken: tokenSeed.secretToken,
      });
    },

    async deleteEndpoint(id: string) {
      const deleted = await store.deleteEndpoint(id);
      if (!deleted) {
        throw new WebhookEndpointNotFoundError();
      }
      return { deleted: true };
    },

    async updateEventTemplate(input: {
      id: string;
      eventSlug: string;
      body: string;
      appUrl?: string | null;
      now?: Date;
    }) {
      await ensureEndpoint(input.id);
      const eventSlug = normalizeWebhookEventSlug(input.eventSlug);
      const normalizedBody = normalizeIntegrationCustomMessageBody(input.body, "template.body");
      const endpoint = await store.updateEventTemplate({
        webhookId: input.id,
        eventSlug,
        customTemplateBody: normalizedBody,
        useDefaultTemplate: false,
        now: input.now ?? new Date(),
      });
      if (!endpoint) {
        throw new WebhookEventSettingNotFoundError();
      }
      return mapEndpointView({
        endpoint,
        publicUrl: endpointPublicUrl(endpoint, input.appUrl),
      });
    },

    async updateEventSetting(input: {
      id: string;
      eventSlug: string;
      enabled?: boolean;
      delaySeconds?: number;
      instanceId?: string | null;
      appUrl?: string | null;
      now?: Date;
    }) {
      await ensureEndpoint(input.id);
      if (input.enabled === undefined && input.delaySeconds === undefined && input.instanceId === undefined) {
        throw new InvalidWebhookEndpointInputError("Informe enabled, delaySeconds ou instanceId para atualizar o evento.");
      }
      if (input.instanceId !== undefined && input.instanceId !== null) {
        await ensureInstance(input.instanceId);
      }
      const eventSlug = normalizeWebhookEventSlug(input.eventSlug);
      const endpoint = await store.updateEventSetting({
        webhookId: input.id,
        eventSlug,
        enabled: input.enabled,
        delaySeconds: input.delaySeconds !== undefined ? normalizeDelaySeconds(input.delaySeconds) : undefined,
        instanceId: input.instanceId,
        now: input.now ?? new Date(),
      });
      if (!endpoint) {
        throw new WebhookEventSettingNotFoundError();
      }
      return mapEndpointView({
        endpoint,
        publicUrl: endpointPublicUrl(endpoint, input.appUrl),
      });
    },

    async restoreEventTemplate(input: {
      id: string;
      eventSlug: string;
      appUrl?: string | null;
      now?: Date;
    }) {
      await ensureEndpoint(input.id);
      const eventSlug = normalizeWebhookEventSlug(input.eventSlug);
      const endpoint = await store.updateEventTemplate({
        webhookId: input.id,
        eventSlug,
        customTemplateBody: null,
        useDefaultTemplate: true,
        now: input.now ?? new Date(),
      });
      if (!endpoint) {
        throw new WebhookEventSettingNotFoundError();
      }
      return mapEndpointView({
        endpoint,
        publicUrl: endpointPublicUrl(endpoint, input.appUrl),
      });
    },

    async createEventExtraMessage(input: { id: string; eventSlug: string; body: string; delaySeconds?: number; enabled?: boolean; appUrl?: string | null; now?: Date }) {
      await ensureEndpoint(input.id);
      const eventSlug = normalizeWebhookEventSlug(input.eventSlug);
      const endpoint = await store.createEventExtraMessage({ webhookId: input.id, eventSlug, body: normalizeIntegrationCustomMessageBody(input.body, "extraMessage.body"), delaySeconds: normalizeDelaySeconds(input.delaySeconds ?? 0), enabled: input.enabled ?? true, now: input.now ?? new Date() });
      if (!endpoint) throw new WebhookEventSettingNotFoundError();
      return mapEndpointView({ endpoint, publicUrl: endpointPublicUrl(endpoint, input.appUrl) });
    },

    async updateEventExtraMessage(input: { id: string; eventSlug: string; messageId: string; body?: string; delaySeconds?: number; enabled?: boolean; appUrl?: string | null; now?: Date }) {
      await ensureEndpoint(input.id);
      if (input.body === undefined && input.delaySeconds === undefined && input.enabled === undefined) throw new InvalidWebhookEndpointInputError("Informe body, delaySeconds ou enabled para atualizar a mensagem extra.");
      const endpoint = await store.updateEventExtraMessage({ webhookId: input.id, eventSlug: normalizeWebhookEventSlug(input.eventSlug), messageId: input.messageId, ...(input.body !== undefined ? { body: normalizeIntegrationCustomMessageBody(input.body, "extraMessage.body") } : {}), ...(input.delaySeconds !== undefined ? { delaySeconds: normalizeDelaySeconds(input.delaySeconds) } : {}), enabled: input.enabled, now: input.now ?? new Date() });
      if (!endpoint) throw new WebhookEventExtraMessageNotFoundError();
      return mapEndpointView({ endpoint, publicUrl: endpointPublicUrl(endpoint, input.appUrl) });
    },

    async deleteEventExtraMessage(input: { id: string; eventSlug: string; messageId: string; appUrl?: string | null; now?: Date }) {
      await ensureEndpoint(input.id);
      const endpoint = await store.deleteEventExtraMessage({ webhookId: input.id, eventSlug: normalizeWebhookEventSlug(input.eventSlug), messageId: input.messageId, now: input.now ?? new Date() });
      if (!endpoint) throw new WebhookEventExtraMessageNotFoundError();
      return mapEndpointView({ endpoint, publicUrl: endpointPublicUrl(endpoint, input.appUrl) });
    },

    async listEndpointActivity(input: { id: string; limit?: number }) {
      const endpoint = await ensureEndpoint(input.id);
      const limit = Math.min(Math.max(Math.floor(input.limit ?? 20), 1), 50);
      const sources = await store.listEndpointActivity({
        webhookId: endpoint.id,
        instanceId: endpoint.instanceId,
        limit,
      });
      return {
        webhookId: endpoint.id,
        activity: mapWebhookEndpointActivity(sources),
      };
    },
  };

  return service;
}

export const webhookEndpointStore = createPrismaWebhookEndpointStore(prisma);
export const webhookEndpointService = createWebhookEndpointService(webhookEndpointStore);

export function createInMemoryWebhookEndpointStore(seed?: {
  instances?: WebhookEndpointInstanceRef[];
  endpoints?: WebhookEndpointRecord[];
  activitySources?: Record<string, WebhookActivitySources>;
}): WebhookEndpointStore {
  const instances = new Map<string, WebhookEndpointInstanceRef>((seed?.instances ?? []).map((instance) => [instance.id, { ...instance }]));
  const endpoints = new Map<string, WebhookEndpointRecord>((seed?.endpoints ?? []).map((endpoint) => [endpoint.id, cloneWebhookEndpoint(endpoint)]));
  const activitySources = new Map<string, WebhookActivitySources>(Object.entries(seed?.activitySources ?? {}));

  function withRelations(record: WebhookEndpointRecord): WebhookEndpointRecord {
    return cloneWebhookEndpoint({
      ...record,
      instance: instances.get(record.instanceId) ?? null,
      eventSettings: (record.eventSettings ?? []).map((setting) => ({
        ...setting,
        instance: setting.instanceId ? instances.get(setting.instanceId) ?? null : null,
      })),
    });
  }

  return {
    async listEndpoints() {
      return Array.from(endpoints.values())
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
        .map(withRelations);
    },

    async findEndpointById(id) {
      const endpoint = endpoints.get(id);
      return endpoint ? withRelations(endpoint) : null;
    },

    async findInstanceById(instanceId) {
      const instance = instances.get(instanceId);
      if (!instance || instance.slot <= TELEGRAM_INSTANCE_SLOT) return null;
      return { ...instance };
    },

    async createEndpointWithEventSettings(input) {
      if (Array.from(endpoints.values()).some((endpoint) => endpoint.tokenHash === input.tokenHash)) {
        throw new InvalidWebhookEndpointInputError("Token de webhook duplicado. Tente novamente.");
      }
      const now = input.issuedAt;
      const webhookId = randomUUID();
      const endpoint: WebhookEndpointRecord = {
        id: webhookId,
        name: input.name,
        instanceId: input.instanceId,
        tokenHash: input.tokenHash,
        encryptedToken: input.encryptedToken,
        tokenPreview: input.tokenPreview,
        status: input.status,
        sourceType: input.sourceType,
        issuedAt: now,
        lastUsedAt: null,
        disabledAt: input.status === WebhookEndpointStatus.DISABLED ? now : null,
        createdAt: now,
        updatedAt: now,
        eventSettings: input.eventSettings.map((setting) => ({
          id: randomUUID(),
          webhookId,
          instanceId: null,
          eventSlug: setting.eventSlug,
          enabled: setting.enabled,
          delaySeconds: setting.delaySeconds,
          useDefaultTemplate: setting.useDefaultTemplate,
          customTemplateBody: setting.customTemplateBody,
          extraMessages: [],
          createdAt: now,
          updatedAt: now,
        })),
      };
      endpoints.set(endpoint.id, endpoint);
      return withRelations(endpoint);
    },

    async updateEndpoint(input) {
      const endpoint = endpoints.get(input.id);
      if (!endpoint) return null;
      const next: WebhookEndpointRecord = {
        ...endpoint,
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.instanceId !== undefined ? { instanceId: input.instanceId } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.tokenHash !== undefined ? { tokenHash: input.tokenHash } : {}),
        ...(input.encryptedToken !== undefined ? { encryptedToken: input.encryptedToken } : {}),
        ...(input.tokenPreview !== undefined ? { tokenPreview: input.tokenPreview } : {}),
        ...(input.issuedAt !== undefined ? { issuedAt: input.issuedAt } : {}),
        ...(input.disabledAt !== undefined ? { disabledAt: input.disabledAt } : {}),
        updatedAt: input.now,
      };
      endpoints.set(input.id, next);
      return withRelations(next);
    },

    async deleteEndpoint(id) {
      return endpoints.delete(id);
    },

    async updateEventTemplate(input) {
      const endpoint = endpoints.get(input.webhookId);
      if (!endpoint) return null;
      const eventSettings = endpoint.eventSettings ?? [];
      const index = eventSettings.findIndex((setting) => setting.eventSlug === input.eventSlug);
      if (index < 0) return null;
      const nextSettings = [...eventSettings];
      nextSettings[index] = {
        ...nextSettings[index],
        customTemplateBody: input.customTemplateBody,
        useDefaultTemplate: input.useDefaultTemplate,
        updatedAt: input.now,
      };
      const next = {
        ...endpoint,
        eventSettings: nextSettings,
        updatedAt: input.now,
      };
      endpoints.set(input.webhookId, next);
      return withRelations(next);
    },

    async updateEventSetting(input) {
      const endpoint = endpoints.get(input.webhookId);
      if (!endpoint) return null;
      const eventSettings = endpoint.eventSettings ?? [];
      const index = eventSettings.findIndex((setting) => setting.eventSlug === input.eventSlug);
      if (index < 0) return null;
      const nextSettings = [...eventSettings];
      nextSettings[index] = {
        ...nextSettings[index],
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(input.delaySeconds !== undefined ? { delaySeconds: input.delaySeconds } : {}),
        ...(input.instanceId !== undefined ? { instanceId: input.instanceId } : {}),
        updatedAt: input.now,
      };
      const next = {
        ...endpoint,
        eventSettings: nextSettings,
        updatedAt: input.now,
      };
      endpoints.set(input.webhookId, next);
      return withRelations(next);
    },

    async createEventExtraMessage(input) {
      const endpoint = endpoints.get(input.webhookId);
      if (!endpoint) return null;
      const settings = endpoint.eventSettings ?? [];
      const index = settings.findIndex((setting) => setting.eventSlug === input.eventSlug);
      if (index < 0) return null;
      const setting = settings[index];
      const extraMessages = setting.extraMessages ?? [];
      const message: WebhookEventExtraMessageRecord = { id: randomUUID(), eventSettingId: setting.id, body: input.body, position: Math.max(0, ...extraMessages.map((item) => item.position)) + 1, delaySeconds: input.delaySeconds, enabled: input.enabled, createdAt: input.now, updatedAt: input.now };
      const nextSettings = [...settings];
      nextSettings[index] = { ...setting, extraMessages: [...extraMessages, message], updatedAt: input.now };
      const next = { ...endpoint, eventSettings: nextSettings, updatedAt: input.now };
      endpoints.set(input.webhookId, next);
      return withRelations(next);
    },

    async updateEventExtraMessage(input) {
      const endpoint = endpoints.get(input.webhookId);
      if (!endpoint) return null;
      const settings = endpoint.eventSettings ?? [];
      const index = settings.findIndex((setting) => setting.eventSlug === input.eventSlug);
      if (index < 0) return null;
      const setting = settings[index];
      const messageIndex = (setting.extraMessages ?? []).findIndex((message) => message.id === input.messageId);
      if (messageIndex < 0) return null;
      const nextMessages = [...(setting.extraMessages ?? [])];
      nextMessages[messageIndex] = { ...nextMessages[messageIndex], ...(input.body !== undefined ? { body: input.body } : {}), ...(input.delaySeconds !== undefined ? { delaySeconds: input.delaySeconds } : {}), ...(input.enabled !== undefined ? { enabled: input.enabled } : {}) };
      const nextSettings = [...settings];
      nextSettings[index] = { ...setting, extraMessages: nextMessages, updatedAt: input.now };
      const next = { ...endpoint, eventSettings: nextSettings, updatedAt: input.now };
      endpoints.set(input.webhookId, next);
      return withRelations(next);
    },

    async deleteEventExtraMessage(input) {
      const endpoint = endpoints.get(input.webhookId);
      if (!endpoint) return null;
      const settings = endpoint.eventSettings ?? [];
      const index = settings.findIndex((setting) => setting.eventSlug === input.eventSlug);
      if (index < 0) return null;
      const setting = settings[index];
      const extraMessages = setting.extraMessages ?? [];
      if (!extraMessages.some((message) => message.id === input.messageId)) return null;
      const nextSettings = [...settings];
      nextSettings[index] = { ...setting, extraMessages: extraMessages.filter((message) => message.id !== input.messageId), updatedAt: input.now };
      const next = { ...endpoint, eventSettings: nextSettings, updatedAt: input.now };
      endpoints.set(input.webhookId, next);
      return withRelations(next);
    },

    async listEndpointActivity(input) {
      const sources = activitySources.get(input.webhookId);
      if (!sources) {
        return {
          replayKeys: [],
          jobs: [],
          ingressLogs: [],
          dispatchLogs: [],
        };
      }
      return {
        replayKeys: sources.replayKeys.slice(0, input.limit),
        jobs: sources.jobs,
        ingressLogs: sources.ingressLogs,
        dispatchLogs: sources.dispatchLogs,
      };
    },
  };
}
