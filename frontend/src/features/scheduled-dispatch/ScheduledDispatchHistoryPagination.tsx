import { Button } from "../../components/ui/Button";

type ScheduledDispatchHistoryPaginationProps = {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  onPreviousPage: () => void;
  onNextPage: () => void;
};

export function ScheduledDispatchHistoryPagination({ currentPage, totalPages, totalItems, onPreviousPage, onNextPage }: ScheduledDispatchHistoryPaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col gap-2 border-t border-slate-200 pt-2.5 text-[13px] text-slate-600 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
      <span>Pagina {currentPage} de {totalPages} · {totalItems} itens</span>
      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={onPreviousPage} disabled={currentPage === 1}>Anterior</Button>
        <Button variant="secondary" onClick={onNextPage} disabled={currentPage === totalPages}>Proxima</Button>
      </div>
    </div>
  );
}
