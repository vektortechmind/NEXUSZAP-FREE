import type { FastifyInstance } from "fastify";
import {
  DisabledWebhookEventError,
  DuplicateWebhookRequestError,
  InactiveWebhookEndpointError,
  InvalidWebhookTokenError,
  WebhookBearerTokenMismatchError,
  webhookIngressService,
} from "../services/integrations/webhookIngress.service";
import {
  UnsupportedIntegrationEventError,
  InvalidIntegrationCustomMessageError,
} from "../services/integrations/integrationEventCatalog.service";
import {
  IntegrationDispatchRuntimeError,
  isRetryableIntegrationDispatchError,
} from "../services/integrations/integrationDispatchRuntime.service";
import { InvalidWebhookProviderPayloadError } from "../services/integrations/webhookProviderPreset.service";
import { safeLogError } from "../utils/redaction";

const webhookBodySchema = {
  type: "object",
  additionalProperties: false,
  required: ["event"],
  anyOf: [
    { required: ["payload"] },
    { required: ["data"] },
  ],
  properties: {
    event: {
      type: "string",
      minLength: 1,
      maxLength: 120,
    },
    payload: {
      type: "object",
      additionalProperties: true,
    },
    data: {
      type: "object",
      additionalProperties: true,
    },
    secret: {
      type: "string",
      minLength: 1,
      maxLength: 191,
    },
    timestamp: {
      anyOf: [
        { type: "string" },
        { type: "number" },
      ],
    },
    dedupKey: {
      type: "string",
      minLength: 1,
      maxLength: 180,
    },
  },
} as const;

type WebhookBody = {
  event: string;
  payload?: Record<string, unknown>;
  data?: Record<string, unknown>;
  secret?: string;
  timestamp?: string | number;
  dedupKey?: string;
};

type WebhookParams = {
  webhookId: string;
};

type WebhookRouteDeps = {
  ingressService?: Pick<typeof webhookIngressService, "receive">;
};

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const match = headerValue.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

function mapWebhookError(error: unknown): { statusCode: number; code: string; message: string } {
  if (
    error instanceof InvalidWebhookTokenError
    || error instanceof WebhookBearerTokenMismatchError
    || error instanceof InactiveWebhookEndpointError
    || error instanceof DisabledWebhookEventError
    || error instanceof DuplicateWebhookRequestError
    || error instanceof UnsupportedIntegrationEventError
    || error instanceof InvalidIntegrationCustomMessageError
    || error instanceof InvalidWebhookProviderPayloadError
    || error instanceof IntegrationDispatchRuntimeError
  ) {
    return {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
    };
  }

  return {
    statusCode: 500,
    code: "WEBHOOK_INGRESS_INTERNAL_ERROR",
    message: "Erro interno ao processar webhook.",
  };
}

export function createWebhookRoutes(deps: WebhookRouteDeps = {}) {
  const ingressService = deps.ingressService ?? webhookIngressService;

  return async function webhookRoutes(fastify: FastifyInstance) {
    fastify.post<{ Params: WebhookParams; Body: WebhookBody }>("/:webhookId", {
      config: {
        rateLimit: {
          max: 120,
          timeWindow: "1 minute",
        },
      },
      schema: {
        body: webhookBodySchema,
        params: {
          type: "object",
          required: ["webhookId"],
          properties: {
            webhookId: {
              type: "string",
              minLength: 1,
              maxLength: 191,
            },
          },
        },
      },
      attachValidation: true,
    }, async (request, reply) => {
      if (request.validationError) {
        return reply.status(400).send({
          success: false,
          error: {
            code: "WEBHOOK_CONTRACT_INVALID",
            message: "Payload inválido para o contrato do webhook.",
          },
        });
      }

      try {
        const result = await ingressService.receive({
          webhookId: decodeURIComponent(request.params.webhookId),
          bearerToken: extractBearerToken(request.headers.authorization),
          secretToken: request.body.secret ?? null,
          event: request.body.event,
          payload: request.body.payload ?? request.body.data ?? {},
          timestamp: request.body.timestamp,
          dedupKey: request.body.dedupKey,
          now: new Date(),
        });

        return reply.status(202).send({
          success: true,
          data: result,
        });
      } catch (error) {
        const mapped = mapWebhookError(error);
        fastify.log.warn({ err: safeLogError(error), event: request.body?.event ?? null }, "webhook ingress rejected or failed");

        if (isRetryableIntegrationDispatchError(error)) {
          return reply.status(202).send({
            success: true,
            data: {
              status: "accepted",
              retryQueued: true,
              dispatchStatus: error.dispatchStatus,
              dispatchId: error.dispatchLogId,
            },
          });
        }

        return reply.status(mapped.statusCode).send({
          success: false,
          error: {
            code: mapped.code,
            message: mapped.message,
          },
        });
      }
    });
  };
}

export const webhookRoutes = createWebhookRoutes();
