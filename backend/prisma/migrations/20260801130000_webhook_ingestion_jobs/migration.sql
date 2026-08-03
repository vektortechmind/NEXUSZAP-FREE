DO $$
BEGIN
  CREATE TYPE "WebhookDispatchJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "WebhookReplayKey" (
  "id" TEXT NOT NULL,
  "webhookId" TEXT NOT NULL,
  "dedupKey" TEXT NOT NULL,
  "requestTimestamp" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "WebhookReplayKey_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WebhookReplayKey_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "WebhookEndpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "WebhookDispatchJob" (
  "id" TEXT NOT NULL,
  "webhookId" TEXT NOT NULL,
  "ingressLogId" TEXT,
  "instanceId" TEXT NOT NULL,
  "eventSlug" TEXT NOT NULL,
  "dedupKey" TEXT NOT NULL,
  "payloadJson" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "status" "WebhookDispatchJobStatus" NOT NULL DEFAULT 'PENDING',
  "failureCode" TEXT,
  "providerMessageId" TEXT,
  "lockedAt" TIMESTAMP(3),
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "WebhookDispatchJob_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WebhookDispatchJob_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "WebhookEndpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "WebhookReplayKey_webhookId_dedupKey_key" ON "WebhookReplayKey"("webhookId", "dedupKey");
CREATE INDEX IF NOT EXISTS "WebhookReplayKey_webhookId_expiresAt_idx" ON "WebhookReplayKey"("webhookId", "expiresAt");
CREATE INDEX IF NOT EXISTS "WebhookReplayKey_expiresAt_idx" ON "WebhookReplayKey"("expiresAt");

CREATE UNIQUE INDEX IF NOT EXISTS "WebhookDispatchJob_webhookId_dedupKey_key" ON "WebhookDispatchJob"("webhookId", "dedupKey");
CREATE INDEX IF NOT EXISTS "WebhookDispatchJob_webhookId_scheduledAt_idx" ON "WebhookDispatchJob"("webhookId", "scheduledAt");
CREATE INDEX IF NOT EXISTS "WebhookDispatchJob_status_scheduledAt_idx" ON "WebhookDispatchJob"("status", "scheduledAt");
CREATE INDEX IF NOT EXISTS "WebhookDispatchJob_lockedAt_idx" ON "WebhookDispatchJob"("lockedAt");
CREATE INDEX IF NOT EXISTS "WebhookDispatchJob_eventSlug_createdAt_idx" ON "WebhookDispatchJob"("eventSlug", "createdAt");
