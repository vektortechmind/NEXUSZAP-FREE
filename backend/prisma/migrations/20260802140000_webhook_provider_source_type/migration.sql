DO $$
BEGIN
  CREATE TYPE "WebhookProviderSourceType" AS ENUM ('GENERIC', 'GETFY', 'CAKTO');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "WebhookEndpoint"
  ADD COLUMN IF NOT EXISTS "sourceType" "WebhookProviderSourceType" NOT NULL DEFAULT 'GENERIC';

CREATE INDEX IF NOT EXISTS "WebhookEndpoint_sourceType_idx" ON "WebhookEndpoint"("sourceType");
