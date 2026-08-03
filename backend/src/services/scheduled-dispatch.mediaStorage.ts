import path from "node:path";
import { inferDispatchMediaMimeType, normalizeDispatchMediaPathToken, parseDispatchMediaUrl, readDispatchMedia, resolveDispatchMediaRoot, resolveDispatchMediaStoragePath, writeDispatchMedia } from "./scheduled-dispatch-mediaStorage.shared";

export type ScheduledDispatchMediaKind = "IMAGE" | "VIDEO";
const root = () => resolveDispatchMediaRoot(process.env.SCHEDULED_DISPATCH_MEDIA_STORAGE_ROOT, "scheduled-dispatch-media");
const label = "scheduled dispatch media";
const safe = normalizeDispatchMediaPathToken;

export function buildScheduledDispatchMediaStoragePath(input: { instanceId: string; mediaId: string; fileName: string }) { return path.join(safe(input.instanceId), `${safe(input.mediaId)}--${safe(input.fileName)}`); }
export function buildScheduledDispatchMediaUrl(input: { instanceId: string; mediaId: string; fileName: string }) { return `/api/scheduled-dispatches/media/${encodeURIComponent(safe(input.instanceId))}/${encodeURIComponent(safe(input.mediaId))}/${encodeURIComponent(safe(input.fileName))}`; }
export function resolveScheduledDispatchMediaStoragePath(storagePath: string) { return resolveDispatchMediaStoragePath(root(), storagePath, label); }
export function resolveScheduledDispatchMediaKind(contentType: "image" | "video"): ScheduledDispatchMediaKind { return contentType === "video" ? "VIDEO" : "IMAGE"; }
export function inferScheduledDispatchMediaMimeType(fileName: string, fallbackMimeType: string | null, kind: ScheduledDispatchMediaKind) { return inferDispatchMediaMimeType(fileName, fallbackMimeType, kind); }
export async function writeScheduledDispatchMedia(input: { instanceId: string; mediaId: string; fileName: string; buffer: Buffer; mimeType: string; kind: ScheduledDispatchMediaKind }) { const storagePath = buildScheduledDispatchMediaStoragePath(input); await writeDispatchMedia({ root: root(), label, storagePath, buffer: input.buffer, mimeType: input.mimeType, kind: input.kind }); return { storagePath, mediaUrl: buildScheduledDispatchMediaUrl(input) }; }
export async function readScheduledDispatchMedia(input: { instanceId: string; mediaId: string; fileName: string }) { const storagePath = buildScheduledDispatchMediaStoragePath(input); const kind = resolveScheduledDispatchMediaKind(/\.(mp4|m4v|mov|webm|3gp)$/i.test(input.fileName) ? "video" : "image"); return { buffer: await readDispatchMedia({ root: root(), label, storagePath }), mimeType: inferScheduledDispatchMediaMimeType(input.fileName, null, kind), fileName: safe(input.fileName) }; }
export function parseScheduledDispatchMediaUrl(mediaUrl: string) { return parseDispatchMediaUrl(mediaUrl, /^\/api\/scheduled-dispatches\/media\/([^/]+)\/([^/]+)\/([^/]+)$/i, ["instanceId", "mediaId", "fileName"]) as { instanceId: string; mediaId: string; fileName: string } | null; }
export function isScheduledDispatchMediaUrl(mediaUrl: string) { return parseScheduledDispatchMediaUrl(mediaUrl) !== null; }
