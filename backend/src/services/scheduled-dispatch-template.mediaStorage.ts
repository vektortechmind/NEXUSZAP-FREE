import path from "node:path";
import { inferDispatchMediaMimeType, normalizeDispatchMediaPathToken, parseDispatchMediaUrl, readDispatchMedia, resolveDispatchMediaRoot, resolveDispatchMediaStoragePath, writeDispatchMedia } from "./scheduled-dispatch-mediaStorage.shared";

export type ScheduledDispatchTemplateMediaKind = "IMAGE" | "VIDEO";
const root = () => resolveDispatchMediaRoot(process.env.SCHEDULED_DISPATCH_TEMPLATE_MEDIA_STORAGE_ROOT, "scheduled-dispatch-template-media");
const label = "scheduled dispatch template media";
const safe = normalizeDispatchMediaPathToken;

export function buildScheduledDispatchTemplateMediaStoragePath(input: { mediaId: string; fileName: string }) { return path.join(safe(input.mediaId), safe(input.fileName)); }
export function buildScheduledDispatchTemplateMediaUrl(input: { mediaId: string; fileName: string }) { return `/api/scheduled-dispatch-templates/media/${encodeURIComponent(safe(input.mediaId))}/${encodeURIComponent(safe(input.fileName))}`; }
export function resolveScheduledDispatchTemplateMediaStoragePath(storagePath: string) { return resolveDispatchMediaStoragePath(root(), storagePath, label); }
export function resolveScheduledDispatchTemplateMediaKind(contentType: "image" | "video"): ScheduledDispatchTemplateMediaKind { return contentType === "video" ? "VIDEO" : "IMAGE"; }
export function inferScheduledDispatchTemplateMediaMimeType(fileName: string, fallbackMimeType: string | null, kind: ScheduledDispatchTemplateMediaKind) { return inferDispatchMediaMimeType(fileName, fallbackMimeType, kind); }
export async function writeScheduledDispatchTemplateMedia(input: { mediaId: string; fileName: string; buffer: Buffer; mimeType: string; kind: ScheduledDispatchTemplateMediaKind }) { const storagePath = buildScheduledDispatchTemplateMediaStoragePath(input); await writeDispatchMedia({ root: root(), label, storagePath, buffer: input.buffer, mimeType: input.mimeType, kind: input.kind }); return { storagePath, mediaUrl: buildScheduledDispatchTemplateMediaUrl(input) }; }
export async function readScheduledDispatchTemplateMedia(input: { mediaId: string; fileName: string }) { const storagePath = buildScheduledDispatchTemplateMediaStoragePath(input); const kind = resolveScheduledDispatchTemplateMediaKind(/\.(mp4|m4v|mov|webm|3gp)$/i.test(input.fileName) ? "video" : "image"); return { buffer: await readDispatchMedia({ root: root(), label, storagePath }), mimeType: inferScheduledDispatchTemplateMediaMimeType(input.fileName, null, kind), fileName: safe(input.fileName) }; }
export function parseScheduledDispatchTemplateMediaUrl(mediaUrl: string) { return parseDispatchMediaUrl(mediaUrl, /^\/api\/scheduled-dispatch-templates\/media\/([^/]+)\/([^/]+)$/i, ["mediaId", "fileName"]) as { mediaId: string; fileName: string } | null; }
export function isScheduledDispatchTemplateMediaUrl(mediaUrl: string) { return parseScheduledDispatchTemplateMediaUrl(mediaUrl) !== null; }
