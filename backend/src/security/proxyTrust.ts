import { isIP } from "node:net";

/**
 * Confiança de proxy do Fastify.
 *
 * Contexto: em Fastify >= 5.8.3 a forma `trustProxy: true` e a forma numérica
 * (`trustProxy: 1`, hop-count) permitem spoofing de `X-Forwarded-*` por um cliente que
 * alcance a origem diretamente (CVE-2026-16732 / GHSA-3m5p-2c4r-xxw2). A partir de
 * 5.12.1 o número foi desativado e removido do tipo.
 *
 * Solução: função que valida o ENDEREÇO do peer imediato (não só o hop). Só confiamos
 * quando o peer imediato é o proxy da rede local (loopback/privado), que é o caso do
 * Nginx do frontend no Docker Compose. Para cadeia de proxies externa, defina
 * `TRUSTED_PROXY_CIDRS` manualmente - nunca `trustProxy: true`.
 */

function ipv4ToBytes(address: string): number[] | null {
  const parts = address.split(".");
  if (parts.length !== 4) return null;
  const bytes = parts.map((part) => Number(part));
  if (bytes.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) return null;
  return bytes;
}

function isLoopbackOrPrivateIPv4(bytes: number[]): boolean {
  const [first, second] = bytes;
  if (first === 127) return true;
  if (first === 10) return true;
  if (first === 172 && second >= 16 && second <= 31) return true;
  if (first === 192 && second === 168) return true;
  if (first === 169 && second === 254) return true;
  return false;
}

function normalizeAddress(address: unknown): string | null {
  if (typeof address !== "string") return null;
  const trimmed = address.trim();
  if (!trimmed) return null;

  // Endereços IPv4 mapeados em IPv6 (::ffff:172.18.0.5) aparecem no socket do Docker.
  if (trimmed.toLowerCase().startsWith("::ffff:")) {
    const mapped = trimmed.slice(7);
    return isIP(mapped) === 4 ? mapped : null;
  }

  return isIP(trimmed) ? trimmed : null;
}

/** Classifica apenas endereços internos: loopback, privado, link-local e IPv6 ULA. */
export function isInternalProxyAddress(address: string): boolean {
  const normalized = normalizeAddress(address);
  if (!normalized) return false;

  if (isIP(normalized) === 4) {
    const bytes = ipv4ToBytes(normalized);
    return Boolean(bytes && isLoopbackOrPrivateIPv4(bytes));
  }

  const lower = normalized.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) return true;
  return false;
}

/**
 * `trustProxy` do Fastify: confia somente no peer imediato (hop 0) quando ele é
 * interno. Entradas de `X-Forwarded-For` injetadas pelo cliente ficam à esquerda do
 * endereço real do proxy e são descartadas.
 */
export function trustImmediateInternalProxy(address: string, hop: number): boolean {
  return hop === 0 && isInternalProxyAddress(address);
}
