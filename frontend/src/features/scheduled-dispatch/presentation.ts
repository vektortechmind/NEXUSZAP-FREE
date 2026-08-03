import type { ScheduledDispatchContentType, ScheduledDispatchDeliveryMode, ScheduledDispatchGroup, ScheduledDispatchHistoryItem, ScheduledDispatchStatus } from "./state";

export const SCHEDULED_DISPATCH_CONTENT_TYPE_LABELS: Record<ScheduledDispatchContentType, string> = { text: "Texto", image: "Imagem", video: "Video" };
export const SCHEDULED_DISPATCH_HISTORY_CONTENT_TYPE_LABELS: Record<ScheduledDispatchHistoryItem["contentType"], string> = { TEXT: "Texto", IMAGE: "Imagem", VIDEO: "Video" };
export const SCHEDULED_DISPATCH_DELIVERY_MODE_LABELS: Record<ScheduledDispatchDeliveryMode, string> = { immediate: "Enviar agora", scheduled: "Agendar" };
export const SCHEDULED_DISPATCH_STATUS_TONE_CLASS_NAMES: Record<ScheduledDispatchStatus, string> = {
  SCHEDULED: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  PROCESSING: "bg-sky-100 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300",
  SENT: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  FAILED: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
  CANCELLED: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const SCHEDULED_DISPATCH_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

export function resolveScheduledDispatchUploadContentType(file: Pick<File, "type">): ScheduledDispatchContentType | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  return null;
}

export function formatScheduledDispatchDateTime(value: string | null) {
  if (!value) return "-";
  return SCHEDULED_DISPATCH_DATE_TIME_FORMATTER.format(new Date(value));
}

export function pruneScheduledDispatchSelectedGroupJids(groups: ScheduledDispatchGroup[], groupJids: string[]) {
  if (groupJids.length === 0) return groupJids;
  const known = new Set(groups.map((group) => group.jid));
  return groupJids.filter((jid) => known.has(jid));
}
