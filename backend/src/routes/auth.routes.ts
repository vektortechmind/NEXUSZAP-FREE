import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env";
import { z } from "zod";
import { csrfCookieName, generateCsrfToken, verifyCsrf, verifyCsrfStrict, verifyJwt } from "../security/middlewares";
import { timingSafeEqual } from "crypto";
import { getAdminEmail, isAdminSetupRequired, updateEnvFile } from "../services/setup.service";
import {
  getStoredAdminPasswordHash,
  migratePlaintextAdminPassword,
  setAdminPassword,
  verifyAdminPassword
} from "../services/adminPassword.service";
import {
  buildSessionPayload,
  bumpSessionVersion,
  getSessionVersion,
  sessionExpiresIn
} from "../services/session.service";
import {
  getLoginLockStatus,
  registerLoginFailure,
  resetLoginFailures
} from "../services/loginThrottle.service";

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256)
});

const passwordStrengthMessage = "Use uma senha com no mínimo 12 caracteres, maiúscula, minúscula, número e símbolo.";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(12, passwordStrengthMessage).max(256),
  confirmPassword: z.string().min(1).max(256)
}).superRefine((value, ctx) => {
  if (value.newPassword !== value.confirmPassword) {
    ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "As senhas não conferem." });
  }
  if (!/[a-z]/.test(value.newPassword) || !/[A-Z]/.test(value.newPassword) || !/\d/.test(value.newPassword) || !/[^A-Za-z0-9]/.test(value.newPassword)) {
    ctx.addIssue({
      code: "custom",
      path: ["newPassword"],
      message: passwordStrengthMessage
    });
  }
  if (value.currentPassword === value.newPassword) {
    ctx.addIssue({ code: "custom", path: ["newPassword"], message: "A nova senha deve ser diferente da senha atual." });
  }
});

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function isSecureRequest(request: FastifyRequest): boolean {
  const forwardedProto = request.headers["x-forwarded-proto"];
  const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
  return proto?.split(",")[0]?.trim() === "https";
}

function lockResponse(reply: FastifyReply, retryAfterMs: number) {
  const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  reply.header("Retry-After", String(retryAfterSeconds));
  return reply.status(429).send({
    error: `Muitas tentativas. Tente novamente em ${Math.ceil(retryAfterSeconds / 60)} minuto(s).`
  });
}

export async function authRoutes(fastify: FastifyInstance) {
  /** Limite por IP: evita brute force sem bloquear testes legítimos (dev incluso) */
  fastify.post("/login", {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: "1 minute"
      }
    }
  }, async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Inputs ou credenciais inválidas" });
    }

    const { email, password } = parsed.data;
    if (isAdminSetupRequired()) {
      return reply.status(403).send({ error: "Crie o primeiro administrador antes de entrar no painel." });
    }

    // Backoff por conta, independente do IP: 5 falhas bloqueiam por 15 minutos.
    const lockStatus = getLoginLockStatus(email);
    if (lockStatus.locked) {
      return lockResponse(reply, lockStatus.retryAfterMs);
    }

    if (!getStoredAdminPasswordHash()) {
      await migratePlaintextAdminPassword(fastify.log);
    }

    const adminEmail = getAdminEmail();
    const emailMatches = safeEqual(email, adminEmail);
    const passwordMatches = await verifyAdminPassword(password, getStoredAdminPasswordHash());

    if (!emailMatches || !passwordMatches) {
      const failure = registerLoginFailure(email);
      fastify.log.warn({ code: "ADMIN_LOGIN_FAILED" }, "tentativa de login do painel recusada");
      if (failure.locked) {
        return lockResponse(reply, failure.retryAfterMs);
      }
      return reply.status(401).send({ error: "Credenciais inválidas" });
    }

    resetLoginFailures(email);

    const sessionVersion = await getSessionVersion();
    const token = fastify.jwt.sign(
      buildSessionPayload({ email: adminEmail, role: "admin", sessionVersion }),
      { expiresIn: sessionExpiresIn() }
    );
    const csrfToken = generateCsrfToken();
    const secureCookie = env.NODE_ENV === "production" && isSecureRequest(request);

    reply.setCookie("token", token, {
      path: "/",
      httpOnly: true,
      secure: secureCookie,
      sameSite: secureCookie ? "strict" : "lax",
      maxAge: 12 * 60 * 60 // 12 horas
    });

    reply.setCookie(csrfCookieName, csrfToken, {
      path: "/",
      httpOnly: false,
      secure: secureCookie,
      sameSite: secureCookie ? "strict" : "lax",
      maxAge: 12 * 60 * 60
    });

    return reply.send({
      success: true,
      message: "Autenticado com sucesso",
      csrfToken,
      user: { email: adminEmail, role: "admin" }
    });
  });

  fastify.post("/logout", {
    preValidation: [verifyJwt, verifyCsrf],
    config: {
      rateLimit: {
        max: 20,
        timeWindow: "1 minute"
      }
    }
  }, async (_request, reply) => {
    // Incrementa a versão de sessão: todo token emitido antes deixa de valer.
    bumpSessionVersion();
    reply.clearCookie("token", { path: "/" });
    reply.clearCookie(csrfCookieName, { path: "/" });
    return reply.send({ success: true });
  });

  fastify.post("/change-password", {
    preValidation: [verifyJwt, verifyCsrfStrict],
    config: {
      rateLimit: {
        max: 20,
        timeWindow: "1 minute"
      }
    }
  }, async (request, reply) => {
    const parsed = changePasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." });
    }

    const { currentPassword, newPassword } = parsed.data;
    if (!getStoredAdminPasswordHash()) {
      await migratePlaintextAdminPassword(fastify.log);
    }

    const currentMatches = await verifyAdminPassword(currentPassword, getStoredAdminPasswordHash());
    if (!currentMatches) {
      return reply.status(401).send({ error: "Senha atual inválida." });
    }

    await setAdminPassword(newPassword);
    bumpSessionVersion();
    updateEnvFile({ ADMIN_SETUP_REQUIRED: "false", SETUP_COMPLETED: "true" });

    reply.clearCookie("token", { path: "/" });
    reply.clearCookie(csrfCookieName, { path: "/" });
    return reply.send({ success: true, message: "Senha alterada. Entre novamente." });
  });

  fastify.get("/me", { preValidation: [verifyJwt] }, async (request, reply) => {
    return reply.send({ user: request.user });
  });

  fastify.get("/ws-token", { preValidation: [verifyJwt] }, async (request, reply) => {
    const user = request.user as Record<string, unknown>;
    const sessionVersion = await getSessionVersion();
    const token = fastify.jwt.sign(
      {
        email: typeof user.email === "string" ? user.email : undefined,
        role: typeof user.role === "string" ? user.role : undefined,
        instances: Array.isArray(user.instances) ? user.instances : undefined,
        instanceIds: Array.isArray(user.instanceIds) ? user.instanceIds : undefined,
        sv: sessionVersion
      },
      { expiresIn: "5m" }
    );
    return reply.send({ token });
  });
}
