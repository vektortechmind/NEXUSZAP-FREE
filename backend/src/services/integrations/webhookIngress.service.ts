import { createHash, randomUUID, timingSafeEqual } from "crypto";
import { Prisma, WebhookDispatchJobStatus, WebhookEndpointStatus, WebhookProviderSourceType, type PrismaClient } from "@prisma/client";
import { prisma } from "../../database/prisma";
import {
  hashIntegrationToken,
  parseIntegrationTimestamp,
} from "./integrationAuth.service";
import {
  INTEGRATION_INGRESS_STATUS,
  integrationIngressService,
  parseOptionalDate,
} from "./integrationIngress.service";
import {
  integrationEventCatalogService,
  type SupportedIntegrationEventSlug,
} from "./integrationEventCatalog.service";
import {
  IntegrationDispatchRuntimeError,
  integrationDispatchRuntimeService,
  isRetryableIntegrationDispatchError,
} from "./integrationDispatchRuntime.service";
import { buildWebhookRuntimePayload, type WebhookEventSettingRecord } from "./webhookEndpoint.service";
import {
  normalizeWebhookProviderEvent,
} from "./webhookProviderPreset.service";

export const DEFAULT_WEBHOOK_DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Comparacao em tempo constante do hash SHA-256 do token do webhook. */
function tokenHashMatches(token: string, tokenHash: string): boolean {
  if (typeof token !== "string" || typeof tokenHash !== "string") return false;
  const expected = Buffer.from(hashIntegrationToken(token), "hex");
  const stored = Buffer.from(tokenHash, "hex");
  if (expected.length === 0 || expected.length !== stored.length) return false;
  return timingSafeEqual(expected, stored);
}

type WebhookEndpointWithSettings = {
  id: string;
  instanceId: string;
  tokenHash: string;
  status: WebhookEndpointStatus;
  sourceType: WebhookProviderSourceType;
  eventSettings: WebhookEventSettingRecord[];
};

export type WebhookDispatchJobRecord = {
  id: string;
  webhookId: string;
  ingressLogId: string | null;
  instanceId: string;
  eventSlug: string;
  dedupKey: string;
  payloadJson: string;
  scheduledAt: Date;
  status: WebhookDispatchJobStatus;
  failureCode: string | null;
  providerMessageId: string | null;
  lockedAt: Date | null;
  processedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export interface WebhookIngressStore {
  findWebhookByTokenHash(tokenHash: string): Promise<WebhookEndpointWithSettings | null>;
  findWebhookById(id: string): Promise<WebhookEndpointWithSettings | null>;
  createReplayKey(input: {
    webhookId: string;
    dedupKey: string;
    requestTimestamp: Date;
    expiresAt: Date;
  }): Promise<boolean>;
  touchWebhookLastUsed(webhookId: string, lastUsedAt: Date): Promise<void>;
  createDispatchJob(input: {
    webhookId: string;
    ingressLogId: string | null;
    instanceId: string;
    eventSlug: string;
    dedupKey: string;
    payload: Record<string, unknown>;
    scheduledAt: Date;
  }): Promise<WebhookDispatchJobRecord | null>;
  claimDueJobs(input: { now: Date; limit: number }): Promise<WebhookDispatchJobRecord[]>;
  markJobSent(input: { id: string; providerMessageId: string | null; processedAt: Date }): Promise<void>;
  markJobFailed(input: { id: string; failureCode: string; processedAt: Date }): Promise<void>;
}

export class InvalidWebhookTokenError extends Error {
  statusCode = 401;
  code = "INVALID_WEBHOOK_TOKEN";

  constructor(message = "Token de webhook inválido.") {
    super(message);
    this.name = "INVALID_WEBHOOK_TOKEN";
  }
}

export class InactiveWebhookEndpointError extends Error {
  statusCode = 403;
  code = "INACTIVE_WEBHOOK_ENDPOINT";

  constructor(message = "Webhook inativo.") {
    super(message);
    this.name = "INACTIVE_WEBHOOK_ENDPOINT";
  }
}

export class WebhookBearerTokenMismatchError extends Error {
  statusCode = 401;
  code = "WEBHOOK_BEARER_TOKEN_MISMATCH";

  constructor(message = "Bearer token não corresponde ao token salvo do webhook.") {
    super(message);
    this.name = "WEBHOOK_BEARER_TOKEN_MISMATCH";
  }
}

export class DisabledWebhookEventError extends Error {
  statusCode = 409;
  code = "WEBHOOK_EVENT_DISABLED";

  constructor(eventSlug: string) {
    super(`Evento desativado para este webhook: ${eventSlug}.`);
    this.name = "WEBHOOK_EVENT_DISABLED";
  }
}

export class DuplicateWebhookRequestError extends Error {
  statusCode = 409;
  code = "DUPLICATE_WEBHOOK_REQUEST";

  constructor(message = "A chave de deduplicação já foi processada para este webhook.") {
    super(message);
    this.name = "DUPLICATE_WEBHOOK_REQUEST";
  }
}

function serializeJobPayload(payload: Record<string, unknown>): string {
  return JSON.stringify(payload);
}

export function parseWebhookJobPayload(payloadJson: string): Record<string, unknown> {
  const parsed = JSON.parse(payloadJson);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>).sort().map((key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function getByPath(source: unknown, path: string): unknown {
  let current = source;
  for (const key of path.split(".")) {
    if (!current || typeof current !== "object" || !(key in current)) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function normalizeDedupCandidate(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  const normalized = String(value).trim();
  return normalized || null;
}

function isWebhookTestPayload(payload: Record<string, unknown>): boolean {
  return payload.test === true;
}

export function buildWebhookDedupKey(eventSlug: string, payload: Record<string, unknown>, explicitDedupKey?: string | null): string {
  const explicit = normalizeDedupCandidate(explicitDedupKey);
  if (explicit) return explicit;

  if (isWebhookTestPayload(payload)) {
    const testTimestamp = normalizeDedupCandidate(payload.createdAt) ?? normalizeDedupCandidate(getByPath(payload, "order.created_at"));
    if (testTimestamp) return `${eventSlug}:test:${testTimestamp}`;
  }

  const candidatePaths = [
    "id",
    "order.id",
    "order.uuid",
    "order.transaction_id",
    "checkout_session.id",
    "subscription.id",
    "payment.id",
    "transaction.id",
  ];
  for (const path of candidatePaths) {
    const candidate = normalizeDedupCandidate(getByPath(payload, path));
    if (candidate) return `${eventSlug}:${path}:${candidate}`;
  }

  return `${eventSlug}:payload:${createHash("sha256").update(stableStringify(payload), "utf8").digest("hex")}`;
}

function findEventSetting(webhook: WebhookEndpointWithSettings, eventSlug: SupportedIntegrationEventSlug): WebhookEventSettingRecord | null {
  return webhook.eventSettings.find((setting) => setting.eventSlug === eventSlug) ?? null;
}

function mapJob(record: WebhookDispatchJobRecord): WebhookDispatchJobRecord {
  return {
    ...record,
    scheduledAt: new Date(record.scheduledAt),
    lockedAt: record.lockedAt ? new Date(record.lockedAt) : null,
    processedAt: record.processedAt ? new Date(record.processedAt) : null,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
  };
}

export function createPrismaWebhookIngressStore(db: PrismaClient = prisma): WebhookIngressStore {
  return {
    async findWebhookByTokenHash(tokenHash) {
      return db.webhookEndpoint.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          instanceId: true,
          tokenHash: true,
          status: true,
          sourceType: true,
          eventSettings: {
            select: {
              id: true,
              webhookId: true,
              instanceId: true,
              eventSlug: true,
              enabled: true,
              delaySeconds: true,
              useDefaultTemplate: true,
              customTemplateBody: true,
              extraMessages: { select: { id: true, body: true, position: true, delaySeconds: true, enabled: true }, orderBy: { position: "asc" } },
              createdAt: true,
              updatedAt: true,
              instance: {
                select: {
                  id: true,
                  name: true,
                  slot: true,
                  status: true,
                },
              },
            },
          },
        },
      });
    },

    async findWebhookById(id) {
      return db.webhookEndpoint.findUnique({
        where: { id },
        select: {
          id: true,
          instanceId: true,
          tokenHash: true,
          status: true,
          sourceType: true,
          eventSettings: {
            select: {
              id: true,
              webhookId: true,
              instanceId: true,
              eventSlug: true,
              enabled: true,
              delaySeconds: true,
              useDefaultTemplate: true,
              customTemplateBody: true,
              extraMessages: { select: { id: true, body: true, position: true, delaySeconds: true, enabled: true }, orderBy: { position: "asc" } },
              createdAt: true,
              updatedAt: true,
              instance: {
                select: {
                  id: true,
                  name: true,
                  slot: true,
                  status: true,
                },
              },
            },
          },
        },
      });
    },

    async createReplayKey(input) {
      try {
        await db.webhookReplayKey.create({ data: input });
        return true;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          return false;
        }
        throw error;
      }
    },

    async touchWebhookLastUsed(webhookId, lastUsedAt) {
      await db.webhookEndpoint.update({
        where: { id: webhookId },
        data: { lastUsedAt },
      });
    },

    async createDispatchJob(input) {
      try {
        return await db.webhookDispatchJob.create({
          data: {
            webhookId: input.webhookId,
            ingressLogId: input.ingressLogId,
            instanceId: input.instanceId,
            eventSlug: input.eventSlug,
            dedupKey: input.dedupKey,
            payloadJson: serializeJobPayload(input.payload),
            scheduledAt: input.scheduledAt,
          },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          return null;
        }
        throw error;
      }
    },

    async claimDueJobs(input) {
      const candidates = await db.webhookDispatchJob.findMany({
        where: {
          status: WebhookDispatchJobStatus.PENDING,
          scheduledAt: { lte: input.now },
        },
        orderBy: { scheduledAt: "asc" },
        take: input.limit,
      });

      const claimed: WebhookDispatchJobRecord[] = [];
      for (const candidate of candidates) {
        const result = await db.webhookDispatchJob.updateMany({
          where: {
            id: candidate.id,
            status: WebhookDispatchJobStatus.PENDING,
          },
          data: {
            status: WebhookDispatchJobStatus.PROCESSING,
            lockedAt: input.now,
          },
        });
        if (result.count === 1) {
          const fresh = await db.webhookDispatchJob.findUnique({ where: { id: candidate.id } });
          if (fresh) claimed.push(fresh);
        }
      }
      return claimed;
    },

    async markJobSent(input) {
      await db.webhookDispatchJob.update({
        where: { id: input.id },
        data: {
          status: WebhookDispatchJobStatus.SENT,
          providerMessageId: input.providerMessageId,
          processedAt: input.processedAt,
          lockedAt: null,
        },
      });
    },

    async markJobFailed(input) {
      await db.webhookDispatchJob.update({
        where: { id: input.id },
        data: {
          status: WebhookDispatchJobStatus.FAILED,
          failureCode: input.failureCode,
          processedAt: input.processedAt,
          lockedAt: null,
        },
      });
    },
  };
}

type WebhookIngressDeps = {
  store?: WebhookIngressStore;
  ingressService?: Pick<typeof integrationIngressService, "persistLog" | "updateLog">;
  eventCatalogService?: Pick<typeof integrationEventCatalogService, "normalizeEventContext">;
  dispatchRuntimeService?: Pick<typeof integrationDispatchRuntimeService, "dispatchEvent">;
  dedupWindowMs?: number;
};

export function createWebhookIngressService(deps: WebhookIngressDeps = {}) {
  const store = deps.store ?? createPrismaWebhookIngressStore(prisma);
  const ingressService = deps.ingressService ?? integrationIngressService;
  const eventCatalogService = deps.eventCatalogService ?? integrationEventCatalogService;
  const dispatchRuntimeService = deps.dispatchRuntimeService ?? integrationDispatchRuntimeService;
  const dedupWindowMs = deps.dedupWindowMs ?? DEFAULT_WEBHOOK_DEDUP_WINDOW_MS;

  async function resolveWebhook(input: { webhookId: string; tokenCandidates: string[]; now: Date }) {
    const webhookId = input.webhookId.trim();
    if (!webhookId || input.tokenCandidates.length === 0) throw new InvalidWebhookTokenError();
    const webhook = await store.findWebhookById(webhookId);
    if (!webhook) throw new InvalidWebhookTokenError();
    const matchedToken = input.tokenCandidates.find((token) => tokenHashMatches(token, webhook.tokenHash));
    if (!matchedToken) {
      throw new WebhookBearerTokenMismatchError();
    }
    if (webhook.status !== WebhookEndpointStatus.ACTIVE) throw new InactiveWebhookEndpointError();
    await store.touchWebhookLastUsed(webhook.id, input.now);
    return webhook;
  }

  async function persistRejected(input: {
    instanceId?: string | null;
    eventSlug?: string | null;
    dedupKey?: string | null;
    timestamp?: unknown;
    failureCode: string;
    payload?: unknown;
  }) {
    return ingressService.persistLog({
      instanceId: input.instanceId ?? null,
      eventSlug: input.eventSlug ?? null,
      dedupKey: input.dedupKey ?? null,
      requestTimestamp: parseOptionalDate(input.timestamp),
      status: input.failureCode === "DUPLICATE_WEBHOOK_REQUEST" ? INTEGRATION_INGRESS_STATUS.REJECTED_DUPLICATE : INTEGRATION_INGRESS_STATUS.REJECTED_CONTRACT,
      failureCode: input.failureCode,
      payload: input.payload,
    });
  }

  return {
    async receive(input: {
      webhookId: string;
      bearerToken?: string | null;
      secretToken?: string | null;
      event: string;
      payload: Record<string, unknown>;
      timestamp?: string | number | Date | null;
      dedupKey?: string | null;
      now?: Date;
    }) {
      const now = input.now ?? new Date();
      const requestTimestamp = input.timestamp ? parseIntegrationTimestamp(input.timestamp) : now;
      let webhook: WebhookEndpointWithSettings;
      try {
        const tokenCandidates = [input.bearerToken, input.secretToken]
          .map((token) => (typeof token === "string" ? token.trim() : ""))
          .filter(Boolean);
        webhook = await resolveWebhook({ webhookId: input.webhookId, tokenCandidates, now });
      } catch (error) {
        await ingressService.persistLog({
          instanceId: null,
          eventSlug: input.event,
          dedupKey: input.dedupKey ?? null,
          requestTimestamp,
          status: INTEGRATION_INGRESS_STATUS.REJECTED_AUTH,
          failureCode: (error as { code?: string }).code ?? "WEBHOOK_AUTH_FAILED",
        });
        throw error;
      }

      let normalizedProviderEvent: { event: string; payload: Record<string, unknown> };
      let context: ReturnType<typeof integrationEventCatalogService.normalizeEventContext>;
      try {
        normalizedProviderEvent = normalizeWebhookProviderEvent({
          sourceType: webhook.sourceType,
          event: input.event,
          payload: input.payload,
        });
        context = eventCatalogService.normalizeEventContext(normalizedProviderEvent.event, normalizedProviderEvent.payload);
      } catch (error) {
        await persistRejected({
          instanceId: webhook.instanceId,
          eventSlug: input.event,
          dedupKey: input.dedupKey ?? null,
          timestamp: requestTimestamp,
          failureCode: (error as { code?: string }).code ?? "WEBHOOK_EVENT_INVALID",
          payload: input.payload,
        });
        throw error;
      }

      const setting = findEventSetting(webhook, context.eventSlug);
      const effectiveInstanceId = setting?.instanceId ?? webhook.instanceId;
      if (!setting || !setting.enabled) {
        const error = new DisabledWebhookEventError(context.eventSlug);
        await persistRejected({
          instanceId: effectiveInstanceId,
          eventSlug: context.eventSlug,
          dedupKey: input.dedupKey ?? null,
          timestamp: requestTimestamp,
          failureCode: error.code,
          payload: input.payload,
        });
        throw error;
      }

      const dedupKey = buildWebhookDedupKey(context.eventSlug, normalizedProviderEvent.payload, input.dedupKey);
      const replayCreated = await store.createReplayKey({
        webhookId: webhook.id,
        dedupKey,
        requestTimestamp,
        expiresAt: new Date(now.getTime() + dedupWindowMs),
      });
      if (!replayCreated) {
        const error = new DuplicateWebhookRequestError();
        await persistRejected({
          instanceId: effectiveInstanceId,
          eventSlug: context.eventSlug,
          dedupKey,
          timestamp: requestTimestamp,
          failureCode: error.code,
          payload: normalizedProviderEvent.payload,
        });
        throw error;
      }

      const runtimePayload = buildWebhookRuntimePayload({ eventSetting: setting, payload: normalizedProviderEvent.payload });
      const ingressLog = await ingressService.persistLog({
        instanceId: effectiveInstanceId,
        eventSlug: context.eventSlug,
        dedupKey,
        requestTimestamp,
        status: INTEGRATION_INGRESS_STATUS.ACCEPTED,
        failureCode: null,
        payload: runtimePayload,
      });

      if (setting.delaySeconds > 0) {
        const scheduledAt = new Date(now.getTime() + setting.delaySeconds * 1000);
        const job = await store.createDispatchJob({
          webhookId: webhook.id,
          ingressLogId: ingressLog.id,
          instanceId: effectiveInstanceId,
          eventSlug: context.eventSlug,
          dedupKey,
          payload: runtimePayload,
          scheduledAt,
        });
        if (!job) throw new DuplicateWebhookRequestError();
        return {
          status: "scheduled" as const,
          webhookId: webhook.id,
          ingressId: ingressLog.id,
          jobId: job.id,
          scheduledAt,
          instanceId: effectiveInstanceId,
          event: context.eventSlug,
          dedupKey,
        };
      }

      try {
        const dispatchResult = await dispatchRuntimeService.dispatchEvent({
          ingressLogId: ingressLog.id,
          credentialId: null,
          instanceId: effectiveInstanceId,
          eventSlug: context.eventSlug,
          dedupKey,
          payload: runtimePayload,
          extraMessages: setting.extraMessages ?? [],
        });
        return {
          status: "accepted" as const,
          webhookId: webhook.id,
          ingressId: ingressLog.id,
          dispatchId: dispatchResult.dispatchLog.id,
          providerMessageId: dispatchResult.providerMessageId,
          instanceId: effectiveInstanceId,
          event: context.eventSlug,
          dedupKey,
        };
      } catch (error) {
        if (error instanceof IntegrationDispatchRuntimeError) {
          await ingressService.updateLog(ingressLog.id, {
            status: INTEGRATION_INGRESS_STATUS.ERROR,
            failureCode: error.code,
            processedAt: new Date(),
          });
        }
        throw error;
      }
    },

    async dispatchJob(job: WebhookDispatchJobRecord) {
      const payload = parseWebhookJobPayload(job.payloadJson);
      try {
        const webhook = await store.findWebhookById(job.webhookId);
        const setting = webhook ? findEventSetting(webhook, job.eventSlug as SupportedIntegrationEventSlug) : null;
        const result = await dispatchRuntimeService.dispatchEvent({
          ingressLogId: job.ingressLogId,
          credentialId: null,
          instanceId: job.instanceId,
          eventSlug: job.eventSlug,
          dedupKey: job.dedupKey,
          payload,
          extraMessages: setting?.extraMessages ?? [],
        });
        await store.markJobSent({
          id: job.id,
          providerMessageId: result.providerMessageId,
          processedAt: new Date(),
        });
        return result;
      } catch (error) {
        const failureCode = error instanceof IntegrationDispatchRuntimeError
          ? error.code
          : "WEBHOOK_DISPATCH_JOB_FAILED";
        await store.markJobFailed({
          id: job.id,
          failureCode,
          processedAt: new Date(),
        });
        if (!isRetryableIntegrationDispatchError(error)) throw error;
        return null;
      }
    },
  };
}

export const webhookIngressStore = createPrismaWebhookIngressStore(prisma);
export const webhookIngressService = createWebhookIngressService({ store: webhookIngressStore });

export function createInMemoryWebhookIngressStore(seed?: {
  webhooks?: WebhookEndpointWithSettings[];
  jobs?: WebhookDispatchJobRecord[];
}): WebhookIngressStore & {
  jobs: Map<string, WebhookDispatchJobRecord>;
  replayKeys: Set<string>;
} {
  const webhooks = new Map<string, WebhookEndpointWithSettings>((seed?.webhooks ?? []).map((webhook) => [webhook.tokenHash, {
    ...webhook,
    sourceType: webhook.sourceType ?? WebhookProviderSourceType.GENERIC,
    eventSettings: webhook.eventSettings.map((setting) => ({ ...setting })),
  }]));
  const jobs = new Map<string, WebhookDispatchJobRecord>((seed?.jobs ?? []).map((job) => [job.id, mapJob(job)]));
  const replayKeys = new Set<string>();

  return {
    jobs,
    replayKeys,
    async findWebhookByTokenHash(tokenHash) {
      const webhook = webhooks.get(tokenHash);
      return webhook ? {
        ...webhook,
        eventSettings: webhook.eventSettings.map((setting) => ({ ...setting })),
      } : null;
    },
    async findWebhookById(id) {
      const webhook = Array.from(webhooks.values()).find((item) => item.id === id);
      return webhook ? {
        ...webhook,
        eventSettings: webhook.eventSettings.map((setting) => ({ ...setting })),
      } : null;
    },
    async createReplayKey(input) {
      const key = `${input.webhookId}:${input.dedupKey}`;
      if (replayKeys.has(key)) return false;
      replayKeys.add(key);
      return true;
    },
    async touchWebhookLastUsed() {},
    async createDispatchJob(input) {
      const duplicate = Array.from(jobs.values()).some((job) => job.webhookId === input.webhookId && job.dedupKey === input.dedupKey);
      if (duplicate) return null;
      const now = new Date();
      const job: WebhookDispatchJobRecord = {
        id: randomUUID(),
        webhookId: input.webhookId,
        ingressLogId: input.ingressLogId,
        instanceId: input.instanceId,
        eventSlug: input.eventSlug,
        dedupKey: input.dedupKey,
        payloadJson: serializeJobPayload(input.payload),
        scheduledAt: input.scheduledAt,
        status: WebhookDispatchJobStatus.PENDING,
        failureCode: null,
        providerMessageId: null,
        lockedAt: null,
        processedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      jobs.set(job.id, job);
      return mapJob(job);
    },
    async claimDueJobs(input) {
      const claimed: WebhookDispatchJobRecord[] = [];
      for (const [id, job] of Array.from(jobs.entries()).sort((left, right) => left[1].scheduledAt.getTime() - right[1].scheduledAt.getTime())) {
        if (claimed.length >= input.limit) break;
        if (job.status !== WebhookDispatchJobStatus.PENDING || job.scheduledAt > input.now) continue;
        const next = { ...job, status: WebhookDispatchJobStatus.PROCESSING, lockedAt: input.now, updatedAt: input.now };
        jobs.set(id, next);
        claimed.push(mapJob(next));
      }
      return claimed;
    },
    async markJobSent(input) {
      const job = jobs.get(input.id);
      if (!job) return;
      jobs.set(input.id, {
        ...job,
        status: WebhookDispatchJobStatus.SENT,
        providerMessageId: input.providerMessageId,
        processedAt: input.processedAt,
        lockedAt: null,
        updatedAt: input.processedAt,
      });
    },
    async markJobFailed(input) {
      const job = jobs.get(input.id);
      if (!job) return;
      jobs.set(input.id, {
        ...job,
        status: WebhookDispatchJobStatus.FAILED,
        failureCode: input.failureCode,
        processedAt: input.processedAt,
        lockedAt: null,
        updatedAt: input.processedAt,
      });
    },
  };
}
