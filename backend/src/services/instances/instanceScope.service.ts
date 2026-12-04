export class InstanceOutOfScopeError extends Error {
  statusCode = 404;
  code = "INSTANCE_OUT_OF_SCOPE";

  constructor(message = "Instancia nao encontrada.") {
    super(message);
    this.name = "INSTANCE_OUT_OF_SCOPE";
  }
}

type ScopedPayload = {
  role?: unknown;
  instances?: unknown;
  instanceIds?: unknown;
};

function payloadInstanceIds(payload: ScopedPayload): string[] {
  const value = Array.isArray(payload.instances) ? payload.instances : payload.instanceIds;
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
}

/**
 * Escopo por instância.
 *
 * Hoje o painel é single-admin: `role: "admin"` continua com acesso total (nenhuma
 * mudança de comportamento). A checagem existe para que adicionar um segundo operador
 * não abra IDOR: um token sem `role: admin` só alcança as instâncias listadas no claim.
 */
export function isInstanceAllowed(payload: ScopedPayload | undefined, instanceId: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  if (payload.role === "admin") return true;
  if (typeof instanceId !== "string" || !instanceId.trim()) return false;

  return payloadInstanceIds(payload).includes(instanceId);
}

export function assertInstanceAllowed(payload: ScopedPayload | undefined, instanceId: unknown): void {
  if (!isInstanceAllowed(payload, instanceId)) {
    throw new InstanceOutOfScopeError();
  }
}

/** Resolve o conjunto de instâncias visíveis para o token (admin = null, sem restrição). */
export function scopedInstanceIds(payload: ScopedPayload | undefined): string[] | null {
  if (!payload || typeof payload !== "object") return [];
  if (payload.role === "admin") return null;
  return payloadInstanceIds(payload);
}
