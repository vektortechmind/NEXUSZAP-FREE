import { Button } from "../../components/ui/Button";

type Props = { hasInstance: boolean; loading: boolean; clearing: boolean; onRefresh: () => void; onClear: () => void };

export function ScheduledDispatchHistoryHeader({ hasInstance, loading, clearing, onRefresh, onClear }: Props) {
  return <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Historico operacional</h2><p className="mt-0.5 text-[13px] text-slate-600 dark:text-slate-400">Consulte status e cancele jobs pendentes.</p></div><div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={onRefresh} disabled={!hasInstance} loading={loading}>Atualizar historico</Button><Button variant="danger" onClick={onClear} disabled={!hasInstance} loading={clearing}>Limpar historico</Button></div></div>;
}
