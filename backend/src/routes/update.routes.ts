import { FastifyInstance, FastifyReply } from "fastify";
import { verifyJwt } from "../security/middlewares";
import { GITHUB_REPO, getUpdateStatusPayload } from "../services/update.service";
import { safeErrorMessage, safeLogError } from "../utils/redaction";

async function updateRoutes(fastify: FastifyInstance) {
  fastify.get(
    "/update/status",
    { preHandler: [verifyJwt], config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (_req, reply: FastifyReply) => {
      try {
        const { currentVersion, latestVersion, hasUpdate, releaseUrl, changelog } = await getUpdateStatusPayload();
        return reply.send({ currentVersion, latestVersion, hasUpdate, releaseUrl, changelog, githubRepo: GITHUB_REPO });
      } catch (error) {
        const message = safeErrorMessage(error, "Erro desconhecido");
        fastify.log.error({ err: safeLogError(error) }, "Erro ao verificar update");
        return reply.status(500).send({ error: message });
      }
    }
  );
}

export default updateRoutes;
