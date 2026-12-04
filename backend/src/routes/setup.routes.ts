import { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  getSetupStatus,
  isAdminSetupRequired,
  isSetupCompleted,
  isSetupOpen,
  isSetupTokenValid,
  mergeCorsOrigins,
  normalizePublicUrl,
  readEnvValue,
  removeEnvKeys,
  updateEnvFile,
  updateFrontendProductionApiUrl
} from "../services/setup.service";
import { setAdminPassword } from "../services/adminPassword.service";

const SETUP_TOKEN_HEADER = "x-setup-token";

const optionalDomainSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim().length === 0 ? undefined : value),
  z.string().trim().min(3).max(253).optional()
);

const dockerSetupSchema = z.object({
  apiDomain: z.string().trim().min(3).max(253),
  panelDomain: optionalDomainSchema
});

const adminSetupSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(256),
  confirmPassword: z.string().min(12).max(256)
}).superRefine((value, ctx) => {
  if (value.password !== value.confirmPassword) {
    ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "As senhas não conferem." });
  }
  if (!/[a-z]/.test(value.password) || !/[A-Z]/.test(value.password) || !/\d/.test(value.password) || !/[^A-Za-z0-9]/.test(value.password)) {
    ctx.addIssue({
      code: "custom",
      path: ["password"],
      message: "Use maiúscula, minúscula, número e símbolo."
    });
  }
});

/** Token de setup somente por header: nunca em query string ou corpo. */
function setupTokenFromHeader(request: FastifyRequest): string | undefined {
  const header = request.headers[SETUP_TOKEN_HEADER];
  const raw = Array.isArray(header) ? header[0] : header;
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= 256 ? trimmed : undefined;
}

function requireSetupToken(request: FastifyRequest) {
  if (!isSetupTokenValid(setupTokenFromHeader(request))) {
    const error = new Error("Token de configuração inválido ou ausente.");
    error.name = "SETUP_TOKEN_INVALID";
    throw error;
  }
}

function requireSetupOpen() {
  if (!isSetupOpen()) {
    const error = new Error(isSetupCompleted() ? "Setup inicial já foi concluído." : "Setup inicial não está disponível.");
    error.name = "SETUP_CLOSED";
    throw error;
  }
}

export async function setupRoutes(fastify: FastifyInstance) {
  /** Nao valida palpite de token: devolve apenas o estado do setup (sem oraculo). */
  fastify.get("/status", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async () => {
    return getSetupStatus();
  });

  fastify.post("/docker", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    try {
      const body = dockerSetupSchema.parse(request.body);
      requireSetupOpen();
      requireSetupToken(request);

      const appUrl = normalizePublicUrl(body.apiDomain);
      const panelUrl = body.panelDomain ? normalizePublicUrl(body.panelDomain) : null;
      const corsOrigin = panelUrl ?? appUrl;
      const corsOrigins = mergeCorsOrigins(readEnvValue("CORS_ORIGINS") ?? process.env.CORS_ORIGINS, corsOrigin);
      const envUpdates: Record<string, string> = {
        APP_URL: appUrl,
        CORS_ORIGINS: corsOrigins,
        OPENROUTER_REFERER: panelUrl ?? appUrl
      };
      updateEnvFile(envUpdates);
      updateFrontendProductionApiUrl(appUrl, panelUrl);

      const nextBaseUrl = panelUrl ?? appUrl;
      return reply.send({
        success: true,
        appUrl,
        panelUrl,
        // Sem token na URL: o frontend mantem o token em sessionStorage.
        nextUrl: `${nextBaseUrl}/criar-admin`
      });
    } catch (error) {
      if (error instanceof Error && error.name === "SETUP_CLOSED") {
        return reply.status(409).send({ error: error.message });
      }
      if (error instanceof Error && error.name === "SETUP_TOKEN_INVALID") {
        return reply.status(403).send({ error: error.message });
      }
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: error.issues[0]?.message ?? "Configuração inválida." });
      }
      return reply.status(400).send({ error: error instanceof Error ? error.message : "Configuração inválida." });
    }
  });

  fastify.post("/admin", { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (request, reply) => {
    try {
      const body = adminSetupSchema.parse(request.body);
      requireSetupOpen();
      requireSetupToken(request);

      if (!isAdminSetupRequired()) {
        return reply.status(409).send({ error: "Administrador inicial já foi configurado." });
      }

      // Grava somente o hash scrypt da senha; texto puro nunca e persistido.
      await setAdminPassword(body.password);

      updateEnvFile({
        ADMIN_EMAIL: body.email,
        ADMIN_SETUP_REQUIRED: "false",
        SETUP_COMPLETED: "true"
      });
      removeEnvKeys(["SETUP_TOKEN", "ADMIN_PASSWORD"]);

      return reply.send({ success: true, loginUrl: "/login" });
    } catch (error) {
      if (error instanceof Error && error.name === "SETUP_CLOSED") {
        return reply.status(409).send({ error: error.message });
      }
      if (error instanceof Error && error.name === "SETUP_TOKEN_INVALID") {
        return reply.status(403).send({ error: error.message });
      }
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: error.issues[0]?.message ?? "Dados inválidos." });
      }
      return reply.status(400).send({ error: error instanceof Error ? error.message : "Configuração inválida." });
    }
  });
}
