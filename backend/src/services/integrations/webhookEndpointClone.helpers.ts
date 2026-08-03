import type { WebhookProviderSourceType } from "@prisma/client";
import type { WebhookEndpointRecord, WebhookEventSettingRecord } from "./webhookEndpoint.service";

export function cloneWebhookEventSetting(record: WebhookEventSettingRecord): WebhookEventSettingRecord {
  return { ...record, instanceId: record.instanceId ?? null, createdAt: new Date(record.createdAt), updatedAt: new Date(record.updatedAt), instance: record.instance ? { ...record.instance } : record.instance };
}

export function cloneWebhookEndpoint(record: WebhookEndpointRecord): WebhookEndpointRecord {
  return { ...record, sourceType: record.sourceType ?? ("GENERIC" as WebhookProviderSourceType), issuedAt: new Date(record.issuedAt), lastUsedAt: record.lastUsedAt ? new Date(record.lastUsedAt) : null, disabledAt: record.disabledAt ? new Date(record.disabledAt) : null, createdAt: new Date(record.createdAt), updatedAt: new Date(record.updatedAt), instance: record.instance ? { ...record.instance } : record.instance, eventSettings: record.eventSettings?.map(cloneWebhookEventSetting) };
}
