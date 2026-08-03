# Webhook event extra messages

## Deploy Strategy

Apply this migration before deploying the application version that exposes extra event messages. The new table is additive and existing webhook events continue to work without extra messages.

## Rollback Strategy

Roll back the application first. Dropping `WebhookEventExtraMessage` removes configured supplemental messages, so export or preserve its data before a database rollback.
