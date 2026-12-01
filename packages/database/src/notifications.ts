/**
 * Optional, fire-and-forget notifications to n8n (Telegram).
 *
 * Safety rules:
 * - Disabled unless N8N_WEBHOOK_BASE_URL and N8N_WEBHOOK_SECRET are set.
 * - Never throws and is never awaited by business logic.
 * - Only reads from the database (no schema changes, no writes).
 */
import { and, desc, eq } from "drizzle-orm";
import type { Database } from "./index.js";
import {
  inspections,
  lots,
  orders,
  organizationMembers,
  settlements,
  users,
} from "./schema/index.js";

const TIMEOUT_MS = 4_000;

export function isN8nEnabled(): boolean {
  return Boolean(
    process.env["N8N_WEBHOOK_BASE_URL"]?.trim() &&
      process.env["N8N_WEBHOOK_SECRET"]?.trim(),
  );
}

/** POST a JSON payload to an n8n webhook. Throws on failure. */
export async function postN8nWebhook(path: string, payload: unknown): Promise<void> {
  if (!isN8nEnabled()) throw new Error("n8n webhook is not configured");
  const base = process.env["N8N_WEBHOOK_BASE_URL"]!.trim().replace(/\/+$/, "");
  const res = await fetch(`${base}/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Alpacto-Secret": process.env["N8N_WEBHOOK_SECRET"]!.trim(),
    },
    body: JSON.stringify(payload, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`n8n webhook ${path} responded ${res.status}`);
}

export type NotificationEvent =
  | { type: "order.funded"; orderId: string }
  | { type: "order.funding_failed"; orderId: string; intentId: string }
  | { type: "audit.failed"; lotId: string; auditRunId: string }
  | { type: "lot.registered" | "lot.confirmed"; lotId: string }
  | { type: "lot.declined"; lotId: string; reason?: string }
  | { type: "inspection.submitted"; lotId: string; version: number }
  | { type: "audit.completed"; lotId: string; version: number; resultCode: string }
  | { type: "reweigh.requested"; lotId: string; requestId: string; reason?: string }
  | { type: "settlement.completed"; lotId: string };

async function userIdsByRole(db: Database, role: string): Promise<string[]> {
  const rows = await db.select({ id: users.id }).from(users).where(eq(users.role, role));
  return rows.map((r) => r.id);
}

async function buildPayload(db: Database, event: NotificationEvent) {
  const lot =
    "lotId" in event
      ? (await db.select().from(lots).where(eq(lots.id, event.lotId)).limit(1))[0]
      : undefined;
  const orderId = "orderId" in event ? event.orderId : lot?.orderId;
  if (!orderId) throw new Error("order not found for notification");
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) throw new Error("order not found for notification");

  const members = await db
    .select({ id: users.id })
    .from(organizationMembers)
    .innerJoin(users, eq(users.id, organizationMembers.userId))
    .where(
      and(
        eq(organizationMembers.organizationId, order.associationId),
        eq(users.role, "association"),
      ),
    );

  const [inspection] = lot
    ? await db
        .select()
        .from(inspections)
        .where(eq(inspections.lotId, lot.id))
        .orderBy(desc(inspections.version))
        .limit(1)
    : [];

  const participants = {
    producerId: lot?.producerId,
    buyerId: order.buyerId,
    associationIds: members.map((m) => m.id),
    // Before the first inspection no inspector is assigned: notify all of them.
    inspectorIds: inspection
      ? [inspection.inspectorId]
      : await userIdsByRole(db, "inspector"),
    adminIds: await userIdsByRole(db, "admin"),
  };

  const data: Record<string, string | undefined> = {
    orderRef: order.externalRef ?? order.id.slice(0, 8),
    lotRef: lot?.id.slice(0, 8),
    weightGrams: inspection?.weightGrams.toString(),
    category: inspection?.categoryCode,
  };

  let key: string = "lotId" in event ? event.lotId : order.id;

  switch (event.type) {
    case "order.funded":
      data["amountUsdcUnits"] = order.fundedUsdcUnits.toString();
      break;
    case "order.funding_failed":
      key = event.intentId;
      break;
    case "audit.failed":
      key = event.auditRunId;
      break;
    case "lot.declined":
      data["reason"] = event.reason;
      break;
    case "inspection.submitted":
      key = `${event.lotId}:v${event.version}`;
      break;
    case "audit.completed":
      key = `${event.lotId}:v${event.version}`;
      data["resultCode"] = event.resultCode;
      break;
    case "reweigh.requested":
      key = event.requestId;
      data["reason"] = event.reason;
      break;
    case "settlement.completed": {
      const [settlement] = await db
        .select()
        .from(settlements)
        .where(eq(settlements.lotId, event.lotId))
        .orderBy(desc(settlements.acceptedAt))
        .limit(1);
      if (!settlement) throw new Error("settlement not found for notification");
      key = settlement.id;
      data["netPenMinor"] = settlement.netPenMinor.toString();
      data["producerUsdcUnits"] = settlement.producerUsdcUnits.toString();
      break;
    }
  }

  return {
    eventId: `${event.type}:${key}`,
    type: event.type,
    occurredAt: new Date().toISOString(),
    participants,
    data,
  };
}

/** Send a domain event to n8n without blocking or failing the caller. */
export function notifyEvent(db: Database, event: NotificationEvent): void {
  if (!isN8nEnabled()) return;
  void (async () => {
    try {
      await postN8nWebhook("alpacto-events", await buildPayload(db, event));
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.warn(`[notifications] ${event.type} not delivered: ${reason}`);
    }
  })();
}
