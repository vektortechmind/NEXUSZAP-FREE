import { WebhookEndpointStatus } from "@prisma/client";
import type { FastifyInstance, preValidationHookHandler } from "fastify";
import { z } from "zod";
import { verifyJwt } from "../security/middlewares";
import { readConfiguredAppUrl } from "../services/setup.service";
import { InvalidIntegrationCustomMessageError } from "../services/integrations/integrationEventCatalog.service";
import {
  InvalidWebhookEndpointInputError,
  WebhookEventExtraMessageNotFoundError,
  WebhookEventSettingNotFoundError,
  WebhookEndpointInstanceNotFoundError,
  WebhookEndpointNotFoundError,
  webhookEndpointService,
} from "../services/integrations/webhookEndpoint.service";
import { InvalidWebhookProviderPresetError } from "../services/integrations/webhookProviderPreset.service";

type WebhookEndpointRouteDeps = {
  service?: Pick<
    typeof webhookEndpointService,
    "listEndpoints" | "getEndpoint" | "createEndpoint" | "updateEndpoint" | "enableEndpoint" | "disableEndpoint" | "deleteEndpoint"
    | "rotateEndpoint" | "updateEventSetting" | "updateEventTemplate" | "restoreEventTemplate" | "createEventExtraMessage" | "updateEventExtraMessage" | "deleteEventExtraMessage" | "listEndpointActivity"
  >;
  preValidationHook?: preValidationHookHandler;
  getAppUrl?: () => string | null | undefined;
};

const paramsSchema = z.object({
  id: z.string().trim().min(1).max(191),
});

const eventParamsSchema = paramsSchema.extend({
  eventSlug: z.string().trim().min(1).max(120),
});

const extraMessageParamsSchema = eventParamsSchema.extend({
  messageId: z.string().trim().min(1).max(191),
});

const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

const createBodySchema = z.object({
  name: z.string().min(1).max(120),
  instanceId: z.string().trim().min(1).max(191),
  sourceType: z.enum(["generic", "getfy", "cakto", "GENERIC", "GETFY", "CAKTO"]).optional(),
  status: z.enum([WebhookEndpointStatus.ACTIVE, WebhookEndpointStatus.DISABLED]).optional(),
});

const updateBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  instanceId: z.string().trim().min(1).max(191).optional(),
  status: z.enum([WebhookEndpointStatus.ACTIVE, WebhookEndpointStatus.DISABLED]).optional(),
}).refine((value) => value.name !== undefined || value.instanceId !== undefined || value.status !== undefined, {
  message: "Informe ao menos um campo para atualizar.",
});

const templateBodySchema = z.object({
  body: z.string().min(1).max(4000),
});

const createExtraMessageBodySchema = z.object({
  body: z.string().min(1).max(4000),
  delaySeconds: z.number().int().min(0).max(86400).optional(),
  enabled: z.boolean().optional(),
});

const updateExtraMessageBodySchema = createExtraMessageBodySchema.partial().refine((value) => value.body !== undefined || value.delaySeconds !== undefined || value.enabled !== undefined, {
  message: "Informe body, delaySeconds ou enabled para atualizar a mensagem extra.",
});

const eventSettingBodySchema = z.object({
  enabled: z.boolean().optional(),
  delaySeconds: z.number().int().min(0).optional(),
  instanceId: z.union([z.string().trim().min(1).max(191), z.literal("")]).nullable().optional(),
}).refine((value) => value.enabled !== undefined || value.delaySeconds !== undefined || value.instanceId !== undefined, {
  message: "Informe enabled, delaySeconds ou instanceId para atualizar o evento.",
});

function sendMappedError(reply: { status: (statusCode: number) => { send: (payload: unknown) => unknown } }, error: unknown) {
  if (
    error instanceof WebhookEndpointNotFoundError
    || error instanceof WebhookEndpointInstanceNotFoundError
    || error instanceof WebhookEventSettingNotFoundError
    || error instanceof WebhookEventExtraMessageNotFoundError
    || error instanceof InvalidWebhookEndpointInputError
    || error instanceof InvalidWebhookProviderPresetError
    || error instanceof InvalidIntegrationCustomMessageError
  ) {
    return reply.status(error.statusCode).send({
      error: error.message,
      code: error.code,
    });
  }

  if (error instanceof z.ZodError) {
    return reply.status(400).send({
      error: error.message,
      code: "WEBHOOK_ENDPOINT_CONTRACT_INVALID",
    });
  }

  throw error;
}

export function createWebhookEndpointRoutes(deps: WebhookEndpointRouteDeps = {}) {
  const service = deps.service ?? webhookEndpointService;
  const preValidationHook = deps.preValidationHook ?? verifyJwt;
  const getAppUrl = deps.getAppUrl ?? (() => readConfiguredAppUrl() ?? null);

  return async function webhookEndpointRoutes(fastify: FastifyInstance) {
    fastify.addHook("preValidation", preValidationHook);

    fastify.get("/", async (_request, reply) => {
      const endpoints = await service.listEndpoints({ appUrl: getAppUrl() });
      return reply.send({ webhooks: endpoints });
    });

    fastify.get("/:id", async (request, reply) => {
      try {
        const { id } = paramsSchema.parse(request.params);
        const endpoint = await service.getEndpoint({ id, appUrl: getAppUrl() });
        return reply.send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.get("/:id/activity", async (request, reply) => {
      try {
        const { id } = paramsSchema.parse(request.params);
        const query = activityQuerySchema.parse(request.query);
        const activity = await service.listEndpointActivity({ id, limit: query.limit });
        return reply.send(activity);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.post("/", async (request, reply) => {
      try {
        const body = createBodySchema.parse(request.body);
        const endpoint = await service.createEndpoint({
          name: body.name,
          instanceId: body.instanceId,
          sourceType: body.sourceType,
          status: body.status,
          appUrl: getAppUrl(),
        });
        return reply.status(201).send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.patch("/:id", async (request, reply) => {
      try {
        const { id } = paramsSchema.parse(request.params);
        const body = updateBodySchema.parse(request.body);
        const endpoint = await service.updateEndpoint({
          id,
          name: body.name,
          instanceId: body.instanceId,
          status: body.status,
          appUrl: getAppUrl(),
        });
        return reply.send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.post("/:id/enable", async (request, reply) => {
      try {
        const { id } = paramsSchema.parse(request.params);
        const endpoint = await service.enableEndpoint({ id, appUrl: getAppUrl() });
        return reply.send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.post("/:id/disable", async (request, reply) => {
      try {
        const { id } = paramsSchema.parse(request.params);
        const endpoint = await service.disableEndpoint({ id, appUrl: getAppUrl() });
        return reply.send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.post("/:id/rotate", async (request, reply) => {
      try {
        const { id } = paramsSchema.parse(request.params);
        const endpoint = await service.rotateEndpoint({ id, appUrl: getAppUrl() });
        return reply.send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.delete("/:id", async (request, reply) => {
      try {
        const { id } = paramsSchema.parse(request.params);
        const result = await service.deleteEndpoint(id);
        return reply.send(result);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.patch("/:id/events/:eventSlug", async (request, reply) => {
      try {
        const { id, eventSlug } = eventParamsSchema.parse(request.params);
        const body = eventSettingBodySchema.parse(request.body);
        const endpoint = await service.updateEventSetting({
          id,
          eventSlug,
          enabled: body.enabled,
          delaySeconds: body.delaySeconds,
          instanceId: body.instanceId === "" ? null : body.instanceId,
          appUrl: getAppUrl(),
        });
        return reply.send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.patch("/:id/events/:eventSlug/template", async (request, reply) => {
      try {
        const { id, eventSlug } = eventParamsSchema.parse(request.params);
        const body = templateBodySchema.parse(request.body);
        const endpoint = await service.updateEventTemplate({
          id,
          eventSlug,
          body: body.body,
          appUrl: getAppUrl(),
        });
        return reply.send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.post("/:id/events/:eventSlug/template/restore", async (request, reply) => {
      try {
        const { id, eventSlug } = eventParamsSchema.parse(request.params);
        const endpoint = await service.restoreEventTemplate({
          id,
          eventSlug,
          appUrl: getAppUrl(),
        });
        return reply.send(endpoint);
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.post("/:id/events/:eventSlug/extra-messages", async (request, reply) => {
      try {
        const { id, eventSlug } = eventParamsSchema.parse(request.params);
        const body = createExtraMessageBodySchema.parse(request.body);
        return reply.status(201).send(await service.createEventExtraMessage({ id, eventSlug, body: body.body, delaySeconds: body.delaySeconds, enabled: body.enabled, appUrl: getAppUrl() }));
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.patch("/:id/events/:eventSlug/extra-messages/:messageId", async (request, reply) => {
      try {
        const { id, eventSlug, messageId } = extraMessageParamsSchema.parse(request.params);
        const body = updateExtraMessageBodySchema.parse(request.body);
        return reply.send(await service.updateEventExtraMessage({ id, eventSlug, messageId, ...body, appUrl: getAppUrl() }));
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });

    fastify.delete("/:id/events/:eventSlug/extra-messages/:messageId", async (request, reply) => {
      try {
        const { id, eventSlug, messageId } = extraMessageParamsSchema.parse(request.params);
        return reply.send(await service.deleteEventExtraMessage({ id, eventSlug, messageId, appUrl: getAppUrl() }));
      } catch (error) {
        return sendMappedError(reply, error);
      }
    });
  };
}

export const webhookEndpointRoutes = createWebhookEndpointRoutes();
