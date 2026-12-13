import { PgBoss } from "pg-boss";
import { env } from "./env";

// The queue lives inside the same Postgres database (no Redis or extra service to pay for).
export const WEBHOOK_QUEUE = "whatsapp-webhook";

const globalForBoss = globalThis as unknown as { boss?: Promise<PgBoss> };

export function getBoss(): Promise<PgBoss> {
  globalForBoss.boss ??= (async () => {
    const boss = new PgBoss({ connectionString: env().DATABASE_URL, max: 3 });
    boss.on("error", (err) => console.error("[queue]", err));
    await boss.start();
    await boss.createQueue(WEBHOOK_QUEUE, { retryLimit: 5, retryBackoff: true });
    return boss;
  })();
  return globalForBoss.boss;
}
