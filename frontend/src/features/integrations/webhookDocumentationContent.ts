export const WEBHOOK_DOCUMENTATION_ROUTE = "/integracoes/webhooks/documentacao";
export const WEBHOOK_ENDPOINT_PATH_EXAMPLE = "/api/webhooks/{webhookId}";
export const WEBHOOK_ENDPOINT_URL_EXAMPLE = "https://painel.seudominio.com/api/webhooks/0d7f4c2a-7a9d-4b6a-9f7b-f7a5e3b3d8e1";

export const WEBHOOK_DOCUMENTATION_TOPICS = [
  { id: "visao-geral", label: "Visao geral" },
  { id: "configuracao", label: "Configuracao" },
  { id: "autenticacao", label: "Request" },
  { id: "eventos", label: "Eventos" },
  { id: "payloads", label: "Payloads" },
  { id: "presets", label: "Presets" },
  { id: "templates", label: "Templates" },
  { id: "respostas", label: "Respostas" },
  { id: "troubleshooting", label: "Troubleshooting" },
] as const;

export const WEBHOOK_CONFIGURATION_FIELDS = [
  { name: "Nome", description: "Identificacao operacional interna do webhook no painel." },
  { name: "URL", description: "URL publica estavel montada pelo dominio configurado e pelo id proprio do webhook." },
  { name: "Bearer token", description: "Token secreto separado da URL. O painel mostra o valor completo apenas na criacao ou rotacao." },
  { name: "Instancia padrao", description: "Instancia WhatsApp usada por todos os eventos que estiverem marcados como Instancia padrao." },
  { name: "Instancia por evento", description: "Override opcional por evento. Quando definido, vence a instancia padrao. Quando vazio, herda a instancia padrao." },
  { name: "Status do webhook", description: "Webhook ativo recebe eventos; webhook inativo rejeita chamadas publicas." },
  { name: "Status do evento", description: "Cada evento pode ser ativado ou desativado separadamente." },
  { name: "Delay do evento", description: "Atraso em segundos aplicado ao evento antes do envio. Jobs agendados gravam a instancia efetiva no recebimento." },
] as const;

export const WEBHOOK_AUTH_FIELDS = [
  { name: "Authorization", description: "Header obrigatorio no formato Bearer <token ativo do webhook>." },
  { name: "Content-Type", description: "Use application/json para payloads de webhook." },
  { name: "secret", description: "Compatibilidade opcional para provedores que enviam token no body. Se vier, precisa bater com o Bearer token ativo." },
  { name: "webhookId", description: "Identificador fixo presente na URL. Nao muda ao rotacionar Bearer token." },
] as const;

export const WEBHOOK_BODY_FIELDS = [
  { name: "event", description: "Slug do evento recebido. Pode ser slug NexusZAP ou alias de provider suportado pelo preset do webhook." },
  { name: "payload", description: "Objeto operacional com cliente, telefone, produto, pagamento, Pix, boleto, checkout, acesso e dados extras." },
  { name: "timestamp", description: "Timestamp opcional ISO-8601 ou epoch. Quando ausente, o backend usa o horario de recebimento." },
  { name: "dedupKey", description: "Chave idempotente opcional. Quando ausente, o backend gera uma chave estavel a partir do evento e do payload." },
  { name: "data", description: "Formato alternativo aceito para provedores como Cakto. O preset normaliza data para payload interno." },
  { name: "secret", description: "Token no body aceito como compatibilidade, mantendo a URL sem token secreto." },
] as const;

export const WEBHOOK_SUPPORTED_EVENTS = [
  "pedido_pendente",
  "pedido_pago",
  "envio_acesso",
  "pagamento_recusado",
  "pedido_cancelado",
  "reembolso",
  "pix_gerado",
  "boleto_gerado",
  "carrinho_abandonado",
  "assinatura_criada",
  "assinatura_renovada",
  "assinatura_cancelada",
  "assinatura_em_atraso",
] as const;

export const WEBHOOK_PROVIDER_PRESETS = [
  {
    name: "Generico",
    sourceType: "generic",
    description: "Contrato direto do NexusZAP. Use os slugs oficiais e envie o payload ja no formato esperado pelo normalizador.",
    urlBehavior: "A URL continua /api/webhooks/{webhookId}; nenhum nome de fornecedor entra no link.",
  },
  {
    name: "Getfy",
    sourceType: "getfy",
    description: "Mesmo contrato generico destacado para usuarios Getfy, com presets iniciais de eventos e templates.",
    urlBehavior: "Nao cria rota /getfy. O endpoint segue generico e estavel.",
  },
  {
    name: "Cakto",
    sourceType: "cakto",
    description: "Preset que aceita eventos e estrutura data/secret da Cakto, normalizando para os eventos internos do NexusZAP.",
    urlBehavior: "Nao cria rota /cakto. O endpoint segue generico e estavel.",
  },
] as const;

export const WEBHOOK_PROVIDER_EVENT_ALIASES = [
  { provider: "Cakto", incoming: "purchase_approved", normalized: "pedido_pago" },
  { provider: "Cakto", incoming: "pix_gerado", normalized: "pix_gerado" },
  { provider: "Cakto", incoming: "boleto_gerado", normalized: "boleto_gerado" },
  { provider: "Cakto", incoming: "checkout_abandonment", normalized: "carrinho_abandonado" },
  { provider: "Cakto", incoming: "subscription_created", normalized: "assinatura_criada" },
  { provider: "Cakto", incoming: "subscription_renewal_refused", normalized: "assinatura_em_atraso" },
  { provider: "Cakto", incoming: "openfinance_nubank_gerado", normalized: "pedido_pendente" },
  { provider: "Cakto", incoming: "initiate_checkout", normalized: "pedido_pendente" },
] as const;

export const WEBHOOK_CONTEXT_FIELDS = [
  { label: "Telefone", paths: ["payload.customer.phone", "payload.order.phone", "payload.order.user.phone", "payload.subscription.user.phone", "data.customer.phone", "data.customerCellphone"] },
  { label: "Cliente", paths: ["payload.customer.name", "payload.order.user.name", "payload.subscription.user.name", "data.customer.name", "data.customerName"] },
  { label: "Produto", paths: ["payload.product.name", "payload.order.product.name", "payload.subscription.product.name", "data.product.name"] },
  { label: "Checkout", paths: ["payload.checkout_link", "payload.checkoutLink", "payload.checkoutUrl", "data.checkoutUrl"] },
  { label: "Pix", paths: ["payload.pix.copy_paste", "payload.pix.copyPaste", "payload.pix.qrCode", "data.pix.qrCode"] },
  { label: "Boleto", paths: ["payload.boleto.pdf_url", "payload.boleto.pdfUrl", "payload.boleto.boletoUrl", "payload.boleto.barcode", "data.boleto.boletoUrl", "data.boleto.barcode"] },
  { label: "Acesso", paths: ["payload.access.url", "payload.access.login", "payload.access.email", "payload.access.password", "payload.access.instructions"] },
  { label: "Imagem", paths: ["payload.product.image", "payload.product.image_url", "payload.order.product.image", "payload.checkout_session.product.image", "payload.subscription.product.image"] },
] as const;

export const WEBHOOK_RUNTIME_RULES = [
  "A URL publica usa o id proprio do webhook. O Bearer token e separado e pode ser rotacionado sem alterar a URL.",
  "A instancia efetiva do evento e resolvida como eventSetting.instanceId ?? webhook.instanceId.",
  "Se o evento estiver com override de instancia, essa instancia vence a padrao.",
  "Se o evento voltar para Instancia padrao, ele passa a herdar a instancia principal atual do webhook.",
  "Jobs com delay gravam a instancia efetiva no recebimento. Alterar a configuracao depois nao troca a instancia de jobs ja agendados.",
  "Nao existe fallback automatico para outra instancia quando a instancia efetiva esta offline ou indisponivel.",
  "Cada evento pode ter template proprio editavel no painel; o texto customizado nao muda o contrato de botoes automaticos.",
  "Historico recente registra aceita, agendado, enviado, falhou ou rejeitado, com failureCode quando houver.",
] as const;

export const WEBHOOK_TEMPLATE_MATRIX = [
  {
    event: "pedido_pago",
    requiredFields: ["telefone", "cliente", "produto"],
    optionalFields: ["checkout_link ou checkoutUrl", "imagem do produto", "order_bumps"],
    behavior: "Confirmacao de pagamento. Quando houver checkout, o runtime pode montar botao de abrir produto/checkout.",
  },
  {
    event: "pix_gerado",
    requiredFields: ["telefone", "cliente", "produto"],
    optionalFields: ["pix.copy_paste", "pix.qrCode", "checkout_link", "valor", "imagem"],
    behavior: "Mensagem de Pix com botao de copiar codigo quando o codigo Pix existir. qrCode pode preencher copy_paste quando o provider envia apenas qrCode textual.",
  },
  {
    event: "boleto_gerado",
    requiredFields: ["telefone", "cliente", "produto", "boleto.pdf_url ou boletoUrl"],
    optionalFields: ["boleto.barcode", "boleto.amount", "boleto.expire_at"],
    behavior: "Mensagem de boleto com link/PDF e linha digitavel quando disponivel.",
  },
  {
    event: "envio_acesso",
    requiredFields: ["telefone", "cliente", "produto"],
    optionalFields: ["access.url", "access.login", "access.email", "access.password", "access.instructions"],
    behavior: "Envia dados de acesso e pode montar botao para area de membros quando access.url existir.",
  },
  {
    event: "carrinho_abandonado",
    requiredFields: ["telefone", "cliente", "produto"],
    optionalFields: ["checkout_link ou checkoutUrl", "imagem"],
    behavior: "Recuperacao de carrinho com acao para finalizar compra quando checkout existir.",
  },
  {
    event: "assinatura_em_atraso",
    requiredFields: ["telefone", "cliente", "produto ou plano"],
    optionalFields: ["checkout_link para regularizacao", "imagem"],
    behavior: "Lembrete de regularizacao sem fallback automatico de instancia.",
  },
] as const;

export const WEBHOOK_GENERIC_REQUEST_EXAMPLE = `{
  "event": "pix_gerado",
  "timestamp": "2026-08-03T12:30:00-03:00",
  "dedupKey": "pix-order-90001-20260803",
  "payload": {
    "customer": {
      "name": "Maria Silva",
      "phone": "5511999999999",
      "email": "maria@example.com"
    },
    "checkout_link": "https://checkout.exemplo.com/pedido/90001",
    "order": {
      "id": "90001",
      "status": "pending",
      "amount": 197,
      "product": {
        "name": "Curso Premium",
        "image": "https://cdn.exemplo.com/produtos/curso-premium.jpg"
      }
    },
    "pix": {
      "copy_paste": "00020126580014BR.GOV.BCB.PIX0136pix-dinamico"
    }
  }
}`;

export const WEBHOOK_GENERIC_CURL_EXAMPLE = `curl -X POST "$WEBHOOK_URL" \\
  -H "Authorization: Bearer $WEBHOOK_BEARER_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "event": "pix_gerado",
    "timestamp": "2026-08-03T12:30:00-03:00",
    "dedupKey": "pix-order-90001-20260803",
    "payload": {
      "customer": { "name": "Maria Silva", "phone": "5511999999999" },
      "checkout_link": "https://checkout.exemplo.com/pedido/90001",
      "order": {
        "id": "90001",
        "amount": 197,
        "product": { "name": "Curso Premium" }
      },
      "pix": { "copy_paste": "00020126580014BR.GOV.BCB.PIX0136pix-dinamico" }
    }
  }'`;

export const WEBHOOK_CAKTO_REQUEST_EXAMPLE = `{
  "event": "pix_gerado",
  "secret": "$WEBHOOK_BEARER_TOKEN",
  "data": {
    "id": "511543a3-8f76-4520-9ef6-572c3b969aa6",
    "status": "pending",
    "amount": 197,
    "customer": {
      "name": "John Doe",
      "email": "john.doe@example.com",
      "phone": "34999999999",
      "docType": "cpf",
      "docNumber": "12345678909"
    },
    "product": {
      "id": "ff3fdf61-e88f-43b5-982a-32d50f112414",
      "name": "Produto Teste",
      "type": "unique"
    },
    "checkoutUrl": "https://pay.cakto.com.br/EXAMPLE",
    "pix": {
      "qrCode": "00020126580014BR.GOV.BCB.PIX...",
      "expirationDate": "2026-08-03T13:00:00.000Z"
    }
  }
}`;

export const WEBHOOK_ACCESS_EXAMPLE = `{
  "event": "envio_acesso",
  "timestamp": "2026-08-03T13:00:00-03:00",
  "dedupKey": "access-order-90001-20260803",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "order": {
      "id": "90001",
      "product": { "name": "Area de Membros Premium" }
    },
    "access": {
      "url": "https://portal.exemplo.com/login",
      "login": "maria@example.com",
      "password": "senha-temporaria",
      "instructions": "Troque a senha no primeiro acesso."
    }
  }
}`;

export const WEBHOOK_EVENT_PAYLOAD_EXAMPLES = [
  {
    event: "pedido_pendente",
    description: "Pedido criado e aguardando pagamento ou confirmacao.",
    code: `{
  "event": "pedido_pendente",
  "timestamp": "2026-08-03T12:00:00-03:00",
  "dedupKey": "order-90001-pending",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999", "email": "maria@example.com" },
    "order": {
      "id": "90001",
      "status": "pending",
      "amount": 197,
      "product": { "name": "Curso Premium" }
    }
  }
}`,
  },
  {
    event: "pedido_pago",
    description: "Pagamento aprovado, com checkout opcional para abrir produto ou area de membros.",
    code: `{
  "event": "pedido_pago",
  "timestamp": "2026-08-03T12:10:00-03:00",
  "dedupKey": "order-90001-paid",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999", "email": "maria@example.com" },
    "checkout_link": "https://checkout.exemplo.com/pedido/90001",
    "order": {
      "id": "90001",
      "status": "paid",
      "amount": 197,
      "product": {
        "name": "Curso Premium",
        "image": "https://cdn.exemplo.com/produtos/curso-premium.jpg"
      }
    }
  }
}`,
  },
  {
    event: "envio_acesso",
    description: "Dados de acesso liberados para aluno, membro ou comprador.",
    code: WEBHOOK_ACCESS_EXAMPLE,
  },
  {
    event: "pagamento_recusado",
    description: "Pagamento recusado com link opcional para nova tentativa.",
    code: `{
  "event": "pagamento_recusado",
  "timestamp": "2026-08-03T12:20:00-03:00",
  "dedupKey": "order-90001-refused",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "checkout_link": "https://checkout.exemplo.com/pedido/90001/tentar-novamente",
    "order": {
      "id": "90001",
      "status": "refused",
      "reason": "Cartao recusado",
      "product": { "name": "Curso Premium" }
    }
  }
}`,
  },
  {
    event: "pedido_cancelado",
    description: "Pedido cancelado.",
    code: `{
  "event": "pedido_cancelado",
  "timestamp": "2026-08-03T12:25:00-03:00",
  "dedupKey": "order-90001-canceled",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "order": {
      "id": "90001",
      "status": "canceled",
      "product": { "name": "Curso Premium" }
    }
  }
}`,
  },
  {
    event: "reembolso",
    description: "Reembolso aprovado ou processado.",
    code: `{
  "event": "reembolso",
  "timestamp": "2026-08-03T12:28:00-03:00",
  "dedupKey": "order-90001-refund",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "order": {
      "id": "90001",
      "status": "refunded",
      "amount": 197,
      "product": { "name": "Curso Premium" }
    },
    "refund_reason": "Solicitado pelo cliente"
  }
}`,
  },
  {
    event: "pix_gerado",
    description: "Pix gerado com codigo copia e cola ou QR textual.",
    code: WEBHOOK_GENERIC_REQUEST_EXAMPLE,
  },
  {
    event: "boleto_gerado",
    description: "Boleto gerado. Informe PDF/link publico e linha digitavel quando disponivel.",
    code: `{
  "event": "boleto_gerado",
  "timestamp": "2026-08-03T12:35:00-03:00",
  "dedupKey": "boleto-order-90001",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "order": {
      "id": "90001",
      "product": { "name": "Curso Premium" }
    },
    "boleto": {
      "amount": "197.00",
      "expire_at": "2026-08-10",
      "barcode": "23793381286008200009301000012304570660000019700",
      "pdf_url": "https://cdn.exemplo.com/boletos/90001.pdf"
    }
  }
}`,
  },
  {
    event: "carrinho_abandonado",
    description: "Recuperacao de checkout abandonado.",
    code: `{
  "event": "carrinho_abandonado",
  "timestamp": "2026-08-03T12:40:00-03:00",
  "dedupKey": "cart-abc123-abandoned",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "checkout_link": "https://checkout.exemplo.com/retomar/abc123",
    "checkout_session": {
      "id": "abc123",
      "product": {
        "name": "Curso Premium",
        "image": "https://cdn.exemplo.com/produtos/curso-premium.jpg"
      }
    }
  }
}`,
  },
  {
    event: "assinatura_criada",
    description: "Assinatura criada ou ativada.",
    code: `{
  "event": "assinatura_criada",
  "timestamp": "2026-08-03T12:45:00-03:00",
  "dedupKey": "subscription-sub-100-created",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "checkout_link": "https://portal.exemplo.com/assinaturas/sub-100",
    "subscription": {
      "id": "sub-100",
      "status": "active",
      "next_billing": "2026-09-03",
      "product": {
        "name": "Plano Premium",
        "image": "https://cdn.exemplo.com/produtos/plano-premium.jpg"
      }
    }
  }
}`,
  },
  {
    event: "assinatura_renovada",
    description: "Renovacao de assinatura confirmada.",
    code: `{
  "event": "assinatura_renovada",
  "timestamp": "2026-08-03T12:50:00-03:00",
  "dedupKey": "subscription-sub-100-renewed-20260803",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "subscription": {
      "id": "sub-100",
      "status": "active",
      "current_period": 2,
      "next_billing": "2026-09-03",
      "product": { "name": "Plano Premium" }
    }
  }
}`,
  },
  {
    event: "assinatura_cancelada",
    description: "Cancelamento de assinatura.",
    code: `{
  "event": "assinatura_cancelada",
  "timestamp": "2026-08-03T12:55:00-03:00",
  "dedupKey": "subscription-sub-100-canceled",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "subscription": {
      "id": "sub-100",
      "status": "canceled",
      "canceled_at": "2026-08-03T12:55:00-03:00",
      "product": { "name": "Plano Premium" }
    }
  }
}`,
  },
  {
    event: "assinatura_em_atraso",
    description: "Assinatura em atraso, renovacao recusada ou pagamento pendente de recorrencia.",
    code: `{
  "event": "assinatura_em_atraso",
  "timestamp": "2026-08-03T13:00:00-03:00",
  "dedupKey": "subscription-sub-100-past-due",
  "payload": {
    "customer": { "name": "Maria Silva", "phone": "5511999999999" },
    "checkout_link": "https://checkout.exemplo.com/assinaturas/sub-100/regularizar",
    "subscription": {
      "id": "sub-100",
      "status": "past_due",
      "next_payment_date": "2026-08-05",
      "product": {
        "name": "Plano Premium",
        "image": "https://cdn.exemplo.com/produtos/plano-premium.jpg"
      }
    }
  }
}`,
  },
] as const;

export const WEBHOOK_SUCCESS_RESPONSE_EXAMPLE = `{
  "success": true,
  "data": {
    "status": "accepted",
    "webhookId": "0d7f4c2a-7a9d-4b6a-9f7b-f7a5e3b3d8e1",
    "ingressId": "8f3b52d5-95d8-45c7-8b75-07b7b71d3b21",
    "dispatchId": "1d4b23dd-4474-44f9-90c8-0fe2f731ec92",
    "providerMessageId": "wamid.HBgNNTUxMTk5ODc2NTQzMhUC...",
    "instanceId": "2f6c9d42-1193-42c4-b60b-48d77a2a1f4a",
    "event": "pix_gerado",
    "dedupKey": "pix-order-90001-20260803"
  }
}`;

export const WEBHOOK_SCHEDULED_RESPONSE_EXAMPLE = `{
  "success": true,
  "data": {
    "status": "scheduled",
    "webhookId": "0d7f4c2a-7a9d-4b6a-9f7b-f7a5e3b3d8e1",
    "ingressId": "8f3b52d5-95d8-45c7-8b75-07b7b71d3b21",
    "jobId": "f96c5947-83ef-42ed-a245-834cf6c3b781",
    "scheduledAt": "2026-08-03T15:31:30.000Z",
    "instanceId": "2f6c9d42-1193-42c4-b60b-48d77a2a1f4a",
    "event": "pix_gerado",
    "dedupKey": "pix-order-90001-20260803"
  }
}`;

export const WEBHOOK_ERROR_RESPONSE_EXAMPLE = `{
  "success": false,
  "error": {
    "code": "WEBHOOK_BEARER_TOKEN_MISMATCH",
    "message": "Bearer token nao corresponde ao token salvo do webhook."
  }
}`;

export const WEBHOOK_RESPONSE_CODES = [
  { status: "202", code: "accepted", meaning: "Evento aceito e dispatch imediato tentou enviar mensagem." },
  { status: "202", code: "scheduled", meaning: "Evento aceito e job agendado conforme delay do evento." },
  { status: "400", code: "WEBHOOK_CONTRACT_INVALID", meaning: "Payload fora do contrato publico do webhook." },
  { status: "401", code: "INVALID_WEBHOOK_TOKEN", meaning: "Webhook inexistente ou sem token valido." },
  { status: "401", code: "WEBHOOK_BEARER_TOKEN_MISMATCH", meaning: "Bearer token/header/secret nao bate com o token salvo do webhook." },
  { status: "403", code: "INACTIVE_WEBHOOK_ENDPOINT", meaning: "Webhook esta desativado no painel." },
  { status: "409", code: "WEBHOOK_EVENT_DISABLED", meaning: "Evento recebido esta desativado naquele webhook." },
  { status: "409", code: "DUPLICATE_WEBHOOK_REQUEST", meaning: "Chave de deduplicacao ja processada para esse webhook." },
  { status: "422", code: "INTEGRATION_DISPATCH_RECIPIENT_MISSING", meaning: "Nenhum telefone valido foi normalizado do payload." },
  { status: "422", code: "INTEGRATION_TEMPLATE_REQUIRED_URL_MISSING", meaning: "Evento exige URL obrigatoria, como PDF do boleto, e ela nao veio." },
  { status: "409", code: "INTEGRATION_DISPATCH_INSTANCE_OFFLINE", meaning: "Instancia efetiva esta offline ou sem sessao ativa." },
  { status: "409", code: "INTEGRATION_DISPATCH_SEND_FAILED", meaning: "Provider/socket falhou ao enviar a mensagem." },
] as const;

export const WEBHOOK_TROUBLESHOOTING = [
  {
    title: "401 ao testar",
    steps: [
      "Confirme se o Authorization usa Bearer e o token completo copiado na criacao/rotacao.",
      "Se o provider envia secret no body, confirme se ele e exatamente o Bearer token ativo.",
      "Rotacionar token nao altera a URL, mas invalida o token anterior.",
    ],
  },
  {
    title: "Evento recebido mas nao disparou",
    steps: [
      "Confira se o webhook esta ativo.",
      "Confira se o evento especifico esta ativo.",
      "Verifique se a instancia efetiva do evento esta conectada.",
      "Revise o historico recente do webhook para failureCode.",
    ],
  },
  {
    title: "Disparou pela instancia errada",
    steps: [
      "Confira a instancia padrao do webhook.",
      "Abra a linha do evento e veja se existe override de instancia.",
      "Use Instancia padrao para herdar a principal ou selecione uma instancia especifica por evento.",
    ],
  },
  {
    title: "409 de duplicidade",
    steps: [
      "Altere dedupKey em testes manuais repetidos.",
      "Se dedupKey nao for enviada, mude id/order.id/timestamp do payload para gerar outra chave.",
      "Payload de teste com mesmo createdAt pode cair na mesma deduplicacao.",
    ],
  },
  {
    title: "Pix sem botao de copiar",
    steps: [
      "Envie pix.copy_paste, pix.copyPaste ou pix.qrCode textual.",
      "No Cakto, pix.qrCode e aceito e normalizado para copy_paste quando necessario.",
      "Se o botao interativo falhar tecnicamente, o runtime usa fallback textual quando possivel.",
    ],
  },
  {
    title: "Boleto rejeitado",
    steps: [
      "Envie boleto.pdf_url, boleto.pdfUrl ou boletoUrl com URL publica HTTP/HTTPS.",
      "Envie boleto.barcode se quiser linha digitavel e botao de copia quando suportado.",
    ],
  },
] as const;
