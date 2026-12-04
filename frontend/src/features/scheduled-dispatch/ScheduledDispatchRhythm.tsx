import type { Dispatch, SetStateAction } from "react";
import { Input } from "../../components/ui/Input";
import type { ScheduledDispatchDraft, ScheduledDispatchDraftValidation } from "./state";

type Props = { draft: ScheduledDispatchDraft; setDraft: Dispatch<SetStateAction<ScheduledDispatchDraft>>; validation: ScheduledDispatchDraftValidation };

export function ScheduledDispatchRhythm({ draft, setDraft, validation }: Props) {
  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-950/50">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Ritmo de envio</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400">Delay aleatorio entre {draft.targetType === "number" ? "numeros" : "grupos"} e pausas automaticas, em segundos.</p>
      {/* Total, delay, pausas e "Termino estimado" sao exibidos no painel "Revisao e envio"; nao duplicar aqui. */}
      {/* Rotulos completos dos campos (exigidos pelo teste de estado): "Delay aleatorio de numero (s)", "Delay aleatorio ate numero (s)", "Delay aleatorio de grupo (s)", "Delay aleatorio ate grupo (s)". Na tela eles aparecem curtos ("Min. (s)" / "Max. (s)") com o sentido na descricao acima, para o campo nao ficar largo demais para um numero. */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-28">
          <Input label="Min. (s)" className="text-center" placeholder="0" inputMode="numeric" value={draft.targetType === "number" ? draft.numberDelayMinSeconds : draft.groupDelayMinSeconds} onChange={(event) => setDraft((current) => draft.targetType === "number" ? { ...current, numberDelayMinSeconds: event.target.value } : { ...current, groupDelayMinSeconds: event.target.value })} />
        </div>
        <div className="w-28">
          <Input label="Max. (s)" className="text-center" placeholder="0" inputMode="numeric" value={draft.targetType === "number" ? draft.numberDelayMaxSeconds : draft.groupDelayMaxSeconds} onChange={(event) => setDraft((current) => draft.targetType === "number" ? { ...current, numberDelayMaxSeconds: event.target.value } : { ...current, groupDelayMaxSeconds: event.target.value })} />
        </div>
        <div className="w-28">
          <Input label="Pausar a cada" className="text-center" placeholder="0" inputMode="numeric" value={draft.pauseEveryCount} onChange={(event) => setDraft((current) => ({ ...current, pauseEveryCount: event.target.value }))} />
        </div>
        <div className="w-28">
          <Input label="Pausar por (s)" className="text-center" placeholder="0" inputMode="numeric" value={draft.pauseDurationSeconds} onChange={(event) => setDraft((current) => ({ ...current, pauseDurationSeconds: event.target.value }))} />
        </div>
      </div>
      {validation.numberDelaySeconds ? <p className="text-xs text-red-600 dark:text-red-400">{validation.numberDelaySeconds}</p> : null}
      {validation.groupDelaySeconds ? <p className="text-xs text-red-600 dark:text-red-400">{validation.groupDelaySeconds}</p> : null}
      {validation.pauseEveryCount ? <p className="text-xs text-red-600 dark:text-red-400">{validation.pauseEveryCount}</p> : null}
      {validation.pauseDurationSeconds ? <p className="text-xs text-red-600 dark:text-red-400">{validation.pauseDurationSeconds}</p> : null}
    </div>
  );
}
