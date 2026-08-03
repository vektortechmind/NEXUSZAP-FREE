import { Button } from "../../components/ui/Button";
import type { CampaignHistorySummary } from "./history";
import { formatScheduledDispatchDateTime } from "./presentation";

type ScheduledDispatchCampaignSummariesProps = {
  summaries: CampaignHistorySummary[];
  cancellingCampaignId: string | null;
  onCancelCampaign: (summary: CampaignHistorySummary) => void;
};

export function ScheduledDispatchCampaignSummaries({ summaries, cancellingCampaignId, onCancelCampaign }: ScheduledDispatchCampaignSummariesProps) {
  if (summaries.length === 0) return null;

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {summaries.slice(0, 6).map((summary) => (
        <div key={summary.campaignId} className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/35">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Campanha {summary.campaignId.slice(0, 8)}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{summary.campaign.targetType === "NUMBER" ? "Numeros" : "Grupos"} · delay {summary.campaign.delaySeconds}s · pausa a cada {summary.campaign.pauseEveryCount || "-"}</p>
            </div>
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-200">{summary.total}/{summary.campaign.totalDestinations}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400 sm:grid-cols-5">
            <span>Enviados <strong className="block text-slate-900 dark:text-slate-100">{summary.sent}</strong></span><span>Pendentes <strong className="block text-slate-900 dark:text-slate-100">{summary.scheduled}</strong></span><span>Falhos <strong className="block text-slate-900 dark:text-slate-100">{summary.failed}</strong></span><span>Cancelados <strong className="block text-slate-900 dark:text-slate-100">{summary.cancelled}</strong></span><span>Processando <strong className="block text-slate-900 dark:text-slate-100">{summary.processing}</strong></span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Janela: {formatScheduledDispatchDateTime(summary.firstScheduledAt)} ate {formatScheduledDispatchDateTime(summary.lastScheduledAt)}</p>
          {summary.scheduled > 0 ? <div className="mt-3 flex justify-end"><Button size="sm" variant="secondary" onClick={() => onCancelCampaign(summary)} loading={cancellingCampaignId === summary.campaignId} disabled={cancellingCampaignId !== null && cancellingCampaignId !== summary.campaignId}>Cancelar campanha</Button></div> : null}
        </div>
      ))}
    </div>
  );
}
