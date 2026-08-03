ALTER TABLE "WebhookEventSetting"
ADD COLUMN IF NOT EXISTS "instanceId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'WebhookEventSetting_instanceId_fkey'
  ) THEN
    ALTER TABLE "WebhookEventSetting"
    ADD CONSTRAINT "WebhookEventSetting_instanceId_fkey"
    FOREIGN KEY ("instanceId") REFERENCES "Instance"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "WebhookEventSetting_instanceId_idx"
ON "WebhookEventSetting"("instanceId");
