import type { Dispatch, RefObject, SetStateAction } from "react";
import { Button } from "../../components/ui/Button";
import type { ScheduledDispatchDraft, ScheduledDispatchDraftValidation } from "./state";

type ScheduledDispatchMediaProps = {
  draft: ScheduledDispatchDraft;
  setDraft: Dispatch<SetStateAction<ScheduledDispatchDraft>>;
  validation: ScheduledDispatchDraftValidation;
  mediaInputRef: RefObject<HTMLInputElement | null>;
  uploading: boolean;
  hasUploadedMedia: boolean;
  mediaPreviewEnabled: boolean;
  textareaClassName: string;
  onUpload: (file: File) => void;
  onClear: () => void;
};

export function ScheduledDispatchMedia({ draft, setDraft, validation, mediaInputRef, uploading, hasUploadedMedia, mediaPreviewEnabled, textareaClassName, onUpload, onClear }: ScheduledDispatchMediaProps) {
  return <>
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/30">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0"><p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Midia da mensagem</p><p className="text-xs text-slate-500 dark:text-slate-400">Imagem ou video opcional. Ao salvar como template, esta midia vai junto.</p></div>
        <div className="flex flex-wrap gap-2">
          <input ref={mediaInputRef} type="file" className="hidden" accept="image/*,video/*" disabled={!draft.instanceId || uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) { onUpload(file); event.target.value = ""; } }} />
          <Button size="sm" variant="secondary" onClick={() => mediaInputRef.current?.click()} disabled={!draft.instanceId || uploading} loading={uploading}>Adicionar midia</Button>
          {hasUploadedMedia ? <Button size="sm" variant="secondary" onClick={onClear} disabled={uploading}>Remover midia</Button> : null}
        </div>
      </div>
      {draft.mediaFileName ? <p className="text-xs text-slate-500 dark:text-slate-400">Arquivo atual: <span className="font-medium text-slate-700 dark:text-slate-200">{draft.mediaFileName}</span></p> : null}
      {validation.mediaUrl ? <p className="text-sm text-red-600 dark:text-red-400">{validation.mediaUrl}</p> : null}
    </div>
    {mediaPreviewEnabled && draft.contentType === "image" ? <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40"><img src={draft.mediaUrl} alt="Preview da imagem do disparo" className="max-h-56 w-full object-contain" /></div> : null}
    {mediaPreviewEnabled && draft.contentType === "video" ? <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950/40"><video src={draft.mediaUrl} className="max-h-56 w-full rounded-lg" controls /></div> : null}
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300" htmlFor="scheduled-dispatch-body">{hasUploadedMedia ? "Legenda (opcional)" : "Mensagem"}</label>
      <textarea id="scheduled-dispatch-body" className={textareaClassName} value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} placeholder={hasUploadedMedia ? "Adicione uma legenda opcional para a midia" : "Escreva a mensagem do disparo"} />
      {validation.body ? <p className="mt-1.5 text-sm text-red-600 dark:text-red-400">{validation.body}</p> : null}
    </div>
  </>;
}
