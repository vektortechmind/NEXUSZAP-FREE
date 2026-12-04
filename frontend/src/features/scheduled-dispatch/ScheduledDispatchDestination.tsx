import type { Dispatch, SetStateAction } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { InlineAlert } from "../../components/ui/InlineAlert";
import { Input } from "../../components/ui/Input";
import type { ScheduledDispatchDraft, ScheduledDispatchDraftValidation, ScheduledDispatchGroup } from "./state";

type InstanceOption = { id: string; name: string };

type ScheduledDispatchDestinationProps = {
  draft: ScheduledDispatchDraft;
  setDraft: Dispatch<SetStateAction<ScheduledDispatchDraft>>;
  validation: ScheduledDispatchDraftValidation;
  instances: InstanceOption[];
  loadingInstances: boolean;
  instancesError: string | null;
  groups: ScheduledDispatchGroup[];
  visibleGroups: ScheduledDispatchGroup[];
  selectedGroupJidSet: Set<string>;
  loadingGroups: boolean;
  groupsError: string | null;
  groupSearch: string;
  parsedPhoneCount: number;
  selectClassName: string;
  textareaClassName: string;
  onInstanceChange: (instanceId: string) => void;
  onGroupSearchChange: (value: string) => void;
  onSyncGroups: () => void;
  syncingGroups: boolean;
};

export function ScheduledDispatchDestination({
  draft,
  setDraft,
  validation,
  instances,
  loadingInstances,
  instancesError,
  groups,
  visibleGroups,
  selectedGroupJidSet,
  loadingGroups,
  groupsError,
  groupSearch,
  parsedPhoneCount,
  selectClassName,
  textareaClassName,
  onInstanceChange,
  onGroupSearchChange,
  onSyncGroups,
  syncingGroups,
}: ScheduledDispatchDestinationProps) {
  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Destino</h2>
        <p className="mt-0.5 text-[13px] leading-snug text-slate-600 dark:text-slate-400">Escolha a instancia e os destinos do disparo.</p>
      </div>

      {instancesError ? <InlineAlert tone="danger">{instancesError}</InlineAlert> : null}
      {!loadingInstances && !instancesError && instances.length === 0 ? <InlineAlert tone="warning">Conecte uma instancia WhatsApp antes de criar disparos.</InlineAlert> : null}

      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
        Instancia
        <select className={`${selectClassName} mt-1.5`} value={draft.instanceId} onChange={(event) => onInstanceChange(event.target.value)} disabled={loadingInstances || instances.length === 0}>
          <option value="">Selecione uma instancia</option>
          {instances.map((instance) => <option key={instance.id} value={instance.id}>{instance.name}</option>)}
        </select>
        {validation.instanceId ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{validation.instanceId}</p> : null}
      </label>

      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant={draft.targetType === "group" ? "primary" : "secondary"} onClick={() => setDraft((current) => ({ ...current, targetType: "group", phonesText: "" }))}>Grupos</Button>
        <Button variant={draft.targetType === "number" ? "primary" : "secondary"} onClick={() => setDraft((current) => ({ ...current, targetType: "number", groupJids: [] }))}>Numeros</Button>
      </div>

      {draft.targetType === "number" ? (
        <div className="space-y-2.5">
          <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300" htmlFor="scheduled-dispatch-phones">Numeros</label>
          <textarea id="scheduled-dispatch-phones" className={textareaClassName} placeholder="5511999991234&#10;5511988887777" value={draft.phonesText} onChange={(event) => setDraft((current) => ({ ...current, phonesText: event.target.value }))} />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Use uma linha por numero ou separe por virgula. Repetidos sao removidos automaticamente.</p>
          {validation.phonesText ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{validation.phonesText}</p> : null}
          {parsedPhoneCount > 0 ? <InlineAlert tone="info" className="mt-2">{parsedPhoneCount} numero(s) pronto(s) para o disparo.</InlineAlert> : null}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Input label="Buscar grupo" placeholder="Nome do grupo ou JID" value={groupSearch} onChange={(event) => onGroupSearchChange(event.target.value)} />
            </div>
            <Button variant="secondary" onClick={onSyncGroups} disabled={!draft.instanceId} loading={syncingGroups} className="shrink-0">
              <RefreshCw size={16} aria-hidden="true" />
              Sincronizar grupos
            </Button>
          </div>
          {validation.groupJids ? <InlineAlert tone="warning">{validation.groupJids}</InlineAlert> : null}
          {groupsError ? <InlineAlert tone="danger">{groupsError}</InlineAlert> : null}
          {loadingGroups ? <InlineAlert tone="info">Carregando grupos da instancia selecionada...</InlineAlert> : null}
          {!loadingGroups && draft.instanceId && groups.length === 0 && !groupsError ? <InlineAlert tone="warning">Nenhum grupo sincronizado para esta instancia. Use o botao de sincronizacao antes de salvar.</InlineAlert> : null}
          <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
            {visibleGroups.length > 0 ? <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleGroups.map((group) => {
                const checked = selectedGroupJidSet.has(group.jid);
                return <li key={`${group.instanceId}:${group.jid}`}><label className={`flex cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors ${checked ? "bg-emerald-50 dark:bg-emerald-950/30" : "hover:bg-slate-50 dark:hover:bg-slate-900"}`}><input type="checkbox" className="mt-1" checked={checked} onChange={() => setDraft((current) => ({ ...current, groupJids: checked ? current.groupJids.filter((jid) => jid !== group.jid) : [...current.groupJids, group.jid] }))} /><span className="min-w-0"><span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{group.name?.trim() || group.jid.split("@")[0] || "Grupo sem nome"}</span><span className="mt-1 block break-all font-mono text-xs text-slate-500 dark:text-slate-400">{group.jid}</span></span></label></li>;
              })}
            </ul> : <div className="px-3 py-4 text-sm text-slate-600 dark:text-slate-400">{groupSearch.trim() ? "Nenhum grupo encontrado para a busca informada." : "Nenhum grupo disponivel para selecao."}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
