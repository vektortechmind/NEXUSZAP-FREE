import type { Dispatch, SetStateAction } from "react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { MAX_SCHEDULED_DISPATCH_BUTTONS, createEmptyScheduledDispatchButton, type ScheduledDispatchDraft, type ScheduledDispatchDraftValidation } from "./state";

type ScheduledDispatchButtonsProps = {
  draft: ScheduledDispatchDraft;
  setDraft: Dispatch<SetStateAction<ScheduledDispatchDraft>>;
  validation: ScheduledDispatchDraftValidation;
};

export function ScheduledDispatchButtons({ draft, setDraft, validation }: ScheduledDispatchButtonsProps) {
  return <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/30">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Botoes URL</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Ate {MAX_SCHEDULED_DISPATCH_BUTTONS} links por envio.</p></div><Button size="sm" variant="secondary" onClick={() => setDraft((current) => current.buttons.length >= MAX_SCHEDULED_DISPATCH_BUTTONS ? current : ({ ...current, buttons: [...current.buttons, createEmptyScheduledDispatchButton()] }))} disabled={draft.buttons.length >= MAX_SCHEDULED_DISPATCH_BUTTONS}>Adicionar botao</Button></div>
    {draft.buttons.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">Sem botoes.</p> : null}
    {draft.buttons.map((button, index) => <div key={button.clientId} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950/60"><div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Botao {index + 1}</span><Button variant="ghost" onClick={() => setDraft((current) => ({ ...current, buttons: current.buttons.filter((_, currentIndex) => currentIndex !== index) }))}>Remover</Button></div><Input label="Texto do botao" placeholder="Ex.: Abrir oferta" value={button.text} onChange={(event) => setDraft((current) => ({ ...current, buttons: current.buttons.map((entry, currentIndex) => currentIndex === index ? { ...entry, text: event.target.value } : entry) }))} /><Input label="URL do botao" placeholder="https://example.com/oferta" value={button.url} onChange={(event) => setDraft((current) => ({ ...current, buttons: current.buttons.map((entry, currentIndex) => currentIndex === index ? { ...entry, url: event.target.value } : entry) }))} /></div>)}
    {validation.buttons ? <p className="text-xs text-red-600 dark:text-red-400">{validation.buttons}</p> : null}
  </div>;
}
