import Fastify from "fastify";
import cors from "@fastify/cors";
import { ZodError } from "zod";
import { checkDbHealth, createDb } from "@alpacto/database";
import { config } from "./config.js";
import { isApiError } from "./lib/errors.js";
import { ensureBucket } from "./lib/s3.js";
import { authPlugin } from "./plugins/auth.js";
import { createQueues, startWorkers } from "./jobs/queues.js";
import { registerAdminRoutes } from "./modules/admin/routes.js";
import { registerAuthRoutes } from "./modules/auth/routes.js";
import { registerCampaignRoutes } from "./modules/campaigns/routes.js";
import { registerOrganizationRoutes } from "./modules/organizations/routes.js";
import { registerOrderRoutes } from "./modules/orders/routes.js";
import { registerLotRoutes } from "./modules/lots/routes.js";
import { registerEvidenceRoutes } from "./modules/evidence/routes.js";
import {
  registerFundingRoutes,
  registerStripeWebhookRoutes,
} from "./modules/funding/routes.js";
import { registerAuditRoutes } from "./modules/audits/routes.js";
import { registerSettlementRoutes } from "./modules/settlements/routes.js";
import { registerPricingRoutes } from "./modules/pricing/routes.js";
import { registerProducerRoutes } from "./modules/producer/routes.js";
import { registerLotDisputeRoutes } from "./modules/disputes/routes.js";
import { registerAyniGuideChatRoutes } from "./modules/ayni/guide-chat.js";
import { registerAyniProducerChatRoutes } from "./modules/ayni/producer-chat.js";
import { registerAyniAssociationChatRoutes } from "./modules/ayni/association-chat.js";
import { registerAyniBuyerChatRoutes } from "./modules/ayni/buyer-chat.js";
import { registerUserRoutes } from "./modules/users/routes.js";
import { registerNotificationRoutes } from "./modules/notifications/routes.js";

export type AppDeps = {
  startWorkers?: boolean;
  ensureS3?: boolean;
};

export async function buildApp(deps: AppDeps = {}) {
  const app = Fastify({
    logger: true,
    // Evidence uploads go browser → API as base64 JSON (~10 MiB file → ~14 MiB payload).
    bodyLimit: 15 * 1024 * 1024,
  });
  await app.register(cors, { origin: true });

  const { db, pool } = createDb(config.databaseUrl);
  const authenticate = authPlugin(db);
  const queues = createQueues();

  if (deps.startWorkers !== false) {
    startWorkers((msg) => app.log.info(msg));
  }
  if (deps.ensureS3 !== false) {
    await ensureBucket().catch((err) => app.log.warn({ err }, "S3 bucket check failed"));
  }

  app.get("/health", async () => ({ status: "ok", service: "alpacto-api" }));

  app.get("/health/ready", async (_req, reply) => {
    const dbOk = await checkDbHealth(pool);
    if (!dbOk) {
      return reply.code(503).send({ status: "degraded", database: false });
    }
    return { status: "ready", database: true };
  });

  await registerAuthRoutes(app, db, authenticate);
  await registerAdminRoutes(app, db, authenticate);
  await registerUserRoutes(app, db, authenticate);
  await registerProducerRoutes(app, db, authenticate);
  await registerAyniGuideChatRoutes(app, db, authenticate);
  await registerAyniProducerChatRoutes(app, db, authenticate);
  await registerAyniAssociationChatRoutes(app, db, authenticate);
  await registerAyniBuyerChatRoutes(app, db, authenticate);
  await registerCampaignRoutes(app, db, authenticate);
  await registerOrganizationRoutes(app, db, authenticate);
  await registerPricingRoutes(app, db, authenticate);
  await registerOrderRoutes(app, db, authenticate);
  await registerFundingRoutes(app, db, authenticate, queues);
  await registerStripeWebhookRoutes(app, db, queues);
  await registerLotRoutes(app, db, authenticate);
  await registerLotDisputeRoutes(app, db, authenticate);
  await registerAuditRoutes(app, db, authenticate, queues);
  await registerSettlementRoutes(app, db, authenticate);
  await registerEvidenceRoutes(app, db, authenticate, queues);
  await registerNotificationRoutes(app, authenticate);

  app.setErrorHandler((error, _request, reply) => {
    if (isApiError(error)) {
      return reply.code(error.statusCode).send({
        error: error.message,
        code: error.code,
      });
    }
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: "Validation failed", details: error.flatten() });
    }
    app.log.error(error);
    return reply.code(500).send({ error: "Internal server error" });
  });

  app.addHook("onClose", async () => {
    await pool.end();
  });

  return { app, db, pool, queues };
}
