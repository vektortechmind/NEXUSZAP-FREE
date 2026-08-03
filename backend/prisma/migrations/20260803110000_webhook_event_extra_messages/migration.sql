CREATE TABLE IF NOT EXISTS "WebhookEventExtraMessage" (
  "id" TEXT NOT NULL,
  "eventSettingId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "delaySeconds" INTEGER NOT NULL DEFAULT 0,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "WebhookEventExtraMessage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WebhookEventExtraMessage_eventSettingId_fkey" FOREIGN KEY ("eventSettingId") REFERENCES "WebhookEventSetting"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "WebhookEventExtraMessage_delaySeconds_check" CHECK ("delaySeconds" >= 0),
  CONSTRAINT "WebhookEventExtraMessage_position_check" CHECK ("position" > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS "WebhookEventExtraMessage_eventSettingId_position_key"
ON "WebhookEventExtraMessage"("eventSettingId", "position");

CREATE INDEX IF NOT EXISTS "WebhookEventExtraMessage_eventSettingId_enabled_position_idx"
ON "WebhookEventExtraMessage"("eventSettingId", "enabled", "position");
