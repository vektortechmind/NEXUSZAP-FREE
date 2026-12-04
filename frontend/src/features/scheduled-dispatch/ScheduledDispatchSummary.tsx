import { Button } from "../../components/ui/Button";
import { InlineAlert } from "../../components/ui/InlineAlert";
import type {
  ScheduledDispatchDeliveryMode,
  ScheduledDispatchDraft,
  ScheduledDispatchDraftValidation,
} from "./state";

type Props = {
  draft: ScheduledDispatchDraft;
  validation: ScheduledDispatchDraftValidation;
  instanceName: string;
  selectedGroupCount: number;
  lastCreatedIds: string[];
  destinationCount: number;
  delayLabel: string;
  pauseCount: number;
  contentTypeLabel: string;
  deliveryModeLabels: Record<ScheduledDispatchDeliveryMode, string>;
  scheduledAtLabel: string;
  finishLabel: string;
  saving: boolean;
  uploading: boolean;
  onSubmit: () => void;
};

export function ScheduledDispatchSummary({
  draft,
  validation,
  instanceName,
  selectedGroupCount,
  lastCreatedIds,
  destinationCount,
  delayLabel,
  pauseCount,
  contentTypeLabel,
  deliveryModeLabels,
  scheduledAtLabel,
  finishLabel,
  saving,
  uploading,
  onSubmit,
}: Props) {
  const destinationLabel =
    draft.targetType === "number" ? "Numeros" : "Grupos";
  return (
    <div className="space-y-4">
      {selectedGroupCount > 0 ? (
        <InlineAlert tone="success" title="Grupos selecionados">
          {selectedGroupCount} grupo(s) vinculado(s) ao disparo atual.
        </InlineAlert>
      ) : null}
      {lastCreatedIds.length > 0 ? (
        <InlineAlert tone="info" title="Ultimos jobs criados">
          <span className="font-mono text-xs">{lastCreatedIds.join(", ")}</span>
        </InlineAlert>
      ) : null}

      <dl className="space-y-2.5 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-500 dark:text-slate-400">Instancia</dt>
          <dd className="min-w-0 text-right font-semibold text-slate-900 dark:text-slate-100">
            {instanceName || "Nao selecionada"}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-500 dark:text-slate-400">Destino</dt>
          <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
            {destinationLabel} · {destinationCount}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-500 dark:text-slate-400">Conteudo</dt>
          <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
            {contentTypeLabel}
            {draft.buttons.length > 0
              ? ` · ${draft.buttons.length} botao(oes)`
              : ""}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-500 dark:text-slate-400">Atraso entre envios</dt>
          <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
            {delayLabel}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-500 dark:text-slate-400">Pausas</dt>
          <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
            {pauseCount}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-500 dark:text-slate-400">Envio</dt>
          <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
            {deliveryModeLabels[draft.deliveryMode]}
          </dd>
        </div>
        {draft.deliveryMode === "scheduled" ? (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-slate-500 dark:text-slate-400">Agendado para</dt>
            <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
              {scheduledAtLabel}
            </dd>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-500 dark:text-slate-400">Termino estimado</dt>
          <dd className="text-right font-semibold text-slate-900 dark:text-slate-100">
            {finishLabel}
          </dd>
        </div>
      </dl>

      {!validation.canSubmit ? (
        <InlineAlert tone="warning">
          Revise os campos obrigatorios antes de salvar.
        </InlineAlert>
      ) : null}

      <Button
        size="lg"
        onClick={onSubmit}
        loading={saving}
        disabled={!validation.canSubmit || uploading}
        className="w-full"
      >
        {draft.deliveryMode === "immediate"
          ? "Criar envio imediato"
          : "Salvar disparo agendado"}
      </Button>
    </div>
  );
}
