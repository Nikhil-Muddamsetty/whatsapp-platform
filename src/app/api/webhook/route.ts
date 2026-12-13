import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { processWebhook } from "@/lib/process-webhook";
import { getBoss, WEBHOOK_QUEUE } from "@/lib/queue";
import { isValidSignature, webhookPayload } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/** Step 1: Meta calls this once to check the webhook URL is yours. */
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  if (p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === env().WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

/** Step 2: Meta sends every new message and delivery update here. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!isValidSignature(raw, req.headers.get("x-hub-signature-256"), env().WHATSAPP_APP_SECRET)) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return new NextResponse("Bad JSON", { status: 400 });
  }
  const parsed = webhookPayload.safeParse(json);
  if (!parsed.success) {
    // Not a WhatsApp event we understand. Say OK so Meta doesn't keep retrying.
    return NextResponse.json({ ignored: true });
  }

  if (env().WEBHOOK_MODE === "inline") {
    await processWebhook(parsed.data);
  } else {
    // Save to the queue and answer fast. The worker does the real work.
    const boss = await getBoss();
    await boss.send(WEBHOOK_QUEUE, parsed.data);
  }
  return NextResponse.json({ ok: true });
}
