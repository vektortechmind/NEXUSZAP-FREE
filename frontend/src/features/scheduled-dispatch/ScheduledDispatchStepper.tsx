import { Check } from "lucide-react";

export type ScheduledDispatchStepId = 1 | 2 | 3 | 4;

export type ScheduledDispatchStep = {
  id: ScheduledDispatchStepId;
  title: string;
  description: string;
  complete: boolean;
};

type Props = {
  steps: ScheduledDispatchStep[];
  activeStep: ScheduledDispatchStepId;
  onStepChange: (step: ScheduledDispatchStepId) => void;
};

export function ScheduledDispatchStepper({ steps, activeStep, onStepChange }: Props) {
  return (
    <ol
      aria-label="Etapas do disparo"
      className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4"
    >
      {steps.map((step, index) => {
        const isActive = step.id === activeStep;
        const isComplete = step.complete;
        return (
          <li key={step.id} className="relative">
            <button
              type="button"
              onClick={() => onStepChange(step.id)}
              aria-current={isActive ? "step" : undefined}
              className={`flex min-h-10 w-full cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isActive
                  ? "border-emerald-500 bg-emerald-50 shadow-sm dark:border-emerald-500 dark:bg-emerald-950/30"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800"
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isComplete
                    ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950"
                    : isActive
                      ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {isComplete ? <Check size={12} strokeWidth={3} /> : step.id}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold leading-snug text-slate-950 dark:text-slate-50">
                  {index + 1}. {step.title}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                  {step.description}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
