import type { Dispatch, SetStateAction } from "react";
import { Button } from "../../components/ui/Button";
import type {
  ScheduledDispatchDeliveryMode,
  ScheduledDispatchDraft,
  ScheduledDispatchDraftValidation,
} from "./state";

type Props = {
  draft: ScheduledDispatchDraft;
  setDraft: Dispatch<SetStateAction<ScheduledDispatchDraft>>;
  validation: ScheduledDispatchDraftValidation;
  deliveryModeLabels: Record<ScheduledDispatchDeliveryMode, string>;
  selectClassName: string;
};

export function ScheduledDispatchSchedule({
  draft,
  setDraft,
  validation,
  deliveryModeLabels,
  selectClassName,
}: Props) {
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {(["immediate", "scheduled"] as ScheduledDispatchDeliveryMode[]).map(
          (deliveryMode) => (
            <Button
              key={deliveryMode}
              size="sm"
              variant={draft.deliveryMode === deliveryMode ? "primary" : "secondary"}
              onClick={() => setDraft((current) => ({ ...current, deliveryMode }))}
            >
              {deliveryModeLabels[deliveryMode]}
            </Button>
          ),
        )}
      </div>
      {draft.deliveryMode === "immediate" ? (
        <p className="text-xs leading-snug text-slate-500 dark:text-slate-400">
          O job sera criado com timestamp atual para processamento imediato pelo worker.
        </p>
      ) : (
        <div>
          <label
            className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            htmlFor="scheduled-dispatch-date"
          >
            Agendar para
          </label>
          <input
            id="scheduled-dispatch-date"
            type="datetime-local"
            className={selectClassName}
            value={draft.scheduledAt}
            onChange={(event) =>
              setDraft((current) => ({ ...current, scheduledAt: event.target.value }))
            }
          />
          {validation.scheduledAt ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {validation.scheduledAt}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
