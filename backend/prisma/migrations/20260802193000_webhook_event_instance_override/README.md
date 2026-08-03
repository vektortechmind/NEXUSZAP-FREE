# Story 130 Migration Notes

## Deploy Strategy

1. Apply this additive migration before exposing per-event webhook instance overrides.
2. Existing event settings keep `instanceId = NULL` and inherit the webhook default instance.
3. Generate the Prisma client after deploy.

## Rollback Strategy

1. Disable the event override UI before rollback.
2. Drop `WebhookEventSetting_instanceId_fkey`, `WebhookEventSetting_instanceId_idx`, then the nullable `instanceId` column.
3. Regenerate the Prisma client after reverting application code.

## Operational Note

Jobs continue storing the effective `instanceId` at receive time. Changing an event override later does not rewrite already scheduled jobs.
