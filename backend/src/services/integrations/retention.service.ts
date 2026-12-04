import { WebhookDispatchJobStatus } from "@prisma/client";
import { prisma } from "../../database/prisma";
import { env } from "../../config/env";
import { safeLogError } from "../../utils/redaction";

export const RETENTION_SWEEP_INTERVAL_MS = 6 * 60 * 60 * 1000;

export type RetentionSweepResult = {
  integrationReplayKeys: number;
  webhookReplayKeys: number;
  integrationIngressLogs: number;
  webhookDispatchJobs: number;
  cutoff: string;
};

/**
 * Expurgo de dados operacionais (LGPD): replay keys expiradas e logs de ingresso
 * mais antigos que `LOG_RETENTION_DAYS`. Payloads de pedido/pagamento não ficam
 * guardados indefinidamente.
 */
export async function runRetentionSweep(now = new Date()): Promise<RetentionSweepResult> {
  const retentionMs = env.LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const cutoff = new Date(now.getTime() - retentionMs);

  const integrationReplayKeys = await prisma.integrationReplayKey.deleteMany({
    where: { expiresAt: { lt: now } },
  });

  const webhookReplayKeys = await prisma.webhookReplayKey.deleteMany({
    where: { expiresAt: { lt: now } },
  });

  const integrationIngressLogs = await prisma.integrationIngressLog.deleteMany({
    where: { receivedAt: { lt: cutoff } },
  });

  const webhookDispatchJobs = await prisma.webhookDispatchJob.deleteMany({
    where: {
      createdAt: { lt: cutoff },
      status: {
        in: [
          WebhookDispatchJobStatus.SENT,
          WebhookDispatchJobStatus.FAILED,
        ],
      },
    },
  });

  return {
    integrationReplayKeys: integrationReplayKeys.count,
    webhookReplayKeys: webhookReplayKeys.count,
    integrationIngressLogs: integrationIngressLogs.count,
    webhookDispatchJobs: webhookDispatchJobs.count,
    cutoff: cutoff.toISOString(),
  };
}

export function startRetentionJob(logger?: {
  info: (obj: unknown, msg?: string) => void;
  warn: (obj: unknown, msg?: string) => void;
}): NodeJS.Timeout {
  const sweep = async () => {
    try {
      const result = await runRetentionSweep();
      logger?.info({ retention: result }, "retenção de dados executada");
    } catch (err) {
      logger?.warn({ err: safeLogError(err) }, "falha na retenção de dados");
    }
  };

  const timer = setInterval(() => {
    void sweep();
  }, RETENTION_SWEEP_INTERVAL_MS);
  timer.unref?.();

  // Em teste nao ha banco: evita ruido de conexao no boot.
  if (env.NODE_ENV !== "test") void sweep();

  return timer;
}
