// The background worker: takes webhook events off the queue and saves them.
// Run it with: npm run worker
// Run more copies of it if you ever need to handle more traffic.
import { processWebhook } from "@/lib/process-webhook";
import { getBoss, WEBHOOK_QUEUE } from "@/lib/queue";
import type { WebhookPayload } from "@/lib/whatsapp";

const boss = await getBoss();

await boss.work<WebhookPayload>(WEBHOOK_QUEUE, { batchSize: 10 }, async (jobs) => {
  for (const job of jobs) await processWebhook(job.data);
});

console.log(`[worker] listening on queue "${WEBHOOK_QUEUE}"`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    console.log("[worker] stopping...");
    await boss.stop({ graceful: true });
    process.exit(0);
  });
}
