# Story 124 Migration Notes

## Deploy Strategy

1. Apply this additive migration before exposing webhook management in the panel.
2. Generate the Prisma client after deploy with `npm exec prisma generate`.
3. New webhooks store only token hash, encrypted token and preview; do not log the full token.
4. Event settings are seeded by application code when a webhook is created.

## Rollback Strategy

1. Disable webhook management routes before rollback.
2. Drop, in order:
   - `WebhookEventSetting`
   - `WebhookEndpoint`
   - enum `WebhookEndpointStatus`
3. Regenerate the Prisma client after reverting application code.

## Operational Note

The migration is additive and does not alter existing integration credentials or dispatch tables. Existing `/api/integrations/events` behavior is unaffected.
