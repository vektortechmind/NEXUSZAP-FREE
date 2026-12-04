# NexusZAP - Chatbot com IA v1.0.20

<div align="center">

![GitHub repo size](https://img.shields.io/github/repo-size/vektortechmind/NEXUSZAP-FREE?style=flat-square)
![GitHub stars](https://img.shields.io/github/stars/vektortechmind/NEXUSZAP-FREE?style=flat-square)
![GitHub forks](https://img.shields.io/github/forks/vektortechmind/NEXUSZAP-FREE?style=flat-square)
![GitHub issues](https://img.shields.io/github/issues/vektortechmind/NEXUSZAP-FREE?style=flat-square)
![License: Source-Available](https://img.shields.io/badge/license-source--available-orange?style=flat-square)

<a href="https://livepix.gg/vektortechmind01" target="_blank">
  <img src="https://img.shields.io/badge/Apoie%20o%20projeto-LivePix-FFB000?style=for-the-badge" alt="Apoie o projeto via LivePix" />
</a>

</div>

NexusZAP e uma plataforma gratuita para automacao de atendimento no WhatsApp e Telegram com IA, base de conhecimento, painel administrativo e endpoint publico para integracoes externas.

<div align="center">
  <img src="assets/interface.png" alt="Interface do painel NexusZAP" width="900" />
</div>

## O que o NexusZAP entrega

- Conexao e gestao de instancias WhatsApp via Baileys e Telegram.
- Agentes com IA, prompt principal, memoria e base de conhecimento.
- Providers de IA: Gemini, Groq, OpenRouter e OpenAI.
- Endpoint publico para receber eventos externos e disparar mensagens.
- Webhooks por endpoint, com token rotacionavel, presets Getfy/Cakto e configuracao por evento.
- Templates prontos para pedidos, pagamentos, acesso, assinaturas e recuperacao.
- Auditoria de eventos recebidos, envios, falhas, retries e provider.
- Instalacao com Docker e atualizacao manual orientada para VPS Debian/Ubuntu.

## Requisitos

Ambiente recomendado:

- VPS Linux Debian ou Ubuntu.
- Acesso root ou usuario com sudo.
- Dominio/subdominio apontando para a VPS.
- Docker, Docker Compose, Git e Node.js 20 LTS.

O `install.sh` instala automaticamente dependencias basicas em Debian/Ubuntu quando elas estiverem ausentes ou desatualizadas.

## Instalacao rapida

Em uma VPS limpa Debian/Ubuntu:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/vektortechmind/NEXUSZAP-FREE/main/install.sh)"
```

Se preferir auditar antes:

```bash
curl -fsSL https://raw.githubusercontent.com/vektortechmind/NEXUSZAP-FREE/main/install.sh -o install.sh
chmod +x install.sh
sudo ./install.sh
```

O instalador clona o repositorio quando necessario, prepara `backend/.env`, gera segredos, instala dependencias, executa build e sobe os containers `postgres`, `backend` e `frontend`.

## Instalação assistida

Quer usar o NexusZAP sem lidar com a parte técnica da instalação? O projeto é gratuito e pode ser instalado por conta própria seguindo este README. Se preferir contratar o serviço, eu instalo o sistema diretamente na VPS do cliente e o entrego instalado, configurado e pronto para uso.

**Instalação na VPS — R$ 69,99**

- Instalação completa do NexusZAP na VPS do cliente.
- Configuração da stack Docker e validação de que o painel está acessível.
- Entrega do sistema instalado e pronto para uso.

**Instalação na VPS + suporte individual de uso — R$ 139,00**

- Inclui toda a instalação completa na VPS.
- Inclui suporte individual para orientação de uso após a entrega.

> Entre em contato apenas se você realmente pretende contratar a instalação. Este atendimento não responde dúvidas gerais sobre a ferramenta, pedidos de suporte gratuito ou outros assuntos. Para entender o NexusZAP antes de contratar, leia o repositório ou cole o link do projeto em uma IA e peça uma explicação detalhada.

<div align="center">

<a href="https://wa.me/447308028362?text=Ol%C3%A1%2C%20quero%20contratar%20a%20instala%C3%A7%C3%A3o%20do%20NexusZAP%20na%20minha%20VPS." target="_blank">
  <img src="https://img.shields.io/badge/Solicitar%20instala%C3%A7%C3%A3o%20assistida-WhatsApp-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Solicitar instalação assistida pelo WhatsApp" />
</a>

</div>

## Primeiro acesso

Ao final da instalacao, acesse a URL exibida no terminal:

```text
http://SEU_IP:8081/docker-setup
```

Informe o token `SETUP_TOKEN` (leia em `backend/.env` com `grep '^SETUP_TOKEN=' backend/.env`) e o dominio publico do painel/API. Essa etapa ajusta `APP_URL`, `CORS_ORIGINS` e finaliza a configuracao inicial.

Depois crie o primeiro administrador:

```text
http://SEU_DOMINIO/criar-admin
```

O token nunca e aceito pela API em query string (somente no header `X-Setup-Token`); se a pagina receber `?token=`, ela guarda o valor na sessao do navegador e remove da barra de enderecos. Enquanto o primeiro administrador nao for criado, o login normal fica bloqueado por seguranca.

## HTTPS em producao com Nginx

Em instalacoes Docker novas, o frontend interno fica publicado em `8081` por padrao. As portas `80` e `443` devem ficar livres para o Nginx/Certbot do host quando voce usar dominio e HTTPS.

Validacoes locais na VPS:

```bash
curl -i http://127.0.0.1:8081/
curl -i http://127.0.0.1:3001/api/ping
sudo ss -tulpn | grep -E ':80|:443|:8081|:3001'
```

Exemplo de bloco Nginx para um unico dominio, encaminhando tudo ao frontend Docker. O Nginx interno do container preserva `/api` e `/ws/chat` para o backend:

```nginx
server {
    listen 80;
    server_name dominio.com;

    location / {
        proxy_pass http://127.0.0.1:8081;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        # Sobrescreve (nao anexa): o backend confia no IP do proxy e recusa XFF forjado.
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

No `install.sh`, escolha `s` quando ele perguntar sobre dominio e HTTPS para instalar Nginx, criar o proxy e emitir o certificado automaticamente. O DNS do dominio deve apontar para a VPS e as portas `80` e `443` devem estar liberadas. Se optar por pular essa etapa, use o bloco Nginx acima e execute o Certbot manualmente.

Para dominio unico, nao crie `frontend/.env.production`: o painel usa `/api` relativo. Use `VITE_API_URL` somente quando o painel e a API estiverem em origens diferentes.

## URLs importantes

Em uma instalacao padrao com Docker:

- Painel: `https://SEU_DOMINIO`
- API publica: `https://SEU_DOMINIO/api`
- Backend direto para suporte: `http://SEU_IP:3001/api`
- Frontend Docker direto para suporte: `http://SEU_IP:8081`
- Endpoint de integracoes: `https://SEU_DOMINIO/api/integrations/events`

`APP_URL` deve apontar para a URL publica real da API. Sem isso, o painel pode exibir endpoint interno ou IP local em integracoes.

## Configuracao basica

No painel voce configura:

- instancias WhatsApp e Telegram;
- IA por agente e por instancia;
- provider/modelo de IA;
- base de conhecimento;
- credenciais de integracao externa;
- auditoria e acompanhamento de envios.

A IA pode ser habilitada ou desabilitada por instancia WhatsApp. Isso permite manter a instancia conectada sem responder automaticamente.

## Integracoes externas e webhooks

O NexusZAP oferece dois contratos de entrada para automacoes externas. A documentacao completa e os exemplos atualizados ficam no painel em `Integracoes -> Documentacao` e `Integracoes -> Webhooks -> Documentacao`.

### Webhooks configuraveis

Em `Integracoes -> Webhooks`, crie um endpoint para receber eventos de uma plataforma externa. Cada webhook recebe uma URL publica fixa no formato:

```text
POST https://SEU_DOMINIO/api/webhooks/SEU_WEBHOOK_ID
```

O Bearer token e separado da URL e pode ser rotacionado sem mudar a integracao no provedor. O painel oferece os presets `Generico`, `Getfy` e `Cakto`; todos usam a mesma URL estavel, sem rotas especiais por fornecedor.

Para cada webhook, voce pode:

- definir a instancia WhatsApp padrao e sobrescrever a instancia por evento;
- ativar/desativar eventos individualmente e aplicar delay em segundos;
- editar o template principal e criar mensagens extras enviadas depois do evento, na ordem configurada;
- acompanhar recebimentos, agendamentos, envios, falhas e codigos operacionais no historico;
- desativar o webhook para rejeitar chamadas sem apagar sua configuracao.

Use `Authorization: Bearer <TOKEN_DO_WEBHOOK>` e `Content-Type: application/json`. O corpo aceita `event`, `payload`, `timestamp` e `dedupKey`; Cakto tambem aceita o formato `data` e `secret` para compatibilidade. Eventos disponiveis incluem pedido, Pix, boleto, acesso, carrinho e assinaturas. Para um evento como `pix_gerado`, o NexusZAP envia o template principal e, se cadastradas, as mensagens extras na sequencia definida.

### Endpoint de integracao por credencial

O NexusZAP recebe eventos externos em:

```text
POST /api/integrations/events
```

Autenticacao:

```text
Authorization: Bearer <secretToken>
Content-Type: application/json
```

Campos principais:

- `event`: tipo do evento.
- `instanceId`: instancia autorizada para a credencial.
- `timestamp`: usado na protecao contra replay.
- `dedupKey`: chave idempotente para evitar duplicidade.
- `payload`: dados do cliente, pedido, produto, links, Pix, boleto ou acesso.

Eventos suportados:

- pedidos: pendente, pago, cancelado, recusado e reembolso;
- pagamentos: Pix gerado e boleto gerado;
- acesso: envio de acesso ao cliente;
- assinatura: criada, renovada, cancelada e em atraso;
- recuperacao: carrinho abandonado.

A documentacao tecnica completa do endpoint fica no proprio painel em `Integracoes -> Documentacao`.

## Templates e mensagens

Cada evento possui template padrao. Quando o payload contem imagem, link, Pix ou boleto, o NexusZAP escolhe automaticamente o melhor formato disponivel.

No WhatsApp, o envio e a conexao das instancias usam Baileys. O NexusZAP controla o contrato publico, templates, fallback, auditoria e seguranca; detalhes internos do Baileys nao fazem parte da API publica de integracoes.

O runtime pode usar:

- texto simples;
- link com preview;
- imagem com legenda;
- documento;
- botoes nativos quando suportado, como abrir link ou copiar codigo Pix/boleto.

Sistemas externos podem enviar `payload.message.body` para personalizar o texto visivel do evento. Campos tecnicos de WhatsApp/Baileys nao sao aceitos pelo endpoint publico.

## Atualizacao

O painel em `Configuracoes -> Atualizacoes` apenas compara a versao instalada com a publicada. Ele nao executa Git, Docker ou comandos remotos na sua VPS.

Antes de atualizar, faca backup do banco e dos arquivos de configuracao. Depois, dentro da pasta do projeto na VPS, execute:

```bash
cd /caminho/do/NEXUSZAP-FREE
git pull --ff-only
docker compose up -d --build
docker compose ps
```

Se `git pull --ff-only` informar alteracoes locais, revise-as antes de continuar; nao use `git reset --hard` para atualizar uma VPS com configuracoes personalizadas.

Para acompanhar a inicializacao, use `docker compose logs -f backend frontend`. Caso exista uma migracao pendente, siga as instrucoes exibidas pelo backend antes de considerar a atualizacao concluida.

## Docker

Subir manualmente:

```bash
docker compose up -d --build
```

Ver logs:

```bash
docker compose logs -f
```

Parar:

```bash
docker compose down
```

## Desenvolvimento local

```bash
npm install
npm run dev
```

Comandos uteis:

```bash
npm run build
npm run lint
npm run typecheck
npm test
```

## Estrutura

```text
NEXUSZAP-FREE/
├── backend/
├── frontend/
├── scripts/
├── docker-compose.yml
├── install.sh
└── update.sh
```

## Apoie o projeto

<div align="center">

### 💛 NexusZAP e gratuito e feito para a comunidade.

Se o NexusZAP economizou seu tempo, ajudou sua operacao ou serviu como base para uma integracao real, considere apoiar o desenvolvimento com uma contribuicao voluntaria.

As doacoes ajudam a manter:

🚀 evolucao continua do projeto  
🛠️ correcoes, melhorias e novas funcionalidades  
☁️ infraestrutura de testes, demonstracoes e validacao em ambiente real  
📚 documentacao, exemplos e suporte para a comunidade  

<br />

<a href="https://livepix.gg/vektortechmind01" target="_blank">
  <img src="https://img.shields.io/badge/Apoiar%20via%20LivePix-FFB000?style=for-the-badge&logo=pix&logoColor=white" alt="Apoiar via LivePix" />
</a>

<br />
<br />

<a href="https://livepix.gg/vektortechmind01" target="_blank">
  <strong>Fazer uma contribuicao voluntaria</strong>
</a>

</div>

## Gostou do NexusZAP?

<div align="center">

Se o projeto foi util para voce, deixe uma estrela no repositorio.

Isso ajuda o NexusZAP a chegar em mais pessoas, aumenta a confianca da comunidade e incentiva a continuidade do desenvolvimento.

<br />

<a href="https://github.com/vektortechmind/NEXUSZAP-FREE/stargazers" target="_blank">
  <img src="https://img.shields.io/github/stars/vektortechmind/NEXUSZAP-FREE?style=for-the-badge&logo=github&label=Dar%20uma%20estrela&color=181717" alt="Dar uma estrela no GitHub" />
</a>

<br />
<br />

<strong>⭐ Sua estrela fortalece o projeto.</strong>

</div>

## Seguranca operacional

Nunca commite arquivos locais ou sensiveis, como:

- `backend/.env`
- `node_modules`
- `dist`
- tokens, segredos ou credenciais exportadas do painel

Praticas aplicadas nesta versao:

- a senha do painel fica em `ADMIN_PASSWORD_HASH` (scrypt). No primeiro boot, um `ADMIN_PASSWORD` legado e migrado para hash e apagado do arquivo; senhas legadas fora da politica sao migradas com aviso e devem ser trocadas no painel;
- `SETUP_TOKEN` so vale no header `X-Setup-Token`; `GET /api/setup/status` nao confirma se um token existe;
- sessao JWT expira em 12 h e e revogada em logout/troca de senha (`SESSION_VERSION` no `.env`);
- login tem limite por IP real (atras de Nginx com `X-Forwarded-For $remote_addr`) e bloqueio por conta (5 falhas = 15 min);
- `/api/health` responde apenas `{ ok, ts }`; diagnostico completo fica em `/api/health/diagnostics` com JWT;
- dados operacionais (replay keys e logs de ingresso/dispatch) sao expurgados a cada 6 h conforme `LOG_RETENTION_DAYS` (padrao 30 dias);
- o gate de dependencias roda com `npm run audit:security` (exige `npm_execpath`, por isso nao rode com `node scripts/audit-security.mjs` direto);
- containers usam `no-new-privileges`; o backend roda com `cap_drop: ALL`.

## Licenca

Este projeto usa a [Licenca Source-Available NexusZAP](./LICENSE.md). A versao em ingles esta disponivel apenas como traducao auxiliar em [LICENSE.en.md](./LICENSE.en.md).

Resumo pratico:

- voce pode usar o sistema para uso proprio, interno ou comercial dentro da sua operacao;
- voce pode modificar o codigo para sua propria operacao;
- agencias e equipes tecnicas podem operar/customizar o sistema para atender clientes sem entregar o codigo;
- voce nao pode vender, revender, sublicenciar, publicar, redistribuir, empacotar, vender fork, vender imagem Docker, oferecer white-label ou transformar o codigo em produto concorrente sem autorizacao comercial por escrito.

Esta licenca nao e uma licenca open source OSI, porque restringe venda e redistribuicao do codigo.
