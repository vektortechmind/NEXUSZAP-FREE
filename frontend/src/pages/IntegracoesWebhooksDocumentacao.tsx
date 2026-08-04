import { ArrowLeft, BookOpenText, Cable, Check, Copy, KeyRound, Timer, Webhook } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Panel } from "../components/ui/Panel";
import { Section } from "../components/ui/Section";
import {
  WEBHOOK_AUTH_FIELDS,
  WEBHOOK_BODY_FIELDS,
  WEBHOOK_CAKTO_REQUEST_EXAMPLE,
  WEBHOOK_CONFIGURATION_FIELDS,
  WEBHOOK_CONTEXT_FIELDS,
  WEBHOOK_DOCUMENTATION_TOPICS,
  WEBHOOK_ENDPOINT_PATH_EXAMPLE,
  WEBHOOK_ENDPOINT_URL_EXAMPLE,
  WEBHOOK_EVENT_PAYLOAD_EXAMPLES,
  WEBHOOK_ERROR_RESPONSE_EXAMPLE,
  WEBHOOK_GENERIC_CURL_EXAMPLE,
  WEBHOOK_GENERIC_REQUEST_EXAMPLE,
  WEBHOOK_PROVIDER_EVENT_ALIASES,
  WEBHOOK_PROVIDER_PRESETS,
  WEBHOOK_RESPONSE_CODES,
  WEBHOOK_RUNTIME_RULES,
  WEBHOOK_SCHEDULED_RESPONSE_EXAMPLE,
  WEBHOOK_SUCCESS_RESPONSE_EXAMPLE,
  WEBHOOK_SUPPORTED_EVENTS,
  WEBHOOK_TEMPLATE_MATRIX,
  WEBHOOK_TROUBLESHOOTING,
} from "../features/integrations/webhookDocumentationContent";

const docsButtonClassName = "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800";

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      console.error("Falha ao copiar codigo", error);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm dark:border-slate-800">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
        <span>{language}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          aria-label={copied ? "Codigo copiado" : "Copiar codigo"}
          title={copied ? "Copiado" : "Copiar codigo"}
        >
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      <pre className={`overflow-x-auto p-4 text-sm leading-6 text-slate-100 ${language === "json" ? "whitespace-pre-wrap break-words" : ""}`}><code>{code}</code></pre>
    </div>
  );
}

export function IntegracoesWebhooksDocumentacao() {
  const [activeTopic, setActiveTopic] = useState<(typeof WEBHOOK_DOCUMENTATION_TOPICS)[number]["id"]>(WEBHOOK_DOCUMENTATION_TOPICS[0].id);

  return (
    <div className="space-y-8">
      <Panel className="overflow-hidden rounded-3xl border-emerald-200 bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.18),_transparent_45%),linear-gradient(135deg,_rgba(255,255,255,0.98),_rgba(240,253,244,0.92))] p-6 shadow-[0_30px_80px_-45px_rgba(16,185,129,0.55)] dark:border-emerald-900/70 dark:bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.18),_transparent_35%),linear-gradient(135deg,_rgba(2,6,23,0.98),_rgba(3,15,10,0.96))] sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-4xl">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">Documentacao tecnica de webhooks</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-50 sm:text-4xl">Contrato publico dos Webhooks NexusZAP</h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-700 dark:text-slate-300">Use esta pagina para configurar sistemas externos que enviam eventos para webhooks criados no painel. Eventos como pedido pendente, Pix ou boleto gerado, pagamento aprovado, envio de acesso, carrinho abandonado e atualizacoes de assinatura disparam as mensagens definidas para cada etapa. O webhook tem URL propria, Bearer token separado, instancia padrao, override opcional por evento, delay por evento, templates editaveis e historico operacional.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-stretch">
            <Link to="/integracoes" className={docsButtonClassName}>
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
              Voltar para integrações
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <Panel tone="accent" className="p-5">
            <div className="flex items-center gap-3 text-emerald-800 dark:text-emerald-300">
              <Cable className="h-5 w-5" aria-hidden="true" />
              <p className="text-sm font-semibold uppercase tracking-wide">Endpoint</p>
            </div>
            <p className="mt-3 break-all font-mono text-sm text-slate-900 dark:text-slate-50">{WEBHOOK_ENDPOINT_URL_EXAMPLE}</p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">O caminho publico segue <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs dark:bg-slate-900">{WEBHOOK_ENDPOINT_PATH_EXAMPLE}</code>.</p>
          </Panel>
          <Panel className="p-5">
            <div className="flex items-center gap-3 text-slate-900 dark:text-slate-50">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
              <p className="text-sm font-semibold uppercase tracking-wide">Token separado</p>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">A URL nao carrega segredo. O Bearer token pode ser rotacionado sem mudar o link publico do webhook.</p>
          </Panel>
          <Panel className="p-5">
            <div className="flex items-center gap-3 text-slate-900 dark:text-slate-50">
              <Timer className="h-5 w-5" aria-hidden="true" />
              <p className="text-sm font-semibold uppercase tracking-wide">Delay e instancia</p>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">Cada evento pode herdar a instancia padrao, usar override proprio e aplicar atraso antes do envio.</p>
          </Panel>
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[15rem_minmax(0,1fr)]">
        <aside aria-label="Topicos da documentacao de webhooks" className="sticky top-4 z-20 self-start xl:top-8">
          <Panel className="max-h-[calc(100vh-2rem)] overflow-y-auto p-4 xl:max-h-[calc(100vh-4rem)]">
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
              <BookOpenText className="h-4 w-4" aria-hidden="true" />
              Topicos
            </div>
            <nav className="mt-4 flex gap-2 overflow-x-auto pb-1 xl:flex-col xl:overflow-visible xl:pb-0">
              {WEBHOOK_DOCUMENTATION_TOPICS.map((topic) => {
                const isActive = activeTopic === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setActiveTopic(topic.id)}
                    className={`inline-flex shrink-0 items-center rounded-xl border px-3 py-2 text-sm font-medium transition-colors xl:w-full ${isActive
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-300"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 dark:border-slate-800 dark:bg-slate-950/45 dark:text-slate-200 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/35 dark:hover:text-emerald-300"}`}
                    aria-pressed={isActive}
                  >
                    {topic.label}
                  </button>
                );
              })}
            </nav>
          </Panel>
        </aside>

        <div className="min-w-0">
          {activeTopic === "visao-geral" ? (
            <Section id="visao-geral" title="Visao geral" description="Webhooks sao endpoints publicos gerenciados pelo painel, com URL estavel, Bearer token separado e configuracao operacional por evento.">
              <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
                <Panel className="p-5">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Fluxo correto</h2>
                  <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    <li>Crie um webhook em Integrações &gt; Webhooks.</li>
                    <li>Escolha Generico, Getfy ou Cakto conforme o sistema externo.</li>
                    <li>Copie a URL e o Bearer token exibido na criacao.</li>
                    <li>Configure instancia padrao e, se necessario, instancia por evento.</li>
                    <li>Ative/desative eventos e ajuste delays sem alterar a URL publica.</li>
                  </ul>
                </Panel>
                <Panel className="p-5">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Regras do runtime</h2>
                  <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {WEBHOOK_RUNTIME_RULES.map((rule) => <li key={rule}>{rule}</li>)}
                  </ul>
                </Panel>
              </div>
            </Section>
          ) : null}

          {activeTopic === "configuracao" ? (
            <Section id="configuracao" title="Configuracao no painel" description="O webhook concentra URL, token, instancia padrao, eventos, delays e templates.">
              <Panel className="p-5">
                <div className="grid gap-3 xl:grid-cols-2">
                  {WEBHOOK_CONFIGURATION_FIELDS.map((field) => (
                    <div key={field.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/45">
                      <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">{field.name}</p>
                      <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">{field.description}</p>
                    </div>
                  ))}
                </div>
              </Panel>
            </Section>
          ) : null}

          {activeTopic === "autenticacao" ? (
            <Section id="autenticacao" title="Autenticacao e request" description="Cada chamada deve enviar Bearer token e JSON. O instanceId nao vai no body do webhook; ele e resolvido pela configuracao do painel.">
              <div className="grid items-start gap-4 xl:grid-cols-[0.9fr_1.1fr]">
                <Panel className="p-5">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Headers e campos especiais</h2>
                  <div className="mt-4 space-y-3">
                    {WEBHOOK_AUTH_FIELDS.map((field) => (
                      <div key={field.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/45">
                        <p className="font-mono text-sm font-semibold text-slate-950 dark:text-slate-50">{field.name}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">{field.description}</p>
                      </div>
                    ))}
                  </div>
                </Panel>
                <div className="space-y-4">
                  <CodeBlock language="json" code={WEBHOOK_GENERIC_REQUEST_EXAMPLE} />
                  <CodeBlock language="bash" code={WEBHOOK_GENERIC_CURL_EXAMPLE} />
                </div>
              </div>
              <Panel className="mt-4 p-5">
                <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Campos do body</h2>
                <div className="mt-4 grid gap-3 xl:grid-cols-2">
                  {WEBHOOK_BODY_FIELDS.map((field) => (
                    <div key={field.name} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/45">
                      <p className="font-mono text-sm font-semibold text-slate-950 dark:text-slate-50">{field.name}</p>
                      <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">{field.description}</p>
                    </div>
                  ))}
                </div>
              </Panel>
            </Section>
          ) : null}

          {activeTopic === "eventos" ? (
            <Section id="eventos" title="Eventos e campos normalizados" description="O webhook aceita eventos internos e, nos presets, aliases de provedores que sao convertidos para o catalogo NexusZAP.">
              <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                <Panel className="p-5">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Eventos suportados</h2>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {WEBHOOK_SUPPORTED_EVENTS.map((eventSlug) => (
                      <span key={eventSlug} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-mono text-xs font-semibold text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-300">{eventSlug}</span>
                    ))}
                  </div>
                </Panel>
                <Panel className="p-5">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Campos reconhecidos</h2>
                  <div className="mt-4 space-y-3">
                    {WEBHOOK_CONTEXT_FIELDS.map((field) => (
                      <div key={field.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/45">
                        <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">{field.label}</p>
                        <p className="mt-2 font-mono text-xs text-slate-700 dark:text-slate-300">{field.paths.join(" | ")}</p>
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>
            </Section>
          ) : null}

          {activeTopic === "payloads" ? (
            <Section id="payloads" title="Payloads completos" description="Exemplos reais para webhook generico, Cakto e envio de acesso.">
              <div className="space-y-4">
                {WEBHOOK_EVENT_PAYLOAD_EXAMPLES.map((example) => (
                  <Panel key={example.event} className="p-5">
                    <div className="mb-4">
                      <code className="rounded bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-900 dark:bg-slate-800 dark:text-slate-50">{example.event}</code>
                      <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">{example.description}</p>
                    </div>
                    <CodeBlock language="json" code={example.code} />
                  </Panel>
                ))}
                <Panel className="p-5">
                  <h2 className="mb-4 text-base font-semibold text-slate-950 dark:text-slate-50">Cakto: payload data/secret</h2>
                  <CodeBlock language="json" code={WEBHOOK_CAKTO_REQUEST_EXAMPLE} />
                </Panel>
              </div>
            </Section>
          ) : null}

          {activeTopic === "presets" ? (
            <Section id="presets" title="Presets Generic, Getfy e Cakto" description="Os cards mudam preset visual, templates iniciais e normalizacao, mas a URL publica continua generica.">
              <div className="grid gap-4 xl:grid-cols-3">
                {WEBHOOK_PROVIDER_PRESETS.map((preset) => (
                  <Panel key={preset.sourceType} className="p-5">
                    <div className="flex items-center gap-3 text-slate-950 dark:text-slate-50">
                      <Webhook className="h-5 w-5" aria-hidden="true" />
                      <h2 className="text-base font-semibold">{preset.name}</h2>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">{preset.description}</p>
                    <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">{preset.urlBehavior}</p>
                  </Panel>
                ))}
              </div>
              <Panel className="mt-4 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-slate-950/45">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-slate-900 dark:text-slate-50">Provider</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-900 dark:text-slate-50">Evento recebido</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-900 dark:text-slate-50">Evento NexusZAP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {WEBHOOK_PROVIDER_EVENT_ALIASES.map((item) => (
                        <tr key={`${item.provider}:${item.incoming}`}>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{item.provider}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">{item.incoming}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">{item.normalized}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </Section>
          ) : null}

          {activeTopic === "templates" ? (
            <Section id="templates" title="Templates, botoes e instancia efetiva" description="Os templates sao editaveis por evento, mas os botoes automaticos continuam montados pelo runtime a partir do payload.">
              <Panel className="p-5">
                <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">Matriz de eventos principais</h2>
                <div className="mt-4 space-y-4">
                  {WEBHOOK_TEMPLATE_MATRIX.map((item) => (
                    <div key={item.event} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/45">
                      <code className="rounded bg-white px-2 py-1 font-mono text-xs text-slate-900 dark:bg-slate-900 dark:text-slate-50">{item.event}</code>
                      <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">{item.behavior}</p>
                      <div className="mt-4 grid gap-3 xl:grid-cols-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Obrigatorio</p>
                          <p className="mt-2 font-mono text-xs text-slate-700 dark:text-slate-300">{item.requiredFields.join(" | ")}</p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Opcional</p>
                          <p className="mt-2 font-mono text-xs text-slate-700 dark:text-slate-300">{item.optionalFields.join(" | ")}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </Section>
          ) : null}

          {activeTopic === "respostas" ? (
            <Section id="respostas" title="Respostas HTTP e erros" description="202 significa aceito ou agendado. Falhas de contrato, autenticacao, evento e dispatch retornam codigos estaveis.">
              <div className="grid gap-4 xl:grid-cols-3">
                <CodeBlock language="json" code={WEBHOOK_SUCCESS_RESPONSE_EXAMPLE} />
                <CodeBlock language="json" code={WEBHOOK_SCHEDULED_RESPONSE_EXAMPLE} />
                <CodeBlock language="json" code={WEBHOOK_ERROR_RESPONSE_EXAMPLE} />
              </div>
              <Panel className="mt-4 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-slate-950/45">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-slate-900 dark:text-slate-50">HTTP</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-900 dark:text-slate-50">Codigo</th>
                        <th className="px-4 py-3 text-left font-semibold text-slate-900 dark:text-slate-50">Significado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {WEBHOOK_RESPONSE_CODES.map((item) => (
                        <tr key={item.code}>
                          <td className="px-4 py-3 font-mono text-slate-900 dark:text-slate-50">{item.status}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">{item.code}</td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{item.meaning}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </Section>
          ) : null}

          {activeTopic === "troubleshooting" ? (
            <Section id="troubleshooting" title="Troubleshooting" description="Diagnostico rapido para erros comuns em teste e producao.">
              <div className="grid gap-4 xl:grid-cols-2">
                {WEBHOOK_TROUBLESHOOTING.map((item) => (
                  <Panel key={item.title} className="p-5">
                    <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">{item.title}</h2>
                    <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
                      {item.steps.map((step) => <li key={step}>{step}</li>)}
                    </ul>
                  </Panel>
                ))}
              </div>
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
