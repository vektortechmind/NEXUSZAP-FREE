import {
  createPrismaWebhookIngressStore,
  createWebhookIngressService,
  webhookIngressService,
  type WebhookIngressStore,
} from "./webhookIngress.service";

type WebhookDispatchWorkerDeps = {
  store?: WebhookIngressStore;
  ingressService?: ReturnType<typeof createWebhookIngressService>;
  intervalMs?: number;
  batchSize?: number;
};

export function createWebhookDispatchWorker(deps: WebhookDispatchWorkerDeps = {}) {
  const store = deps.store ?? createPrismaWebhookIngressStore();
  const ingressService = deps.ingressService ?? webhookIngressService;
  const intervalMs = Math.max(deps.intervalMs ?? 15_000, 1_000);
  const batchSize = Math.min(Math.max(deps.batchSize ?? 10, 1), 100);

  let timer: NodeJS.Timeout | null = null;
  let running = false;

  return {
    async runDue(now = new Date()) {
      if (running) return 0;
      running = true;
      try {
        const jobs = await store.claimDueJobs({ now, limit: batchSize });
        for (const job of jobs) {
          // react-doctor-disable-next-line react-doctor/async-await-in-loop -- Webhook jobs use the WhatsApp runtime and are processed sequentially to avoid socket contention.
          await ingressService.dispatchJob(job);
        }
        return jobs.length;
      } finally {
        running = false;
      }
    },

    start() {
      if (timer) return;
      timer = setInterval(() => {
        void this.runDue().catch(() => undefined);
      }, intervalMs);
    },

    stop() {
      if (!timer) return;
      clearInterval(timer);
      timer = null;
    },
  };
}

export const webhookDispatchWorker = createWebhookDispatchWorker();
