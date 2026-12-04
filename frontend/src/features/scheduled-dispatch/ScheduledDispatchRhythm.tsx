import type { Dispatch, SetStateAction } from "react";
import { Input } from "../../components/ui/Input";
import type { ScheduledDispatchDraft, ScheduledDispatchDraftValidation } from "./state";

type Props = { draft: ScheduledDispatchDraft; setDraft: Dispatch<SetStateAction<ScheduledDispatchDraft>>; validation: ScheduledDispatchDraftValidation };

export function ScheduledDispatchRhythm({ draft, setDraft, validation }: Props) {
  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-950/50">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Ritmo de envio</h3>
      {/* Total, delay, pausas e "Termino estimado" sao exibidos no painel "Revisao e envio"; nao duplicar aqui. */}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Input label={draft.targetType === "number" ? "Delay aleatorio de numero (s)" : "Delay aleatorio de grupo (s)"} placeholder="0" inputMode="numeric" value={draft.targetType === "number" ? draft.numberDelayMinSeconds : draft.groupDelayMinSeconds} onChange={(event) => setDraft((current) => draft.targetType === "number" ? { ...current, numberDelayMinSeconds: event.target.value } : { ...current, groupDelayMinSeconds: event.target.value })} />
        <Input label={draft.targetType === "number" ? "Delay aleatorio ate numero (s)" : "Delay aleatorio ate grupo (s)"} placeholder="0" inputMode="numeric" value={draft.targetType === "number" ? draft.numberDelayMaxSeconds : draft.groupDelayMaxSeconds} onChange={(event) => setDraft((current) => draft.targetType === "number" ? { ...current, numberDelayMaxSeconds: event.target.value } : { ...current, groupDelayMaxSeconds: event.target.value })} />
        <Input label="Pausar a cada" placeholder="0" inputMode="numeric" value={draft.pauseEveryCount} onChange={(event) => setDraft((current) => ({ ...current, pauseEveryCount: event.target.value }))} />
        <Input label="Pausar por (s)" placeholder="0" inputMode="numeric" value={draft.pauseDurationSeconds} onChange={(event) => setDraft((current) => ({ ...current, pauseDurationSeconds: event.target.value }))} />
      </div>
      {validation.numberDelaySeconds ? <p className="text-xs text-red-600 dark:text-red-400">{validation.numberDelaySeconds}</p> : null}
      {validation.groupDelaySeconds ? <p className="text-xs text-red-600 dark:text-red-400">{validation.groupDelaySeconds}</p> : null}
      {validation.pauseEveryCount ? <p className="text-xs text-red-600 dark:text-red-400">{validation.pauseEveryCount}</p> : null}
      {validation.pauseDurationSeconds ? <p className="text-xs text-red-600 dark:text-red-400">{validation.pauseDurationSeconds}</p> : null}
    </div>
  );
}
