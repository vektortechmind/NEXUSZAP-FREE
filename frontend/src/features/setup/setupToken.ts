const SETUP_TOKEN_STORAGE_KEY = "nexusSetupToken";
const SETUP_TOKEN_PARAM = "token";

/**
 * O token de setup e entregue na URL inicial da instalacao (link copiavel).
 * Regras:
 * - o token nao fica na barra de endereco (removido com replaceState);
 * - o token nao trafega mais em query string para a API;
 * - a API recebe o token somente no header `x-setup-token`.
 */
export function readSetupToken(): string {
  let fromUrl = "";
  try {
    fromUrl = new URLSearchParams(window.location.search).get(SETUP_TOKEN_PARAM) ?? "";
    if (fromUrl) {
      window.sessionStorage.setItem(SETUP_TOKEN_STORAGE_KEY, fromUrl);
    }
    return (window.sessionStorage.getItem(SETUP_TOKEN_STORAGE_KEY) ?? "").trim();
  } catch {
    return fromUrl.trim();
  }
}

/** Remove `?token=` da URL para nao vazar em historico, Referer e capturas de tela. */
export function stripSetupTokenFromAddressBar(): void {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(SETUP_TOKEN_PARAM)) return;
    url.searchParams.delete(SETUP_TOKEN_PARAM);
    const next = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, "", next || "/");
  } catch {
    // Ambiente sem history (teste/SSR): nada a remover.
  }
}

export function buildSetupTokenHeaders(token: string): Record<string, string> {
  const trimmed = typeof token === "string" ? token.trim() : "";
  return trimmed ? { "x-setup-token": trimmed } : {};
}
