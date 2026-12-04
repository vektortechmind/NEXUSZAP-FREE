#!/bin/bash

# ================================================
# NexusZAP - Configuracao do .env
# Preferencia: use install.sh (instala, gera e publica a stack).
# Este script existe para configuracao manual do backend/.env.
# ================================================

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}"
echo "╔═══════════════════════════════════════════════╗"
echo "║   NexusZAP - Configuração do Ambiente      ║"
echo "╚═══════════════════════════════════════════════╝"
echo -e "${NC}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$PROJECT_DIR/backend"
ENV_FILE="$BACKEND_DIR/.env"

mkdir -p "$BACKEND_DIR"

if [ -f "$ENV_FILE" ]; then
    echo -e "${YELLOW}⚠ O arquivo .env já existe em: $ENV_FILE${NC}"
    read -p "Deseja sobrescrever? (s/n): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Ss]$ ]]; then
        echo -e "${GREEN}✓ Configuração cancelada${NC}"
        exit 0
    fi
fi

read_default() {
    local prompt="$1"
    local default="$2"
    local var_name="$3"

    if [ -n "$default" ]; then
        read -p "$prompt [$default]: " value
        value=${value:-$default}
    else
        read -p "$prompt: " value
    fi

    printf -v "$var_name" '%s' "$value"
}

random_b64() {
    node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
}

random_url_token() {
    node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
}

echo ""
echo -e "${GREEN}📝 Configurando variáveis de ambiente${NC}"
echo ""

echo -e "${CYAN}[1/4] Credenciais do Administrador${NC}"
read_default "Email do admin" "admin@nexuszap.com" ADMIN_EMAIL

echo ""
echo -e "${CYAN}[2/4] GitHub${NC}"
read_default "Usuário/Repo (ex: usuario/chatbot)" "vektortechmind/NEXUSZAP-FREE" GITHUB_REPO

echo ""
echo -e "${CYAN}[3/4] Servidor${NC}"
read_default "Porta do servidor" "3000" PORT
read_default "URL pública base que expõe a API" "http://localhost:3000" APP_URL

echo ""
echo -e "${CYAN}[4/4] CORS (Enter para usar APP_URL)${NC}"
read -p "Domínios permitidos (ex: https://app.exemplo.com): " CORS_ORIGINS

echo ""
echo -e "${YELLOW}🔑 Gerando chaves de segurança...${NC}"
JWT_SECRET="$(random_b64)"
ENCRYPTION_KEY="$(random_b64)"
SETUP_TOKEN="$(random_url_token)"
# Senha temporaria aleatoria: sera migrada para hash scrypt no primeiro boot.
ADMIN_PASSWORD="$(node -e "console.log(require('crypto').randomBytes(18).toString('base64').replace(/[+/=]/g,'A')+'a1!')")"
DATABASE_USER="${POSTGRES_USER:-nexus}"
DATABASE_PASSWORD="${POSTGRES_PASSWORD:?defina POSTGRES_PASSWORD no .env do projeto (mesma senha do volume)}"
DATABASE_NAME="${POSTGRES_DB:-nexus_chatbot_db}"

cat > "$ENV_FILE" << EOF
# ===========================================
# NexusZAP - Configuração do Ambiente
# Gerado em: $(date)
# ===========================================

NODE_ENV="production"

# ===========================================
# BANCO DE DADOS
# O Compose usa POSTGRES_* do .env do projeto e sobrepoe este valor no container.
# ===========================================
DATABASE_URL="postgresql://${DATABASE_USER}:${DATABASE_PASSWORD}@localhost:5432/${DATABASE_NAME}?schema=public"

# ===========================================
# SERVIDOR
# ===========================================
PORT=$PORT
APP_URL="$APP_URL"

# ===========================================
# SEGURANÇA
# ===========================================
JWT_SECRET="$JWT_SECRET"
ENCRYPTION_KEY="$ENCRYPTION_KEY"

# ===========================================
# ADMIN (senha temporaria; primeiro admin e criado em /criar-admin)
# ===========================================
ADMIN_EMAIL="$ADMIN_EMAIL"
ADMIN_PASSWORD="$ADMIN_PASSWORD"
ADMIN_SETUP_REQUIRED="true"
SETUP_TOKEN="$SETUP_TOKEN"
SETUP_COMPLETED="false"

# ===========================================
# RETENCAO DE DADOS (LGPD)
# ===========================================
LOG_RETENTION_DAYS="30"
EOF

if [ -n "$CORS_ORIGINS" ]; then
    echo "CORS_ORIGINS=\"$CORS_ORIGINS\"" >> "$ENV_FILE"
else
    echo "CORS_ORIGINS=\"$APP_URL\"" >> "$ENV_FILE"
fi

cat >> "$ENV_FILE" << EOF

# ===========================================
# AUTO-UPDATE (GitHub)
# ===========================================
GITHUB_REPO="$GITHUB_REPO"
EOF

chmod 600 "$ENV_FILE"

echo ""
echo -e "${GREEN}╔═══════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║       ✅ CONFIGURAÇÃO CONCLUÍDA!          ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  📄 Arquivo: ${CYAN}$ENV_FILE${NC}"
echo ""
echo -e "  👤 Administrador: ${YELLOW}$ADMIN_EMAIL${NC}"
echo -e "  🔑 Chaves JWT/ENCRYPTION geradas automaticamente (nao exibidas)"
echo -e "  🎟️  Token de setup salvo em SETUP_TOKEN (nao exibido)"
echo ""
echo -e "  📋 Proximos passos:"
echo -e "     1. docker compose up -d --build"
echo -e "     2. Abra /criar-admin usando o SETUP_TOKEN do .env"
echo ""
