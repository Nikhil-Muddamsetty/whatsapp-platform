import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "./env";

// ---------- Webhook security ----------

/**
 * Meta signs every webhook with your App Secret (header "X-Hub-Signature-256").
 * We recompute the signature and compare. If it doesn't match, the request is fake.
 */
export function isValidSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const given = header.slice("sha256=".length);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(given, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---------- Webhook payload shape (only the parts we use) ----------

const inboundMessage = z
  .object({
    id: z.string(),
    from: z.string(),
    timestamp: z.string(),
    type: z.string(),
    text: z.object({ body: z.string() }).optional(),
    button: z.object({ text: z.string() }).optional(),
    interactive: z.record(z.string(), z.unknown()).optional(),
  })
  .loose();

const status = z
  .object({
    id: z.string(),
    status: z.enum(["sent", "delivered", "read", "failed"]),
    recipient_id: z.string(),
    errors: z.array(z.object({ code: z.number(), title: z.string() }).loose()).optional(),
  })
  .loose();

const changeValue = z
  .object({
    metadata: z.object({ phone_number_id: z.string() }).loose(),
    contacts: z.array(z.object({ wa_id: z.string(), profile: z.object({ name: z.string() }).optional() })).optional(),
    messages: z.array(inboundMessage).optional(),
    statuses: z.array(status).optional(),
  })
  .loose();

export const webhookPayload = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(
    z.object({
      id: z.string(),
      changes: z.array(z.object({ field: z.string(), value: z.unknown() })),
    }),
  ),
});

export type WebhookPayload = z.infer<typeof webhookPayload>;
export type ChangeValue = z.infer<typeof changeValue>;
export type InboundMessage = z.infer<typeof inboundMessage>;
export type StatusUpdate = z.infer<typeof status>;

/** Pull the "messages" changes out of a webhook. Other fields are ignored for now. */
export function messageChanges(payload: WebhookPayload): ChangeValue[] {
  return payload.entry
    .flatMap((e) => e.changes)
    .filter((c) => c.field === "messages")
    .map((c) => changeValue.parse(c.value));
}

/** A readable text for any incoming message type. */
export function messageText(m: InboundMessage): string {
  if (m.text) return m.text.body;
  if (m.button) return m.button.text;
  return `[${m.type} message]`;
}

// ---------- Sending ----------

export type SendResult = { ok: true; waMessageId: string } | { ok: false; error: string };

async function send(payload: Record<string, unknown>): Promise<SendResult> {
  const { WHATSAPP_API_VERSION, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN } = env();
  let res: Response;
  try {
    res = await fetch(`https://graph.facebook.com/${WHATSAPP_API_VERSION}/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", ...payload }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    return { ok: false, error: `Could not reach WhatsApp: ${(err as Error).message}` };
  }
  const json = (await res.json().catch(() => ({}))) as {
    messages?: { id: string }[];
    error?: { message?: string };
  };
  const id = json.messages?.[0]?.id;
  if (!res.ok || !id) return { ok: false, error: json.error?.message ?? `WhatsApp API error (HTTP ${res.status})` };
  return { ok: true, waMessageId: id };
}

export function sendText(to: string, body: string) {
  return send({ to, type: "text", text: { body, preview_url: false } });
}

/** Templates are pre-approved messages. They are the only way to start a chat or reply after 24 hours. */
export function sendTemplate(to: string, name: string, languageCode = "en_US") {
  return send({ to, type: "template", template: { name, language: { code: languageCode } } });
}
