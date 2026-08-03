import { randomUUID } from "crypto";
import { serializeIntegrationDispatchPayloadSummary } from "./integrationDispatchLog.serialization";

export const INTEGRATION_DISPATCH_STATUS = {
  PENDING_RUNTIME: "PENDING_RUNTIME",
  SENT: "SENT",
  FAILED_INSTANCE_NOT_FOUND: "FAILED_INSTANCE_NOT_FOUND",
  FAILED_INSTANCE_OFFLINE: "FAILED_INSTANCE_OFFLINE",
  FAILED_RECIPIENT_MISSING: "FAILED_RECIPIENT_MISSING",
  FAILED_TEMPLATE_RENDER: "FAILED_TEMPLATE_RENDER",
  FAILED_SEND: "FAILED_SEND",
  ERROR: "ERROR",
} as const;

export type IntegrationDispatchStatus = typeof INTEGRATION_DISPATCH_STATUS[keyof typeof INTEGRATION_DISPATCH_STATUS];

export type IntegrationDispatchLogRecord = {
  id: string;
  ingressLogId: string | null;
  credentialId: string | null;
  instanceId: string | null;
  eventSlug: string | null;
  dedupKey: string | null;
  recipientJid: string | null;
  messageType: string | null;
  dispatchStatus: IntegrationDispatchStatus;
  failureCode: string | null;
  providerMessageId: string | null;
  payloadSummaryJson: string | null;
  retryable: boolean;
  retryAttemptCount: number;
  nextRetryAt: Date | null;
  lastRetryError: string | null;
  retryLockedAt: Date | null;
  retryExhaustedAt: Date | null;
  createdAt: Date;
  processedAt: Date | null;
};

export type PersistIntegrationDispatchLogInput = {
  ingressLogId?: string | null;
  credentialId?: string | null;
  instanceId?: string | null;
  eventSlug?: string | null;
  dedupKey?: string | null;
  recipientJid?: string | null;
  messageType?: string | null;
  dispatchStatus: IntegrationDispatchStatus;
  failureCode?: string | null;
  providerMessageId?: string | null;
  payloadSummary?: unknown;
  retryable?: boolean;
  retryAttemptCount?: number;
  nextRetryAt?: Date | null;
  lastRetryError?: string | null;
  retryLockedAt?: Date | null;
  retryExhaustedAt?: Date | null;
  processedAt?: Date | null;
};

type CreateIntegrationDispatchLogInput = Omit<PersistIntegrationDispatchLogInput, "payloadSummary"> & {
  payloadSummaryJson?: string | null;
};

type UpdateIntegrationDispatchLogInput = {
  recipientJid?: string | null;
  messageType?: string | null;
  dispatchStatus?: IntegrationDispatchStatus;
  failureCode?: string | null;
  providerMessageId?: string | null;
  payloadSummaryJson?: string | null;
  retryable?: boolean;
  retryAttemptCount?: number;
  nextRetryAt?: Date | null;
  lastRetryError?: string | null;
  retryLockedAt?: Date | null;
  retryExhaustedAt?: Date | null;
  processedAt?: Date | null;
};

export interface IntegrationDispatchStore {
  createLog(input: CreateIntegrationDispatchLogInput): Promise<IntegrationDispatchLogRecord>;
  updateLog(id: string, input: UpdateIntegrationDispatchLogInput): Promise<IntegrationDispatchLogRecord>;
}

function toDispatchLogRecord(record: IntegrationDispatchLogRecord): IntegrationDispatchLogRecord {
  return {
    ...record,
    retryable: record.retryable ?? false,
    retryAttemptCount: record.retryAttemptCount ?? 0,
    nextRetryAt: record.nextRetryAt ?? null,
    lastRetryError: record.lastRetryError ?? null,
    retryLockedAt: record.retryLockedAt ?? null,
    retryExhaustedAt: record.retryExhaustedAt ?? null,
    processedAt: record.processedAt ?? null,
  };
}

export type PrismaIntegrationDispatchClient = {
  integrationDispatchLog: {
    create(args: Record<string, unknown>): Promise<Record<string, unknown>>;
    update(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  };
};

export function createPrismaIntegrationDispatchStore(db: PrismaIntegrationDispatchClient): IntegrationDispatchStore {
  return {
    async createLog(input) {
      const record = await db.integrationDispatchLog.create({
        data: {
          ingressLogId: input.ingressLogId ?? null, credentialId: input.credentialId ?? null,
          instanceId: input.instanceId ?? null, eventSlug: input.eventSlug ?? null,
          dedupKey: input.dedupKey ?? null, recipientJid: input.recipientJid ?? null,
          messageType: input.messageType ?? null, dispatchStatus: input.dispatchStatus,
          failureCode: input.failureCode ?? null, providerMessageId: input.providerMessageId ?? null,
          payloadSummaryJson: input.payloadSummaryJson ?? null, retryable: input.retryable ?? false,
          retryAttemptCount: input.retryAttemptCount ?? 0, nextRetryAt: input.nextRetryAt ?? null,
          lastRetryError: input.lastRetryError ?? null, retryLockedAt: input.retryLockedAt ?? null,
          retryExhaustedAt: input.retryExhaustedAt ?? null, processedAt: input.processedAt ?? null,
        },
      });
      return toDispatchLogRecord(record as unknown as IntegrationDispatchLogRecord);
    },
    async updateLog(id, input) {
      const record = await db.integrationDispatchLog.update({
        where: { id },
        data: {
          recipientJid: input.recipientJid,
          messageType: input.messageType,
          dispatchStatus: input.dispatchStatus,
          failureCode: input.failureCode,
          providerMessageId: input.providerMessageId,
          payloadSummaryJson: input.payloadSummaryJson,
          retryable: input.retryable,
          retryAttemptCount: input.retryAttemptCount,
          nextRetryAt: input.nextRetryAt,
          lastRetryError: input.lastRetryError,
          retryLockedAt: input.retryLockedAt,
          retryExhaustedAt: input.retryExhaustedAt,
          processedAt: input.processedAt ?? new Date(),
        },
      });
      return toDispatchLogRecord(record as unknown as IntegrationDispatchLogRecord);
    },
  };
}

export function createInMemoryIntegrationDispatchStore(seed?: { logs?: IntegrationDispatchLogRecord[] }): IntegrationDispatchStore & { logs: Map<string, IntegrationDispatchLogRecord> } {
  const logs = new Map<string, IntegrationDispatchLogRecord>((seed?.logs ?? []).map((entry) => [entry.id, entry]));
  return {
    logs,
    async createLog(input) {
      const now = new Date();
      const record: IntegrationDispatchLogRecord = {
        id: randomUUID(), ingressLogId: input.ingressLogId ?? null, credentialId: input.credentialId ?? null,
        instanceId: input.instanceId ?? null, eventSlug: input.eventSlug ?? null, dedupKey: input.dedupKey ?? null,
        recipientJid: input.recipientJid ?? null, messageType: input.messageType ?? null, dispatchStatus: input.dispatchStatus,
        failureCode: input.failureCode ?? null, providerMessageId: input.providerMessageId ?? null,
        payloadSummaryJson: input.payloadSummaryJson ?? null, retryable: input.retryable ?? false,
        retryAttemptCount: input.retryAttemptCount ?? 0, nextRetryAt: input.nextRetryAt ?? null,
        lastRetryError: input.lastRetryError ?? null, retryLockedAt: input.retryLockedAt ?? null,
        retryExhaustedAt: input.retryExhaustedAt ?? null, createdAt: now, processedAt: input.processedAt ?? now,
      };
      logs.set(record.id, record);
      return { ...record };
    },
    async updateLog(id, input) {
      const current = logs.get(id);
      if (!current) throw new Error(`Integration dispatch log not found: ${id}`);
      const record: IntegrationDispatchLogRecord = {
        ...current,
        recipientJid: input.recipientJid === undefined ? current.recipientJid : input.recipientJid,
        messageType: input.messageType === undefined ? current.messageType : input.messageType,
        dispatchStatus: input.dispatchStatus ?? current.dispatchStatus,
        failureCode: input.failureCode === undefined ? current.failureCode : input.failureCode,
        providerMessageId: input.providerMessageId === undefined ? current.providerMessageId : input.providerMessageId,
        payloadSummaryJson: input.payloadSummaryJson === undefined ? current.payloadSummaryJson : input.payloadSummaryJson,
        retryable: input.retryable === undefined ? current.retryable : input.retryable,
        retryAttemptCount: input.retryAttemptCount === undefined ? current.retryAttemptCount : input.retryAttemptCount,
        nextRetryAt: input.nextRetryAt === undefined ? current.nextRetryAt : input.nextRetryAt,
        lastRetryError: input.lastRetryError === undefined ? current.lastRetryError : input.lastRetryError,
        retryLockedAt: input.retryLockedAt === undefined ? current.retryLockedAt : input.retryLockedAt,
        retryExhaustedAt: input.retryExhaustedAt === undefined ? current.retryExhaustedAt : input.retryExhaustedAt,
        processedAt: input.processedAt ?? new Date(),
      };
      logs.set(id, record);
      return { ...record };
    },
  };
}

export function createIntegrationDispatchLogService(store: IntegrationDispatchStore) {
  return {
    async persistLog(input: PersistIntegrationDispatchLogInput) {
      const { payloadSummary, ...storeInput } = input;
      return store.createLog({
        ...storeInput,
        payloadSummaryJson: serializeIntegrationDispatchPayloadSummary(payloadSummary),
        processedAt: input.processedAt ?? new Date(),
      });
    },
    async updateLog(id: string, input: UpdateIntegrationDispatchLogInput & { payloadSummary?: unknown }) {
      const { payloadSummary, ...storeInput } = input;
      return store.updateLog(id, { ...storeInput, payloadSummaryJson: payloadSummary === undefined ? undefined : serializeIntegrationDispatchPayloadSummary(payloadSummary), processedAt: input.processedAt ?? new Date() });
    },
  };
}
