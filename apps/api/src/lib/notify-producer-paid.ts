import { eq } from "drizzle-orm";
import { lots, settlements, users, type Database } from "@alpacto/database";
import { config } from "../config.js";

/**
 * Best-effort payout notice to n8n (which relays it to the producer's Telegram).
 * Never throws: a notification failure must not affect settlement.
 */
export async function notifyProducerPaid(
  db: Database,
  opts: {
    settlementId: string;
    txHash?: string | null;
    isSimulation?: boolean;
    onLog?: (msg: string) => void;
  },
): Promise<void> {
  const { n8nPayoutWebhookUrl, n8nWebhookSecret } = config.notifications;
  if (!n8nPayoutWebhookUrl) return;
  const log = opts.onLog ?? (() => {});

  try {
    const [settlement] = await db
      .select()
      .from(settlements)
      .where(eq(settlements.id, opts.settlementId))
      .limit(1);
    if (!settlement) return;

    const [lot] = await db.select().from(lots).where(eq(lots.id, settlement.lotId)).limit(1);
    if (!lot) return;

    const [producer] = await db.select().from(users).where(eq(users.id, lot.producerId)).limit(1);
    if (!producer?.telegramChatId) return;

    const res = await fetch(n8nPayoutWebhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(n8nWebhookSecret ? { "x-alpacto-secret": n8nWebhookSecret } : {}),
      },
      body: JSON.stringify({
        event: "producer_paid",
        settlementId: settlement.id,
        lotId: lot.id,
        lotRef: lot.id.slice(0, 8),
        producerName: producer.name,
        telegramChatId: producer.telegramChatId,
        netPenMinor: settlement.netPenMinor.toString(),
        producerUsdcUnits: settlement.producerUsdcUnits.toString(),
        txHash: opts.txHash ?? null,
        isSimulation: opts.isSimulation ?? false,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) log(`producer-paid notify: n8n responded ${res.status}`);
  } catch (err) {
    log(`producer-paid notify failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}
