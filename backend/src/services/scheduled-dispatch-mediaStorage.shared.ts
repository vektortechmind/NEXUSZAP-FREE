import fs from "node:fs/promises";
import path from "node:path";
import { sanitizeFilename } from "./fileSecurity.service";
import { validateChatMedia, type ChatMediaKind } from "./chat.mediaStorage";

export type DispatchStoredMediaKind = "IMAGE" | "VIDEO";

export function normalizeDispatchMediaPathToken(value: string) {
  return sanitizeFilename(value).replace(/\s+/g, "_");
}

export function resolveDispatchMediaRoot(configuredRoot: string | undefined, defaultDirectory: string) {
  const configured = configuredRoot?.trim();
  if (configured) return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
  return path.resolve(process.cwd(), "storage", defaultDirectory);
}

export function resolveDispatchMediaStoragePath(root: string, storagePath: string, label: string) {
  const absolute = path.resolve(root, storagePath);
  if (absolute !== root && !absolute.startsWith(`${root}${path.sep}`)) {
    throw new Error(`${label} storagePath fora do diretorio permitido`);
  }
  return absolute;
}

export function inferDispatchMediaMimeType(fileName: string, fallbackMimeType: string | null, kind: DispatchStoredMediaKind) {
  const lowerMime = fallbackMimeType?.toLowerCase() ?? "";
  if (lowerMime && lowerMime !== "application/octet-stream") return fallbackMimeType;
  const lowerName = fileName.toLowerCase();
  if (kind === "IMAGE") {
    if (/\.(jpg|jpeg)$/.test(lowerName)) return "image/jpeg";
    if (lowerName.endsWith(".webp")) return "image/webp";
    if (lowerName.endsWith(".gif")) return "image/gif";
    if (/\.(heic|heif)$/.test(lowerName)) return `image/${lowerName.slice(-4)}`;
    return "image/png";
  }
  if (lowerName.endsWith(".mov")) return "video/quicktime";
  if (lowerName.endsWith(".webm")) return "video/webm";
  if (lowerName.endsWith(".3gp")) return "video/3gpp";
  return "video/mp4";
}

export async function writeDispatchMedia(input: { root: string; label: string; storagePath: string; buffer: Buffer; mimeType: string; kind: DispatchStoredMediaKind }) {
  validateChatMedia({ messageType: input.kind as ChatMediaKind, mimeType: input.mimeType, sizeBytes: input.buffer.length });
  const absolute = resolveDispatchMediaStoragePath(input.root, input.storagePath, input.label);
  await fs.mkdir(path.dirname(absolute), { recursive: true });
  await fs.writeFile(absolute, input.buffer);
}

export async function readDispatchMedia(input: { root: string; label: string; storagePath: string }) {
  return fs.readFile(resolveDispatchMediaStoragePath(input.root, input.storagePath, input.label));
}

export function parseDispatchMediaUrl(mediaUrl: string, pattern: RegExp, keys: string[]) {
  try {
    const pathname = /^https?:\/\//i.test(mediaUrl) ? new URL(mediaUrl).pathname : mediaUrl;
    const match = pathname.match(pattern);
    if (!match) return null;
    return Object.fromEntries(keys.map((key, index) => [key, decodeURIComponent(match[index + 1])]));
  } catch {
    return null;
  }
}
