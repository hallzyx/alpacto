import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { isN8nEnabled, postN8nWebhook } from "@alpacto/database";
import type { AuthUser } from "../../plugins/auth.js";
import { ApiError } from "../../lib/errors.js";

const LINK_CODE_TTL_MS = 15 * 60 * 1000;

function botUsername(): string {
  return process.env["TELEGRAM_BOT_USERNAME"]?.trim().replace(/^@/, "") ?? "";
}

/** Telegram linking. Codes live in n8n, so the app database is not modified. */
export async function registerNotificationRoutes(
  app: FastifyInstance,
  authenticate: (req: unknown, reply: unknown) => Promise<void>,
) {
  app.get("/notifications/telegram", { preHandler: authenticate }, async () => ({
    enabled: isN8nEnabled() && Boolean(botUsername()),
  }));

  app.post("/notifications/telegram/link", { preHandler: authenticate }, async (request) => {
    const user = request.user as AuthUser;
    const bot = botUsername();
    if (!isN8nEnabled() || !bot) {
      throw new ApiError(503, "Los avisos por Telegram no están configurados");
    }

    const linkCode = randomBytes(16).toString("hex").toUpperCase();
    const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS).toISOString();
    try {
      await postN8nWebhook("alpacto-link-code", {
        userId: user.id,
        email: user.email,
        displayName: user.name,
        role: user.role,
        linkCode,
        linkCodeExpiresAt: expiresAt,
      });
    } catch (err) {
      request.log.warn({ err }, "telegram link code not registered");
      throw new ApiError(502, "No se pudo conectar con Telegram ahora. Inténtalo más tarde.");
    }

    return { url: `https://t.me/${bot}?start=${linkCode}`, expiresAt };
  });
}
