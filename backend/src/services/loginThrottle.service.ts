export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;
const MAX_TRACKED_ACCOUNTS = 5_000;

type ThrottleEntry = {
  failures: number;
  lockedUntil: number;
  lastFailureAt: number;
};

const attempts = new Map<string, ThrottleEntry>();

function normalizeKey(email: unknown): string | null {
  if (typeof email !== "string") return null;
  const normalized = email.trim().toLowerCase();
  return normalized.length > 0 && normalized.length <= 254 ? normalized : null;
}

function prune(now: number): void {
  for (const [key, entry] of attempts) {
    if (entry.lockedUntil > now) continue;
    if (now - entry.lastFailureAt > LOGIN_LOCK_MS) attempts.delete(key);
  }

  if (attempts.size <= MAX_TRACKED_ACCOUNTS) return;

  const oldest = Array.from(attempts.entries())
    .sort((left, right) => left[1].lastFailureAt - right[1].lastFailureAt)
    .slice(0, attempts.size - MAX_TRACKED_ACCOUNTS);
  for (const [key] of oldest) attempts.delete(key);
}

export function getLoginLockStatus(email: unknown, now = Date.now()): { locked: boolean; retryAfterMs: number } {
  const key = normalizeKey(email);
  if (!key) return { locked: false, retryAfterMs: 0 };

  prune(now);
  const entry = attempts.get(key);
  if (!entry || entry.lockedUntil <= now) return { locked: false, retryAfterMs: 0 };

  return { locked: true, retryAfterMs: entry.lockedUntil - now };
}

export function registerLoginFailure(email: unknown, now = Date.now()): { locked: boolean; retryAfterMs: number } {
  const key = normalizeKey(email);
  if (!key) return { locked: false, retryAfterMs: 0 };

  prune(now);
  const entry = attempts.get(key) ?? { failures: 0, lockedUntil: 0, lastFailureAt: now };
  const failures = entry.failures + 1;
  const lockedUntil = failures >= MAX_LOGIN_FAILURES ? now + LOGIN_LOCK_MS : entry.lockedUntil;

  attempts.set(key, { failures, lockedUntil, lastFailureAt: now });
  return { locked: lockedUntil > now, retryAfterMs: Math.max(0, lockedUntil - now) };
}

export function resetLoginFailures(email: unknown): void {
  const key = normalizeKey(email);
  if (!key) return;
  attempts.delete(key);
}

export function clearLoginThrottle(): void {
  attempts.clear();
}
