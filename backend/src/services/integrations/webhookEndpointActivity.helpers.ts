import { IntegrationDispatchStatus, IntegrationIngressStatus, WebhookDispatchJobStatus } from "@prisma/client";

type ActivitySources = {
  replayKeys: Array<{ id: string; webhookId: string; dedupKey: string; requestTimestamp: Date }>;
  jobs: Array<{ id: string; dedupKey: string; eventSlug: string; scheduledAt: Date; status: WebhookDispatchJobStatus; failureCode: string | null; providerMessageId: string | null; processedAt: Date | null }>;
  ingressLogs: Array<{ id: string; dedupKey: string | null; eventSlug: string | null; status: IntegrationIngressStatus; failureCode: string | null; receivedAt: Date; processedAt: Date | null }>;
  dispatchLogs: Array<{ id: string; dedupKey: string | null; eventSlug: string | null; dispatchStatus: IntegrationDispatchStatus; failureCode: string | null; providerMessageId: string | null; processedAt: Date | null }>;
};

function resolveActivityStatus(
  job: ActivitySources["jobs"][number] | undefined,
  dispatch: ActivitySources["dispatchLogs"][number] | undefined,
  ingress: ActivitySources["ingressLogs"][number] | undefined
) {
  if (job) {
    if (job.status === WebhookDispatchJobStatus.PENDING) return "scheduled";
    if (job.status === WebhookDispatchJobStatus.PROCESSING) return "processing";
    return job.status === WebhookDispatchJobStatus.SENT ? "sent" : "failed";
  }
  if (dispatch) return dispatch.dispatchStatus === IntegrationDispatchStatus.SENT ? "sent" : "failed";
  if (!ingress) return "accepted";
  return ingress.status === IntegrationIngressStatus.ACCEPTED ? "accepted" : "rejected";
}

export function mapWebhookEndpointActivity(input: ActivitySources) {
  const jobsByDedup = new Map(input.jobs.map((job) => [job.dedupKey, job]));
  const ingressByDedup = new Map(input.ingressLogs.filter((item): item is typeof item & { dedupKey: string } => Boolean(item.dedupKey)).map((item) => [item.dedupKey, item]));
  const dispatchByDedup = new Map(input.dispatchLogs.filter((item): item is typeof item & { dedupKey: string } => Boolean(item.dedupKey)).map((item) => [item.dedupKey, item]));
  return input.replayKeys.map((replay) => {
    const job = jobsByDedup.get(replay.dedupKey);
    const ingress = ingressByDedup.get(replay.dedupKey);
    const dispatch = dispatchByDedup.get(replay.dedupKey);
    const status = resolveActivityStatus(job, dispatch, ingress);
    return { id: job?.id ?? ingress?.id ?? replay.id, webhookId: replay.webhookId, eventSlug: job?.eventSlug ?? ingress?.eventSlug ?? dispatch?.eventSlug ?? null, dedupKey: replay.dedupKey, status, receivedAt: ingress?.receivedAt ?? replay.requestTimestamp, scheduledAt: job?.scheduledAt ?? null, processedAt: job?.processedAt ?? dispatch?.processedAt ?? ingress?.processedAt ?? null, failureCode: job?.failureCode ?? dispatch?.failureCode ?? ingress?.failureCode ?? null, providerMessageId: job?.providerMessageId ?? dispatch?.providerMessageId ?? null };
  });
}
