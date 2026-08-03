import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { Check, ExternalLink, RefreshCw, TerminalSquare } from "lucide-react";
import { api } from "../lib/axios";
import { Button } from "./ui/Button";
import { InlineAlert } from "./ui/InlineAlert";
import { Panel } from "./ui/Panel";
import { Section } from "./ui/Section";
import { StatusDot } from "./ui/StatusDot";

type UpdateStatus = { currentVersion: string; latestVersion: string; hasUpdate: boolean; releaseUrl: string; changelog: string; githubRepo: string };

export function UpdateSection() {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const checkUpdate = useCallback(async () => {
    setLoading(true); setError(null);
    try { setStatus((await api.get<UpdateStatus>("/update/status")).data); }
    catch (err) { setError(isAxiosError(err) ? (err.response?.data as { error?: string } | undefined)?.error ?? "Nao foi possivel verificar atualizacoes" : "Nao foi possivel verificar atualizacoes"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void checkUpdate(); }, 0);
    return () => window.clearTimeout(timer);
  }, [checkUpdate]);
  return <Section title="Atualizacoes" description="Consulte a versao e atualize sua VPS manualmente; o painel nunca executa Git ou Docker.">
    <Panel className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-slate-950 dark:text-slate-50">Versao instalada {status?.currentVersion ?? "--"}</p><p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{status?.githubRepo || "Verifique o repositorio configurado."}</p></div><Button variant="secondary" size="sm" onClick={() => void checkUpdate()} loading={loading}><RefreshCw className="mr-2 h-4 w-4" />Verificar</Button></div>
      {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
      {status ? <><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-lg border p-3"><p className="text-xs">Versao publicada</p><p className="mt-1 font-semibold">{status.latestVersion}</p></div><div className="rounded-lg border p-3"><p className="text-xs">Estado</p><p className="mt-1 inline-flex items-center gap-2 font-semibold"><StatusDot tone={status.hasUpdate ? "warning" : "success"} />{status.hasUpdate ? "Atualizacao disponivel" : "Atualizado"}</p></div></div>{status.hasUpdate ? <InlineAlert tone="warning" title="Atualize pela VPS">Conecte na VPS e execute os comandos abaixo. O painel apenas informa a versao para evitar atualizacoes remotas acidentais.</InlineAlert> : <InlineAlert tone="success" icon={<Check size={16} />}>A VPS esta na versao mais recente consultada.</InlineAlert>}<pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-100">cd /caminho/do/NEXUSZAP-FREE{`\n`}git pull --ff-only{`\n`}docker compose up -d --build{`\n`}docker compose ps</pre><div className="flex flex-wrap gap-2"><Button variant="ghost" size="sm" onClick={() => window.open(status.releaseUrl, "_blank", "noopener,noreferrer")}><ExternalLink className="mr-2 h-4 w-4" />Ver release</Button><span className="inline-flex items-center text-xs text-slate-500"><TerminalSquare className="mr-1 h-4 w-4" />Faca backup antes do update.</span></div></> : null}
    </Panel>
  </Section>;
}
