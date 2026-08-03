import { INTEGRATION_DISPATCH_STATUS } from "./integrationDispatchLog.store";
import { IntegrationDispatchRuntimeError } from "./integrationDispatch.errors";

export function isRetryableIntegrationDispatchError(error: unknown): error is IntegrationDispatchRuntimeError {
  return error instanceof IntegrationDispatchRuntimeError && (
    error.dispatchStatus === INTEGRATION_DISPATCH_STATUS.FAILED_INSTANCE_OFFLINE
    || error.dispatchStatus === INTEGRATION_DISPATCH_STATUS.FAILED_SEND
  );
}

export function resolveIntegrationDispatchRetryState(error: IntegrationDispatchRuntimeError, attemptCount: number, now: Date, maxAttempts: number, backoffMs: readonly number[]) {
  if (!isRetryableIntegrationDispatchError(error)) return { retryable: false, nextRetryAt: null, lastRetryError: null, retryLockedAt: null, retryExhaustedAt: null };
  if (attemptCount >= maxAttempts) return { retryable: false, nextRetryAt: null, lastRetryError: error.code, retryLockedAt: null, retryExhaustedAt: now };
  const delayMs = backoffMs[Math.min(attemptCount - 1, backoffMs.length - 1)];
  return { retryable: true, nextRetryAt: new Date(now.getTime() + delayMs), lastRetryError: error.code, retryLockedAt: null, retryExhaustedAt: null };
}
