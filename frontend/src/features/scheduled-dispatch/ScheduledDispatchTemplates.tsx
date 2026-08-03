import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import type { ScheduledDispatchTemplate } from "./state";

type ScheduledDispatchTemplatesProps = {
  templates: ScheduledDispatchTemplate[];
  selectedTemplateId: string;
  templateName: string;
  loading: boolean;
  saving: boolean;
  deleting: boolean;
  selectClassName: string;
  onSelect: (templateId: string) => void;
  onTemplateNameChange: (name: string) => void;
  onRefresh: () => void;
  onApply: () => void;
  onSave: (mode: "create" | "update") => void;
  onDelete: () => void;
};

export function ScheduledDispatchTemplates({ templates, selectedTemplateId, templateName, loading, saving, deleting, selectClassName, onSelect, onTemplateNameChange, onRefresh, onApply, onSave, onDelete }: ScheduledDispatchTemplatesProps) {
  return <div className="space-y-3 rounded-xl border border-slate-200 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-950/50">
    <div><h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Templates globais</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Reutilize conteudo em qualquer instancia sem alterar destinos ou agenda.</p></div>
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Template
        <select className={`${selectClassName} mt-2`} value={selectedTemplateId} onChange={(event) => onSelect(event.target.value)} disabled={loading || templates.length === 0}>
          <option value="">{templates.length === 0 ? "Nenhum template salvo" : "Selecione um template"}</option>
          {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
      </label>
      <Input label="Nome do template" placeholder="Ex.: Oferta principal" value={templateName} onChange={(event) => onTemplateNameChange(event.target.value)} />
    </div>
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" onClick={onRefresh} loading={loading}>Atualizar templates</Button>
      <Button size="sm" variant="secondary" onClick={onApply} disabled={!selectedTemplateId}>Aplicar template</Button>
      <Button size="sm" variant="secondary" onClick={() => onSave("create")} loading={saving}>Salvar como template</Button>
      <Button size="sm" variant="secondary" onClick={() => onSave("update")} disabled={!selectedTemplateId} loading={saving}>Atualizar template</Button>
      <Button size="sm" variant="secondary" onClick={onDelete} disabled={!selectedTemplateId} loading={deleting}>Excluir template</Button>
    </div>
    <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">Salvar como template guarda o conteudo atual do disparo, incluindo mensagem, midia e botoes.</p>
  </div>;
}
