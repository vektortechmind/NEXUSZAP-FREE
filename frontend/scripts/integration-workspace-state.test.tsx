import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { APP_NAV_GROUPS, getAppRouteTitle } from "../src/features/navigation/appNavigation.ts";
import { EMPTY_INTEGRATION_CREDENTIALS_WORKSPACE } from "../src/features/integrations/credentials.ts";
import { INTEGRATION_DOCUMENTATION_ROUTE } from "../src/features/integrations/integrationDocumentationContent.ts";
import { WEBHOOK_DOCUMENTATION_ROUTE } from "../src/features/integrations/webhookDocumentationContent.ts";
import { EMPTY_INTEGRATIONS, INTEGRATION_WORKSPACE_SECTIONS } from "../src/features/integrations/workspace.ts";
import { IntegrationWorkspacePage } from "../src/features/integrations/IntegrationWorkspacePage.tsx";
import { IntegrationWebhooksSection } from "../src/features/integrations/IntegrationWebhooksSection.tsx";
import type { WebhookEndpointsWorkspace } from "../src/features/integrations/webhooks.ts";

globalThis.React = React;

const webhookWorkspace: WebhookEndpointsWorkspace = {
  webhooks: [
    {
      id: "webhook-a",
      name: "Checkout principal",
      status: "ACTIVE",
      sourceType: "getfy",
      instanceId: "instance-a",
      instanceName: "Vendas",
      instanceSlot: 1,
      instanceStatus: "CONNECTED",
      publicUrl: "https://painel.exemplo.com/api/webhooks/secret-token",
      tokenPreview: "secr****oken",
      bearerToken: "secret-token",
      secretToken: "secret-token",
      issuedAt: "2026-08-01T12:00:00.000Z",
      lastUsedAt: null,
      disabledAt: null,
      createdAt: "2026-08-01T12:00:00.000Z",
      updatedAt: "2026-08-01T12:00:00.000Z",
      eventSettings: [
        {
          id: "setting-a",
          eventSlug: "pedido_pago",
          instanceId: null,
          instanceName: null,
          instanceSlot: null,
          instanceStatus: null,
          usesDefaultInstance: true,
          enabled: true,
          delaySeconds: 90,
          useDefaultTemplate: true,
          customTemplateBody: null,
          defaultTemplateBody: "✅ *Parabéns {nome_cliente}!*",
          templateBody: "✅ *Parabéns {nome_cliente}!*",
          templateVariables: ["{nome_cliente}", "{link_checkout}", "{pix}"],
          extraMessages: [{
            id: "extra-a",
            body: "Confira os detalhes no seu e-mail.",
            position: 1,
            delaySeconds: 30,
            enabled: true,
          }],
        },
      ],
    },
  ],
};

test("integration workspace is exposed in app navigation and route meta", () => {
  const operationGroup = APP_NAV_GROUPS.find((group) => group.label === "Operação");
  assert.ok(operationGroup, "grupo Operação deve existir");
  assert.ok(operationGroup?.items.some((item) => item.path === "/integracoes" && item.name === "Integrações"), "navegação deve expor a rota /integracoes");
  assert.equal(getAppRouteTitle("/integracoes"), "Integrações");
  assert.equal(getAppRouteTitle("/integracoes/documentacao"), "Integrações");
  assert.equal(getAppRouteTitle("/integracoes/webhooks/documentacao"), "Integrações");
});

test("integration workspace keeps the intended compact section order", () => {
  assert.deepEqual(INTEGRATION_WORKSPACE_SECTIONS.map((section) => section.id), ["via-api", "webhooks"]);
  assert.deepEqual(INTEGRATION_WORKSPACE_SECTIONS.map((section) => section.label), ["Via API", "Webhooks"]);
});

test("integration route renders compact workspace sections and a global audit operations view", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/integracoes"]}>
      <Routes>
        <Route
          path="/integracoes"
          element={(
            <IntegrationWorkspacePage
              overview={EMPTY_INTEGRATIONS}
              credentialsWorkspace={EMPTY_INTEGRATION_CREDENTIALS_WORKSPACE}
              webhooksWorkspace={webhookWorkspace}
              expandedCredentialInstanceId={null}
              expandedWebhookId="webhook-a"
              credentialDetail={null}
              issueModalOpen={false}
              issueModalInstanceId={null}
              webhookModalOpen={false}
              editingWebhook={null}
              webhookDraft={{ name: "", instanceId: "", status: "ACTIVE", sourceType: "generic" }}
              credentialsLoading={false}
              credentialDetailLoading={false}
              webhooksLoading={false}
              credentialActionLoading={null}
              webhookActionLoading={null}
              webhookActivity={{
                "webhook-a": [
                  {
                    id: "activity-a",
                    webhookId: "webhook-a",
                    eventSlug: "pedido_pago",
                    dedupKey: "pedido_pago:order.id:123",
                    status: "sent",
                    receivedAt: "2026-08-01T12:00:00.000Z",
                    scheduledAt: null,
                    processedAt: "2026-08-01T12:00:03.000Z",
                    failureCode: null,
                    providerMessageId: "provider-a",
                  },
                  {
                    id: "activity-b",
                    webhookId: "webhook-a",
                    eventSlug: "pedido_cancelado",
                    dedupKey: "pedido_cancelado:order.id:456",
                    status: "failed",
                    receivedAt: "2026-08-01T12:05:00.000Z",
                    scheduledAt: null,
                    processedAt: "2026-08-01T12:05:03.000Z",
                    failureCode: "FAILED_SEND",
                    providerMessageId: null,
                  },
                ],
              }}
              webhookActivityLoading={null}
              expandedWebhookTemplateKey="webhook-a:pedido_pago"
              webhookTemplateDraft="✅ *Parabéns {nome_cliente}!*"
              refreshing={false}
              onRefresh={() => undefined}
              onToggleCredentialInstance={() => undefined}
              onToggleWebhook={() => undefined}
              onRefreshWebhookActivity={() => undefined}
              onOpenIssueModal={() => undefined}
              onCloseIssueModal={() => undefined}
              onOpenCreateWebhook={() => undefined}
              onOpenEditWebhook={() => undefined}
              onCloseWebhookModal={() => undefined}
              onChangeWebhookDraft={() => undefined}
              onSubmitWebhook={() => undefined}
              onOpenWebhookTemplateEditor={() => undefined}
              onChangeWebhookTemplateDraft={() => undefined}
              onToggleWebhookEventEnabled={() => undefined}
              onUpdateWebhookEventDelay={() => undefined}
              onUpdateWebhookEventInstance={() => undefined}
              onSaveWebhookTemplate={() => undefined}
              onRestoreWebhookTemplate={() => undefined}
              onEnableWebhook={() => undefined}
              onDisableWebhook={() => undefined}
              onRotateWebhookToken={() => undefined}
              onDeleteWebhook={() => undefined}
              onSelectIssueInstance={() => undefined}
              onIssueCredential={() => undefined}
              onRotateCredential={() => undefined}
              onCopyCredentialField={() => undefined}
              onCopyWebhookField={() => undefined}
            />
          )}
        />
      </Routes>
    </MemoryRouter>,
  );

  assert.match(html, /Via API/);
  assert.match(html, /Escolha como deseja conectar sistemas externos ao NexusZap/);
  assert.match(html, /Credenciais por instância, endpoint técnico e auditoria operacional da API atual/);
  assert.match(html, /0 credenciais ativas/);
  assert.match(html, /1 webhooks configurados/);
  assert.match(html, /Webhooks/);
  assert.match(html, /URLs públicas com Bearer token, eventos, templates editáveis, delays e histórico recente/);
  assert.doesNotMatch(html, /\/api\/webhooks\/getfy/);
  assert.doesNotMatch(html, /\/api\/webhooks\/cakto/);
  assert.doesNotMatch(html, /Workspace de integrações/);
  assert.doesNotMatch(html, /Credenciais e operação em um fluxo enxuto/);
  assert.doesNotMatch(html, /Credenciais por instância para chamadas autenticadas no endpoint técnico atual/);
  assert.doesNotMatch(html, /Criar webhook/);
  assert.doesNotMatch(html, /Checkout principal/);
  assert.doesNotMatch(html, /https:\/\/painel\.exemplo\.com\/api\/webhooks\/secret-token/);
  assert.doesNotMatch(html, /Histórico recente/);
  assert.doesNotMatch(html, /cta_url_button/);
  assert.doesNotMatch(html, /Texto do botão/);
  assert.doesNotMatch(html, /Operação API/);
  assert.doesNotMatch(html, /Atualizar operação/);
  assert.doesNotMatch(html, /Abrir documentação/);
  assert.doesNotMatch(html, /href="\/integracoes\/documentacao"/);
  assert.doesNotMatch(html, new RegExp(`href="${WEBHOOK_DOCUMENTATION_ROUTE}"`));
  assert.doesNotMatch(html, /Auditoria global/);
  assert.doesNotMatch(html, /Sem registros na auditoria global/);
  assert.doesNotMatch(html, /Instâncias monitoradas/);
  assert.doesNotMatch(html, />Documentação<\/h2>/);
  assert.doesNotMatch(html, /Página própria de documentação disponível no painel/);
  assert.doesNotMatch(html, /docs\/integrations\/nexuszap-plugin-api\.md/);
  assert.equal(EMPTY_INTEGRATIONS.documentation.path, INTEGRATION_DOCUMENTATION_ROUTE);
});

test("dashboard no longer embeds the integration workspace directly", () => {
  const dashboardSource = fs.readFileSync(path.resolve(import.meta.dirname, "../src/pages/Dashboard.tsx"), "utf8");
  assert.doesNotMatch(dashboardSource, /Integrações operacionais/);
});

test("webhooks section exposes generic, getfy, and cakto preset cards with shared flow", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <IntegrationWebhooksSection
        workspace={webhookWorkspace}
        instances={[{
          instanceId: "instance-a",
          instanceName: "Vendas",
          instanceSlot: 1,
          instanceStatus: "CONNECTED",
          credentialStatus: "ACTIVE",
          tokenPreview: null,
        }]}
        expandedWebhookId="webhook-a"
        modalOpen={false}
        editingWebhook={null}
        draft={{ name: "", instanceId: "", status: "ACTIVE", sourceType: "generic" }}
        loading={false}
        actionLoading={null}
        activity={{}}
        activityLoading={null}
        expandedTemplateKey={null}
        templateDraft=""
        onOpenCreate={() => undefined}
        onOpenEdit={() => undefined}
        onCloseModal={() => undefined}
        onChangeDraft={() => undefined}
        onSubmit={() => undefined}
        onOpenTemplateEditor={() => undefined}
        onChangeTemplateDraft={() => undefined}
        onToggleEventEnabled={() => undefined}
        onUpdateEventDelay={() => undefined}
        onUpdateEventInstance={() => undefined}
        onSaveTemplate={() => undefined}
        onRestoreTemplate={() => undefined}
        onToggleWebhook={() => undefined}
        onRefreshActivity={() => undefined}
        onEnable={() => undefined}
        onDisable={() => undefined}
        onRotateToken={() => undefined}
        onDelete={() => undefined}
        onCopyField={() => undefined}
      />
    </MemoryRouter>,
  );

  assert.match(html, /Padrão/);
  assert.match(html, /Getfy/);
  assert.match(html, /Cakto/);
  assert.match(html, /Eventos e mapeamento prontos para integrar com a Getfy/);
  assert.match(html, /Preset Cakto com compatibilidade e eventos prontos para uso/);
  assert.match(html, /Checkout principal/);
  assert.match(html, /Getfy/);
  assert.match(html, /https:\/\/painel\.exemplo\.com\/api\/webhooks\/secret-token/);
  assert.match(html, /Instância padrão/);
  assert.match(html, /Slot 1 - Vendas - CONNECTED/);
  assert.match(html, /Abrir documentação/);
  assert.match(html, new RegExp(`href="${WEBHOOK_DOCUMENTATION_ROUTE}"`));
  assert.match(html, /Para que servem os eventos/);
  assert.match(html, /Cada evento representa uma etapa da venda/);
  assert.match(html, /mensagens extras ativas/);
  assert.match(html, /Confira os detalhes no seu e-mail/);
  assert.match(html, /Ativa • 30s/);
  assert.match(html, /Adicionar mensagem extra/);
  assert.doesNotMatch(fs.readFileSync(path.resolve(import.meta.dirname, "../src/features/integrations/IntegrationWebhooksSection.tsx"), "utf8"), /window\.prompt/);
  assert.doesNotMatch(html, /\/api\/webhooks\/getfy/);
  assert.doesNotMatch(html, /\/api\/webhooks\/cakto/);
  assert.doesNotMatch(html, /Arquivar/i);
});
