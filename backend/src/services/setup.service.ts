import fs from "fs";
import path from "path";
import { timingSafeEqual } from "crypto";

type EnvUpdates = Record<string, string>;

const DEFAULT_ADMIN_EMAIL = "admin@nexuszap.com";

function hasEnvFileOverride(): boolean {
  return typeof process.env.NEXUS_ENV_FILE === "string" && process.env.NEXUS_ENV_FILE.trim().length > 0;
}

function resolveEnvPath(): string {
  const candidates = [
    process.env.NEXUS_ENV_FILE,
    path.join(process.cwd(), ".env"),
    path.join(process.cwd(), "backend", ".env")
  ].filter(Boolean) as string[];

  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0];
}

function resolveFrontendProductionEnvPath(): string {
  if (process.env.NEXUS_FRONTEND_ENV_FILE) {
    return process.env.NEXUS_FRONTEND_ENV_FILE;
  }

  const candidates = [
    process.env.UPDATE_WORKSPACE_DIR ? path.join(process.env.UPDATE_WORKSPACE_DIR, "frontend", ".env.production") : null,
    path.resolve(process.cwd(), "..", "frontend", ".env.production"),
    path.resolve(process.cwd(), "frontend", ".env.production")
  ].filter(Boolean) as string[];

  return candidates.find((candidate) => fs.existsSync(path.dirname(candidate))) ?? candidates[0];
}

function quoteEnvValue(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\$/g, "\\$").replace(/`/g, "\\`")}"`;
}

/** Desfaz o escape aplicado em quoteEnvValue (`\$`, `\"`, `\\`, `` \` ``). */
function unescapeEnvValue(value: string): string {
  return value.replace(/\\(["`$\\])/g, "$1");
}

function parseEnvLine(line: string): { key: string; value: string } | null {
  const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!match) return null;
  const raw = match[2].trim();
  const quoted = /^['"]/.test(raw);
  const value = unescapeEnvValue(raw.replace(/^['"]|['"]$/g, ""));
  return { key: match[1], value: quoted ? value : raw };
}

function readEnvFile(): string[] {
  const envPath = resolveEnvPath();
  if (!fs.existsSync(envPath)) return [];
  return fs.readFileSync(envPath, "utf8").split(/\r?\n/);
}

export function readEnvFileValue(key: string): string | undefined {
  for (const line of readEnvFile()) {
    const parsed = parseEnvLine(line);
    if (parsed?.key === key) return parsed.value;
  }
  return undefined;
}

export function readConfiguredAppUrl(): string | undefined {
  if (hasEnvFileOverride()) {
    return readEnvFileValue("APP_URL");
  }
  return readEnvFileValue("APP_URL") ?? process.env.APP_URL;
}

export function readEnvValue(key: string): string | undefined {
  if (hasEnvFileOverride()) {
    return readEnvFileValue(key) ?? process.env[key];
  }
  if (process.env[key] !== undefined) return process.env[key];
  return readEnvFileValue(key);
}

export function updateEnvFile(updates: EnvUpdates, removeKeys: string[] = []): void {
  const envPath = resolveEnvPath();
  const dir = path.dirname(envPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const lines = readEnvFile();
  const seen = new Set<string>();
  const removed = new Set(removeKeys);
  const next = lines.flatMap((line) => {
    const parsed = parseEnvLine(line);
    if (!parsed) return [line];
    if (removed.has(parsed.key)) {
      delete process.env[parsed.key];
      return [];
    }
    if (!(parsed.key in updates)) return [line];
    seen.add(parsed.key);
    return [`${parsed.key}=${quoteEnvValue(updates[parsed.key])}`];
  });

  for (const [key, value] of Object.entries(updates)) {
    process.env[key] = value;
    if (!seen.has(key)) next.push(`${key}=${quoteEnvValue(value)}`);
  }

  fs.writeFileSync(envPath, `${next.filter((line, index) => line.length > 0 || index < next.length - 1).join("\n")}\n`, {
    mode: 0o600
  });
}

function updateKeyValueEnvFile(filePath: string, updates: EnvUpdates, removeKeys: string[] = []): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const lines = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8").split(/\r?\n/) : [];
  const seen = new Set<string>();
  const remove = new Set(removeKeys);
  const next = lines.flatMap((line) => {
    const parsed = parseEnvLine(line);
    if (!parsed) return [line];
    if (remove.has(parsed.key)) return [];
    if (!(parsed.key in updates)) return [line];
    seen.add(parsed.key);
    return [`${parsed.key}=${quoteEnvValue(updates[parsed.key])}`];
  });

  for (const [key, value] of Object.entries(updates)) {
    if (!seen.has(key)) next.push(`${key}=${quoteEnvValue(value)}`);
  }

  fs.writeFileSync(filePath, `${next.filter((line, index) => line.length > 0 || index < next.length - 1).join("\n")}\n`, {
    mode: 0o600
  });
}

export function removeEnvKeys(keys: string[]): void {
  for (const key of keys) {
    delete process.env[key];
  }
  updateEnvFile({}, keys);
}

export function updateFrontendProductionApiUrl(appUrl: string, panelUrl: string | null): void {
  const envPath = resolveFrontendProductionEnvPath();
  if (panelUrl && panelUrl !== appUrl) {
    updateKeyValueEnvFile(envPath, { VITE_API_URL: `${appUrl}/api` });
    return;
  }

  if (fs.existsSync(envPath)) {
    updateKeyValueEnvFile(envPath, {}, ["VITE_API_URL"]);
  }
}

export function getSetupToken(): string | undefined {
  return readEnvValue("SETUP_TOKEN") || process.env.SETUP_TOKEN;
}

function safeEqualText(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

/** Comparacao em tempo constante e sem revelar o formato do token esperado. */
export function isSetupTokenValid(token: string | undefined): boolean {
  const expected = getSetupToken();
  if (!expected || expected.length < 16) return false;
  if (typeof token !== "string") return false;
  const provided = token.trim();
  if (provided.length !== expected.length) return false;
  return safeEqualText(provided, expected);
}

export function isAdminSetupRequired(): boolean {
  if (isSetupCompleted()) return false;
  const explicit = readEnvValue("ADMIN_SETUP_REQUIRED") ?? process.env.ADMIN_SETUP_REQUIRED;
  if (explicit !== undefined) return explicit !== "false";
  return (readEnvValue("ADMIN_EMAIL") ?? process.env.ADMIN_EMAIL) === DEFAULT_ADMIN_EMAIL;
}

export function isSetupCompleted(): boolean {
  return (readEnvValue("SETUP_COMPLETED") ?? process.env.SETUP_COMPLETED) === "true";
}

export function isSetupOpen(): boolean {
  return Boolean(getSetupToken()) && isAdminSetupRequired() && !isSetupCompleted();
}

export function getAdminEmail(): string {
  return readEnvValue("ADMIN_EMAIL") ?? process.env.ADMIN_EMAIL ?? DEFAULT_ADMIN_EMAIL;
}

export function getSetupStatus() {
  const appUrl = readConfiguredAppUrl() ?? null;
  const setupCompleted = isSetupCompleted();
  const setupOpen = isSetupOpen();
  return {
    appUrl,
    dockerConfigured: Boolean(appUrl),
    adminSetupRequired: isAdminSetupRequired(),
    setupTokenRequired: Boolean(getSetupToken()),
    setupCompleted,
    setupOpen
  };
}

export function normalizePublicUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, "");
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const url = new URL(withProtocol);
  if (!url.hostname || url.hostname === "localhost") {
    throw new Error("Informe um domínio público ou IP acessível externamente.");
  }
  return url.origin;
}

export function mergeCorsOrigins(current: string | undefined, origin: string): string {
  const values = new Set((current ?? "").split(",").flatMap((value) => {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }));
  values.add(origin);
  return Array.from(values).join(",");
}
