import { randomBytes, timingSafeEqual } from "crypto";
import { FastifyReply, FastifyRequest } from "fastify";
import type { IncomingHttpHeaders } from "node:http";

const CSRF_COOKIE_NAME = "csrfToken";
const CSRF_HEADER_NAME = "x-csrf-token";
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
/**
 * Isencoes explicitas e minimas. `/api/auth/change-password` NAO entra aqui: e rota
 * mutante e sensivel, protegida por CSRF como qualquer outra.
 * - login: ainda nao existe sessao/cookie CSRF para comparar.
 * - setup: protegido por SETUP_TOKEN (header) e disponivel so antes do primeiro admin.
 * - webhooks e integrations: chamadores externos nao enviam cookie de sessao.
 */
const CSRF_EXEMPT_PATHS = new Set([
  "/api/auth/login",
  "/api/setup/docker",
  "/api/setup/admin",
  "/api/integrations/events"
]);
const ORIGIN_GUARD_EXEMPT_PATHS = new Set(["/api/integrations/events"]);
const WEBHOOK_PUBLIC_PATH_PREFIX = "/api/webhooks/";

export const csrfCookieName = CSRF_COOKIE_NAME;
export const csrfHeaderName = CSRF_HEADER_NAME;
export function generateCsrfToken(): string {
  return randomBytes(32).toString("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function getHeaderValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function requestPath(request: FastifyRequest): string {
  return request.url.split("?")[0];
}

function isMutatingRequest(request: FastifyRequest): boolean {
  return MUTATING_METHODS.has(request.method.toUpperCase());
}

function isCsrfExempt(request: FastifyRequest): boolean {
  const path = requestPath(request);
  return CSRF_EXEMPT_PATHS.has(path) || path.startsWith(WEBHOOK_PUBLIC_PATH_PREFIX);
}

function isOriginGuardExempt(request: FastifyRequest): boolean {
  const path = requestPath(request);
  return ORIGIN_GUARD_EXEMPT_PATHS.has(path) || path.startsWith(WEBHOOK_PUBLIC_PATH_PREFIX);
}

function sameOriginFromRequest(request: FastifyRequest): string | null {
  const host = getHeaderValue(request.headers.host);
  if (!host) return null;
  const forwardedProto = getHeaderValue(request.headers["x-forwarded-proto"]);
  const proto = forwardedProto?.split(",")[0]?.trim() || "http";
  return `${proto}://${host}`;
}

function hostnameFromHost(host: string | undefined): string | null {
  if (!host) return null;
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return null;
  }
}

function originHostMatchesHeaders(headers: IncomingHttpHeaders, requestOrigin: string): boolean {
  try {
    const originHostname = new URL(requestOrigin).hostname;
    const hostHostname = hostnameFromHost(getHeaderValue(headers.host));
    const forwardedHostHostname = hostnameFromHost(getHeaderValue(headers["x-forwarded-host"]));
    return Boolean(originHostname && (originHostname === hostHostname || originHostname === forwardedHostHostname));
  } catch {
    return false;
  }
}

function headerOrigin(headerValue: string | string[] | undefined): string | null {
  const raw = getHeaderValue(headerValue);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.origin === "null" ? null : parsed.origin;
  } catch {
    return null;
  }
}

export function buildAllowedOrigins(corsOrigins: string[], env: "development" | "test" | "production") {
  const allowed = new Set(corsOrigins.filter(Boolean));
  if (env !== "production") {
    allowed.add("http://localhost:3000");
    allowed.add("http://127.0.0.1:3000");
  }
  return allowed;
}

export function createOriginGuard(
  allowedOrigins: Set<string>,
  env: "development" | "test" | "production"
) {
  return async function verifyOrigin(request: FastifyRequest, reply: FastifyReply) {
    if (!isMutatingRequest(request) || isOriginGuardExempt(request)) return;

    const origin = headerOrigin(request.headers.origin);
    const refererOrigin = headerOrigin(request.headers.referer);
    if ((request.headers.origin !== undefined && !origin) || (request.headers.referer !== undefined && !refererOrigin)) {
      return reply.status(403).send({ error: "Origem da requisição ausente ou inválida" });
    }
    const requestOrigin = origin ?? refererOrigin;

    if (!requestOrigin) {
      if (env === "production") {
        return reply.status(403).send({ error: "Origem da requisição ausente ou inválida" });
      }
      return;
    }

    const sameOrigin = sameOriginFromRequest(request);
    if (allowedOrigins.has(requestOrigin) || requestOrigin === sameOrigin || originHostMatchesHeaders(request.headers, requestOrigin)) return;

    return reply.status(403).send({ error: "Origem da requisição não permitida" });
  };
}

export function isCorsOriginAllowedForRequest(
  request: FastifyRequest,
  allowedOrigins: Set<string>,
  env: "development" | "test" | "production"
): boolean {
  return isCorsOriginAllowedForHeaders(request.headers, allowedOrigins, env);
}

/** Shared browser-origin policy for Fastify and the Socket.IO handshake. */
export function isCorsOriginAllowedForHeaders(
  headers: IncomingHttpHeaders,
  allowedOrigins: Set<string>,
  env: "development" | "test" | "production"
): boolean {
  if (headers.origin === undefined) return true;
  const origin = headerOrigin(headers.origin);
  if (!origin) return false;
  if (allowedOrigins.has(origin) || originHostMatchesHeaders(headers, origin)) return true;
  if (env !== "production") {
    try {
      const hostname = new URL(origin).hostname;
      return hostname === "localhost" || hostname === "127.0.0.1";
    } catch {
      return false;
    }
  }
  return false;
}

export async function verifyCsrf(request: FastifyRequest, reply: FastifyReply) {
  if (!isMutatingRequest(request) || isCsrfExempt(request)) return;

  return verifyCsrfStrict(request, reply);
}

export async function verifyCsrfStrict(request: FastifyRequest, reply: FastifyReply) {
  if (!isMutatingRequest(request)) return;

  const csrfCookie = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = getHeaderValue(request.headers[CSRF_HEADER_NAME]);

  if (!csrfCookie || !csrfHeader || !safeEqual(csrfCookie, csrfHeader)) {
    return reply.status(403).send({ error: "CSRF token ausente ou inválido" });
  }
}

/**
 * Verificacao estrita de sessao: JWT valido E `sv` (sessionVersion) igual ao atual.
 * Sem isso, um token vazado continuaria valido para sempre (login, logout e troca de
 * senha sao os unicos eventos que incrementam a versao).
 */
export async function verifyJwt(request: FastifyRequest, reply: FastifyReply) {
  const jwtRequest = request as FastifyRequest & { jwtVerify: (options: { onlyCookie: boolean }) => Promise<void> };
  try {
    await jwtRequest.jwtVerify({ onlyCookie: true });
  } catch {
    return reply.status(401).send({ error: "Sessão inválida ou não autorizada" });
  }

  const payload = (request as FastifyRequest & { user?: { sv?: unknown } }).user;
  const { isSessionVersionCurrent } = await import("../services/session.service");
  if (!isSessionVersionCurrent(payload?.sv)) {
    const cookieReply = reply as FastifyReply & {
      clearCookie: (name: string, options: { path: string }) => unknown;
    };
    cookieReply.clearCookie("token", { path: "/" });
    cookieReply.clearCookie(CSRF_COOKIE_NAME, { path: "/" });
    return reply.status(401).send({ error: "Sessão expirada. Entre novamente." });
  }
}
