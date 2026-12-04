import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { readEnvFileValue, updateEnvFile } from "./setup.service";

/**
 * Hash de senha do administrador.
 *
 * Padrão: OWASP Password Storage Cheat Sheet - Argon2id quando disponível; scrypt é o
 * fallback recomendado. Aqui usamos scrypt do módulo `crypto` do Node para não exigir
 * dependência nativa/binário no container `node:24-bookworm-slim`.
 * Perfil: N=2^15, r=8, p=3 (~32 MiB por hash, mesma classe de defesa do perfil
 * mínimo da OWASP que troca RAM por paralelismo).
 */
export const ADMIN_PASSWORD_HASH_KEY = "ADMIN_PASSWORD_HASH";
export const ADMIN_PASSWORD_KEY = "ADMIN_PASSWORD";

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 256;

const SCRYPT_N = 2 ** 15;
const SCRYPT_R = 8;
const SCRYPT_P = 3;
const SCRYPT_MAX_N = 2 ** 17;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
const SCRYPT_MAXMEM = 256 * 1024 * 1024;
const HASH_PREFIX = "scrypt";
const HASH_PATTERN = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/;

const scrypt = promisify(scryptCallback) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number }
) => Promise<Buffer>;

export class AdminPasswordError extends Error {
  statusCode = 400;
  code = "ADMIN_PASSWORD_INVALID";

  constructor(message = "Senha do administrador inválida.") {
    super(message);
    this.name = "ADMIN_PASSWORD_INVALID";
  }
}

export function hasStrongPasswordShape(value: string): boolean {
  return /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}

/** Validação estrita usada antes de gerar/alterar a senha. */
export function assertStrongPassword(value: string): void {
  if (typeof value !== "string") throw new AdminPasswordError("Senha deve ser texto.");
  if (value.length < MIN_PASSWORD_LENGTH) {
    throw new AdminPasswordError(`Use no mínimo ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (value.length > MAX_PASSWORD_LENGTH) {
    throw new AdminPasswordError("Senha excede o tamanho máximo permitido.");
  }
  if (!hasStrongPasswordShape(value)) {
    throw new AdminPasswordError("Use maiúscula, minúscula, número e símbolo.");
  }
}

export function isPasswordHash(value: string | undefined | null): boolean {
  return typeof value === "string" && HASH_PATTERN.test(value);
}

/** Hash sem politica de forca: usado na migracao de senha legada ja existente. */
async function hashPasswordValue(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scrypt(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });

  return [
    HASH_PREFIX,
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64"),
    derived.toString("base64"),
  ].join("$");
}

/** Senha nova/cliente: exige a politica completa antes de gerar o hash. */
export async function hashAdminPassword(password: string): Promise<string> {
  assertStrongPassword(password);
  return hashPasswordValue(password);
}

/**
 * Verificação estrita: rejeita hash malformado, parâmetros fora dos limites
 * permitidos e compara o digest em tempo constante.
 */
export async function verifyAdminPassword(password: string, storedHash: string | undefined | null): Promise<boolean> {
  if (typeof password !== "string" || password.length === 0) return false;
  if (password.length > MAX_PASSWORD_LENGTH) return false;
  if (!isPasswordHash(storedHash)) return false;

  const match = HASH_PATTERN.exec(String(storedHash));
  if (!match) return false;

  const [, rawN, rawR, rawP, rawSalt, rawDigest] = match;
  const N = Number(rawN);
  const r = Number(rawR);
  const p = Number(rawP);

  if (!Number.isInteger(N) || N < 2 ** 14 || N > SCRYPT_MAX_N || (N & (N - 1)) !== 0) return false;
  if (!Number.isInteger(r) || r < 1 || r > 32) return false;
  if (!Number.isInteger(p) || p < 1 || p > 16) return false;

  const salt = Buffer.from(rawSalt, "base64");
  const expected = Buffer.from(rawDigest, "base64");
  if (salt.length !== SALT_BYTES || expected.length !== KEY_LENGTH) return false;

  try {
    const derived = await scrypt(password, salt, expected.length, {
      N,
      r,
      p,
      maxmem: SCRYPT_MAXMEM,
    });
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function getStoredAdminPasswordHash(): string | undefined {
  const hash = readEnvFileValue(ADMIN_PASSWORD_HASH_KEY) ?? process.env[ADMIN_PASSWORD_HASH_KEY];
  return isPasswordHash(hash) ? hash : undefined;
}

export function getStoredPlaintextAdminPassword(): string | undefined {
  const value = readEnvFileValue(ADMIN_PASSWORD_KEY) ?? process.env[ADMIN_PASSWORD_KEY];
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed.length > 0 ? trimmed : undefined;
}

export function isAdminPasswordConfigured(): boolean {
  return Boolean(getStoredAdminPasswordHash());
}

export async function setAdminPassword(password: string): Promise<string> {
  const hash = await hashAdminPassword(password);

  updateEnvFile({ [ADMIN_PASSWORD_HASH_KEY]: hash });
  updateEnvFile({}, [ADMIN_PASSWORD_KEY]);

  return hash;
}

/**
 * Migração idempotente no boot: se existe senha em texto puro e ainda não existe hash,
 * gera o hash, persiste e remove o texto puro do `.env` e do processo.
 */
export async function migratePlaintextAdminPassword(logger?: { warn: (obj: unknown, msg?: string) => void }) {
  if (getStoredAdminPasswordHash()) {
    if (getStoredPlaintextAdminPassword()) {
      updateEnvFile({}, [ADMIN_PASSWORD_KEY]);
    }
    return false;
  }

  const plaintext = getStoredPlaintextAdminPassword();
  if (!plaintext) return false;
  if (plaintext.length > MAX_PASSWORD_LENGTH) {
    logger?.warn(
      { code: "ADMIN_PASSWORD_TOO_LONG" },
      "ADMIN_PASSWORD em texto puro excede o tamanho maximo; ajuste manualmente para migrar."
    );
    return false;
  }

  // Politica de forca vale para senhas NOVAS. A legada e migrada como esta
  // (bloquear o login de uma instalacao existente seria pior) com aviso de troca.
  const hash = await hashPasswordValue(plaintext);
  const weak = !hasStrongPasswordShape(plaintext) || plaintext.length < MIN_PASSWORD_LENGTH;

  updateEnvFile({ [ADMIN_PASSWORD_HASH_KEY]: hash });
  updateEnvFile({}, [ADMIN_PASSWORD_KEY]);

  logger?.warn(
    { code: weak ? "ADMIN_PASSWORD_MIGRATED_WEAK" : "ADMIN_PASSWORD_MIGRATED" },
    weak
      ? "ADMIN_PASSWORD migrada para hash e removida do ambiente; a senha esta fora da politica e deve ser trocada no painel."
      : "ADMIN_PASSWORD migrada para hash e removida do ambiente."
  );
  return true;
}
