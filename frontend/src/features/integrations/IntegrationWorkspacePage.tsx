import { useState } from "react";
import { ArrowLeft, BookOpenText, Code2, Webhook } from "lucide-react";
import { Link } from "react-router-dom";
import { Panel } from "../../components/ui/Panel";
import { Section } from "../../components/ui/Section";
import { type IntegrationDashboardResponse } from "../dashboard/integrationDashboard";
import { type IntegrationCredentialDetail, type IntegrationCredentialsWorkspace } from "./credentials";
import { INTEGRATION_DOCUMENTATION_ROUTE } from "./integrationDocumentationContent";
import { IntegrationCredentialsSection } from "./IntegrationCredentialsSection";
import { IntegrationOperationsOverview } from "./IntegrationOperationsOverview";
import { IntegrationWebhooksSection } from "./IntegrationWebhooksSection";
import { type WebhookActivityItem, type WebhookEndpoint, type WebhookEndpointStatus, type WebhookEndpointsWorkspace, type WebhookSourceType } from "./webhooks";

type WebhookDraft = {
  name: string;
  instanceId: string;
  status: WebhookEndpointStatus;
  sourceType: WebhookSourceType;
};

type IntegrationWorkspacePageProps = {
  overview: IntegrationDashboardResponse;
  credentialsWorkspace: IntegrationCredentialsWorkspace;
  webhooksWorkspace: WebhookEndpointsWorkspace;
  expandedCredentialInstanceId: string | null;
  expandedWebhookId: string | null;
  credentialDetail: IntegrationCredentialDetail | null;
  issueModalOpen: boolean;
  issueModalInstanceId: string | null;
  webhookModalOpen: boolean;
  editingWebhook: WebhookEndpoint | null;
  webhookDraft: WebhookDraft;
  credentialsLoading: boolean;
  credentialDetailLoading: boolean;
  webhooksLoading: boolean;
  credentialActionLoading: "issue" | "rotate" | null;
  webhookActionLoading: string | null;
  webhookActivity: Record<string, WebhookActivityItem[]>;
  webhookActivityLoading: string | null;
  expandedWebhookTemplateKey: string | null;
  webhookTemplateDraft: string;
  refreshing: boolean;
  onRefresh: () => void;
  onToggleCredentialInstance: (instanceId: string) => void;
  onToggleWebhook: (webhookId: string) => void;
  onRefreshWebhookActivity: (webhookId: string) => void;
  onOpenIssueModal: (instanceId?: string | null) => void;
  onCloseIssueModal: () => void;
  onOpenCreateWebhook: (sourceType: WebhookSourceType) => void;
  onOpenEditWebhook: (webhook: WebhookEndpoint) => void;
  onCloseWebhookModal: () => void;
  onChangeWebhookDraft: (draft: WebhookDraft) => void;
  onSubmitWebhook: () => void;
  onOpenWebhookTemplateEditor: (webhook: WebhookEndpoint, eventSlug: string, body: string) => void;
  onChangeWebhookTemplateDraft: (body: string) => void;
  onToggleWebhookEventEnabled: (webhookId: string, eventSlug: string, enabled: boolean) => void;
  onUpdateWebhookEventDelay: (webhookId: string, eventSlug: string, delaySeconds: number) => void;
  onUpdateWebhookEventInstance: (webhookId: string, eventSlug: string, instanceId: string | null) => void;
  onSaveWebhookTemplate: (webhookId: string, eventSlug: string) => void;
  onRestoreWebhookTemplate: (webhookId: string, eventSlug: string) => void;
  onCreateWebhookExtraMessage: (webhookId: string, eventSlug: string, body: string) => void;
  onDeleteWebhookExtraMessage: (webhookId: string, eventSlug: string, messageId: string) => void;
  onUpdateWebhookExtraMessage: (webhookId: string, eventSlug: string, messageId: string, input: { body?: string; delaySeconds?: number; enabled?: boolean }) => void;
  onEnableWebhook: (webhookId: string) => void;
  onDisableWebhook: (webhookId: string) => void;
  onRotateWebhookToken: (webhookId: string) => void;
  onDeleteWebhook: (webhook: WebhookEndpoint) => void;
  onSelectIssueInstance: (instanceId: string) => void;
  onIssueCredential: (instanceId: string) => void;
  onRotateCredential: (instanceId: string) => void;
  onCopyCredentialField: (label: string, value: string | null) => void;
  onCopyWebhookField: (label: string, value: string | null) => void;
};

export function IntegrationWorkspacePage({
  overview,
  credentialsWorkspace,
  webhooksWorkspace,
  expandedCredentialInstanceId,
  expandedWebhookId,
  credentialDetail,
  issueModalOpen,
  issueModalInstanceId,
  webhookModalOpen,
  editingWebhook,
  webhookDraft,
  credentialsLoading,
  credentialDetailLoading,
  webhooksLoading,
  credentialActionLoading,
  webhookActionLoading,
  webhookActivity,
  webhookActivityLoading,
  expandedWebhookTemplateKey,
  webhookTemplateDraft,
  refreshing,
  onRefresh,
  onToggleCredentialInstance,
  onToggleWebhook,
  onRefreshWebhookActivity,
  onOpenIssueModal,
  onCloseIssueModal,
  onOpenCreateWebhook,
  onOpenEditWebhook,
  onCloseWebhookModal,
  onChangeWebhookDraft,
  onSubmitWebhook,
  onOpenWebhookTemplateEditor,
  onChangeWebhookTemplateDraft,
  onToggleWebhookEventEnabled,
  onUpdateWebhookEventDelay,
  onUpdateWebhookEventInstance,
  onSaveWebhookTemplate,
  onRestoreWebhookTemplate,
  onCreateWebhookExtraMessage,
  onDeleteWebhookExtraMessage,
  onUpdateWebhookExtraMessage,
  onEnableWebhook,
  onDisableWebhook,
  onRotateWebhookToken,
  onDeleteWebhook,
  onSelectIssueInstance,
  onIssueCredential,
  onRotateCredential,
  onCopyCredentialField,
  onCopyWebhookField,
}: IntegrationWorkspacePageProps) {
  const documentationPath = overview.documentation.path || INTEGRATION_DOCUMENTATION_ROUTE;
  const [activeSurface, setActiveSurface] = useState<"via-api" | "webhooks" | null>(null);
  const apiCredentialCount = credentialsWorkspace.instances.filter((instance) => instance.credentialStatus === "ACTIVE").length;
  const sectionTitle = activeSurface === "via-api" ? "Via API" : "Webhooks";
  const headerEyebrow = activeSurface === "via-api" ? "Workspace de integrações" : activeSurface === "webhooks" ? "Webhooks" : "Integrações";
  const headerTitle =
    activeSurface === "via-api"
      ? "Credenciais e operação em um fluxo enxuto"
      : activeSurface === "webhooks"
        ? "Endpoints e eventos em um fluxo isolado"
        : "Escolha como deseja conectar sistemas externos ao NexusZap";

  return (
    <div className="space-y-8">
      <Panel aria-label="Ações da área de integrações" className="rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">{headerEyebrow}</p>
            <h1 className="mt-2 text-lg font-semibold text-slate-950 dark:text-slate-50">{headerTitle}</h1>
          </div>
          {activeSurface === "via-api" ? (
            <Link
              to={documentationPath}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-600 bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:border-emerald-500 hover:bg-emerald-500 dark:border-emerald-500 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:border-emerald-400 dark:hover:bg-emerald-400"
            >
              <BookOpenText className="mr-2 h-4 w-4" aria-hidden="true" />
              Abrir documentação
            </Link>
          ) : null}
        </div>
      </Panel>

      {activeSurface === null ? (
      <div className="grid gap-4 md:grid-cols-2" aria-label="Tipos de integração">
        <button
          type="button"
          onClick={() => setActiveSurface("via-api")}
          className="group min-h-36 rounded-lg border border-slate-200 bg-white p-5 text-left transition hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-emerald-800"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300">
            <Code2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="mt-4 block text-base font-semibold text-slate-950 dark:text-slate-50">Via API</span>
          <span className="mt-2 block text-sm leading-6 text-slate-600 dark:text-slate-400">Credenciais por instância, endpoint técnico e auditoria operacional da API atual.</span>
          <span className="mt-3 block text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{apiCredentialCount} credenciais ativas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSurface("webhooks")}
          className="group min-h-36 rounded-lg border border-slate-200 bg-white p-5 text-left transition hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-emerald-800"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300">
            <Webhook className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="mt-4 block text-base font-semibold text-slate-950 dark:text-slate-50">Webhooks</span>
          <span className="mt-2 block text-sm leading-6 text-slate-600 dark:text-slate-400">URLs públicas com Bearer token, eventos, templates editáveis, delays e histórico recente.</span>
          <span className="mt-3 block text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{webhooksWorkspace.webhooks.length} webhooks configurados</span>
        </button>
      </div>
      ) : (
        <Panel className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">Integrações</p>
              <h2 className="mt-1 text-base font-semibold text-slate-950 dark:text-slate-50">{sectionTitle}</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveSurface(null)}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-700 dark:hover:text-emerald-300"
            >
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
              Voltar
            </button>
          </div>
        </Panel>
      )}

      {activeSurface === "via-api" ? (
        <>
          <Section id="via-api" title="Via API" description="Credenciais por instância para chamadas autenticadas no endpoint técnico atual.">
            <IntegrationCredentialsSection
              workspace={credentialsWorkspace}
              expandedInstanceId={expandedCredentialInstanceId}
              detail={credentialDetail}
              issueModalOpen={issueModalOpen}
              issueModalInstanceId={issueModalInstanceId}
              loadingWorkspace={credentialsLoading}
              loadingDetail={credentialDetailLoading}
              actionLoading={credentialActionLoading}
              onToggleInstance={onToggleCredentialInstance}
              onOpenIssueModal={onOpenIssueModal}
              onCloseIssueModal={onCloseIssueModal}
              onSelectIssueInstance={onSelectIssueInstance}
              onIssueCredential={onIssueCredential}
              onRotateCredential={onRotateCredential}
              onCopyField={onCopyCredentialField}
            />
          </Section>

          <Section id="operacao-api" title="Operação API" description="Estado básico das integrações por instância com base em credenciais, ingressos e dispatches persistidos.">
            <IntegrationOperationsOverview overview={overview} refreshing={refreshing} onRefresh={onRefresh} />
          </Section>
        </>
      ) : activeSurface === "webhooks" ? (
        <Section id="webhooks" title="Webhooks" description="Endpoints configuráveis com URL pronta, Bearer token e eventos por webhook.">
          <IntegrationWebhooksSection
            workspace={webhooksWorkspace}
            instances={credentialsWorkspace.instances}
            expandedWebhookId={expandedWebhookId}
            modalOpen={webhookModalOpen}
            editingWebhook={editingWebhook}
            draft={webhookDraft}
            loading={webhooksLoading}
            actionLoading={webhookActionLoading}
            activity={webhookActivity}
            activityLoading={webhookActivityLoading}
            expandedTemplateKey={expandedWebhookTemplateKey}
            templateDraft={webhookTemplateDraft}
            onOpenCreate={onOpenCreateWebhook}
            onOpenEdit={onOpenEditWebhook}
            onCloseModal={onCloseWebhookModal}
            onChangeDraft={onChangeWebhookDraft}
            onSubmit={onSubmitWebhook}
            onOpenTemplateEditor={onOpenWebhookTemplateEditor}
            onChangeTemplateDraft={onChangeWebhookTemplateDraft}
            onToggleEventEnabled={onToggleWebhookEventEnabled}
            onUpdateEventDelay={onUpdateWebhookEventDelay}
            onUpdateEventInstance={onUpdateWebhookEventInstance}
            onSaveTemplate={onSaveWebhookTemplate}
            onRestoreTemplate={onRestoreWebhookTemplate}
            onCreateExtraMessage={onCreateWebhookExtraMessage}
            onDeleteExtraMessage={onDeleteWebhookExtraMessage}
            onUpdateExtraMessage={onUpdateWebhookExtraMessage}
            onToggleWebhook={onToggleWebhook}
            onRefreshActivity={onRefreshWebhookActivity}
            onEnable={onEnableWebhook}
            onDisable={onDisableWebhook}
            onRotateToken={onRotateWebhookToken}
            onDelete={onDeleteWebhook}
            onCopyField={onCopyWebhookField}
          />
        </Section>
      ) : null}
    </div>
  );
}
