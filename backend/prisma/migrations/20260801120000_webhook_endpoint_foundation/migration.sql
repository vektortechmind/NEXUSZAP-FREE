DO $$
BEGIN
  CREATE TYPE "WebhookEndpointStatus" AS ENUM ('ACTIVE', 'DISABLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "WebhookEndpoint" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "instanceId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "encryptedToken" TEXT NOT NULL,
  "tokenPreview" TEXT NOT NULL,
  "status" "WebhookEndpointStatus" NOT NULL DEFAULT 'ACTIVE',
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastUsedAt" TIMESTAMP(3),
  "disabledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "WebhookEndpoint_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WebhookEndpoint_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "Instance"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "WebhookEventSetting" (
  "id" TEXT NOT NULL,
  "webhookId" TEXT NOT NULL,
  "eventSlug" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "delaySeconds" INTEGER NOT NULL DEFAULT 0,
  "useDefaultTemplate" BOOLEAN NOT NULL DEFAULT true,
  "customTemplateBody" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "WebhookEventSetting_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WebhookEventSetting_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "WebhookEndpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "WebhookEventSetting_delaySeconds_check" CHECK ("delaySeconds" >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS "WebhookEndpoint_tokenHash_key" ON "WebhookEndpoint"("tokenHash");
CREATE INDEX IF NOT EXISTS "WebhookEndpoint_instanceId_idx" ON "WebhookEndpoint"("instanceId");
CREATE INDEX IF NOT EXISTS "WebhookEndpoint_status_idx" ON "WebhookEndpoint"("status");
CREATE INDEX IF NOT EXISTS "WebhookEndpoint_instanceId_status_idx" ON "WebhookEndpoint"("instanceId", "status");

CREATE UNIQUE INDEX IF NOT EXISTS "WebhookEventSetting_webhookId_eventSlug_key" ON "WebhookEventSetting"("webhookId", "eventSlug");
CREATE INDEX IF NOT EXISTS "WebhookEventSetting_webhookId_idx" ON "WebhookEventSetting"("webhookId");
CREATE INDEX IF NOT EXISTS "WebhookEventSetting_eventSlug_idx" ON "WebhookEventSetting"("eventSlug");
CREATE INDEX IF NOT EXISTS "WebhookEventSetting_enabled_idx" ON "WebhookEventSetting"("enabled");
