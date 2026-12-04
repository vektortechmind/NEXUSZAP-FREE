import { randomUUID } from "crypto";
import { readEnvValue, updateEnvFile } from "./setup.service";

/**
 * Versao de sessao do painel.
 *
 * O admin e unico e vive no `.env` (nao ha tabela de usuarios). Guardar a versao
 * no mesmo arquivo mantem o boot e os testes sem dependencia de banco.
 * Incrementar em logout e troca de senha revoga TODO token emitido antes.
 */
export const SESSION_VERSION_KEY = "SESSION_VERSION";
const MAX_SESSION_AGE = "12h";

export function buildSessionPayload(input: {
  email: string;
  role: "admin";
  sessionVersion: number;
}) {
  return {
    email: input.email,
    role: input.role,
    jti: randomUUID(),
    sv: input.sessionVersion,
  };
}

export function sessionExpiresIn(): string {
  return MAX_SESSION_AGE;
}

export function getSessionVersion(): number {
  const raw = readEnvValue(SESSION_VERSION_KEY) ?? process.env[SESSION_VERSION_KEY];
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

/** Incrementa a versao de sessao: todo token emitido antes desta chamada deixa de valer. */
export function bumpSessionVersion(): number {
  const next = getSessionVersion() + 1;
  updateEnvFile({ [SESSION_VERSION_KEY]: String(next) });
  return next;
}

/**
 * Validacao estrita: o token precisa carregar uma versao inteira positiva e igual
 * a versao corrente. Token sem `sv` (emitido antes desta versao) e recusado.
 */
export function isSessionVersionCurrent(value: unknown): boolean {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) return false;
  return value === getSessionVersion();
}
