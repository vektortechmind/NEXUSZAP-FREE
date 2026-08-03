import type { SupportedIntegrationEventSlug } from "./integrationEventCatalog.service";

export const WEBHOOK_TEMPLATE_VARIABLES = [
  "{nome_cliente}",
  "{cliente_nome}",
  "{email_cliente}",
  "{telefone_cliente}",
  "{nome_produto}",
  "{produto_nome}",
  "{valor}",
  "{moeda}",
  "{id_pedido}",
  "{status_pedido}",
  "{link_checkout}",
  "{link_acesso}",
  "{usuario_acesso}",
  "{login_acesso}",
  "{email_acesso}",
  "{senha_acesso}",
  "{plataforma_acesso}",
  "{instrucoes_acesso}",
  "{acesso_expira_em}",
  "{pix}",
  "{boleto_vencimento}",
  "{boleto_linha_digitavel}",
  "{boleto_link}",
] as const;

export const WEBHOOK_DEFAULT_TEMPLATE_BODIES: Record<SupportedIntegrationEventSlug, string> = {
  pedido_pago: [
    "✅ *Parabéns {nome_cliente}!*",
    "Seu *{nome_produto}* foi aprovado com sucesso!",
    "👉 Acesse agora sua área de membros e comece a aprender.",
  ].join("\n\n"),
  pedido_pendente: [
    "⏳ *Olá {nome_cliente}!*",
    "Recebemos seu pedido do *{nome_produto}*.",
    "Assim que o pagamento for confirmado, você receberá o acesso automaticamente.",
    "Qualquer dúvida, estamos à disposição.",
  ].join("\n\n"),
  envio_acesso: [
    "🔓 *ACESSO {nome_produto}*",
    "👋 Olá {nome_cliente}, tudo bem?",
    "✅ Seu acesso ao *{plataforma_acesso}* foi liberado com sucesso.",
    "👤 *Usuário:* {login_acesso}",
    "🔐 *Senha:* {senha_acesso}",
    "📲 *Acesso:* {link_acesso}",
  ].join("\n\n"),
  pagamento_recusado: [
    "❌ *{nome_cliente}*, o pagamento do *{nome_produto}* foi recusado.",
    "Isso pode ter ocorrido por cartão sem limite, dados incorretos ou bloqueio da operadora.",
    "👉 Tente novamente: {link_checkout}",
  ].join("\n\n"),
  pedido_cancelado: [
    "⛔ *{nome_cliente}*, seu pedido do *{nome_produto}* foi cancelado conforme solicitado.",
    "Se precisar de ajuda, estamos aqui!",
  ].join("\n\n"),
  reembolso: [
    "💰 *{nome_cliente}*, o reembolso do *{nome_produto}* foi processado com sucesso.",
    "O valor será estornado na forma de pagamento original.",
  ].join("\n\n"),
  pix_gerado: [
    "💳 *{nome_cliente}*, o PIX do *{nome_produto}* foi gerado!",
    "📋 *Valor:* {valor}",
    "⚠️ *Pague até o vencimento para manter seu pedido.*",
  ].join("\n\n"),
  boleto_gerado: [
    "📄 *{nome_cliente}*, o boleto do *{nome_produto}* foi gerado!",
    "📋 *Valor:* {valor}",
    "📅 *Vencimento:* {boleto_vencimento}",
    "🔢 *Linha digitável:* {boleto_linha_digitavel}",
  ].join("\n\n"),
  carrinho_abandonado: [
    "🛒 *{nome_cliente}*, você deixou o *{nome_produto}* no carrinho!",
    "🔥 Não perca esta oportunidade!",
    "👉 Finalize sua compra agora: {link_checkout}",
  ].join("\n\n"),
  assinatura_criada: [
    "🔄 *{nome_cliente}*, sua assinatura do *{nome_produto}* foi criada com sucesso!",
    "Bem-vindo(a) à nossa plataforma!",
    "Acesse sua assinatura: {link_checkout}",
  ].join("\n\n"),
  assinatura_renovada: [
    "✅ *{nome_cliente}*, sua assinatura do *{nome_produto}* foi renovada com sucesso!",
    "Seu acesso continua ativo.",
  ].join("\n\n"),
  assinatura_cancelada: [
    "⛔ *{nome_cliente}*, sua assinatura do *{nome_produto}* foi cancelada.",
    "Sentiremos sua falta! Caso queira retornar, estaremos aqui.",
  ].join("\n\n"),
  assinatura_em_atraso: [
    "⚠️ *{nome_cliente}*, sua assinatura do *{nome_produto}* está *atrasada*!",
    "Regularize agora para não perder o acesso: {link_checkout}",
  ].join("\n\n"),
};

export function getWebhookDefaultTemplateBody(eventSlug: SupportedIntegrationEventSlug): string {
  return WEBHOOK_DEFAULT_TEMPLATE_BODIES[eventSlug];
}

export function createWebhookTemplateService() {
  return {
    defaultTemplateBodies: WEBHOOK_DEFAULT_TEMPLATE_BODIES,
    variables: WEBHOOK_TEMPLATE_VARIABLES,
    getDefaultTemplateBody: getWebhookDefaultTemplateBody,
  };
}

export const webhookTemplateService = createWebhookTemplateService();
