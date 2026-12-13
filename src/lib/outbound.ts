import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { env } from "./env";
import { sendTemplate, sendText, type SendResult } from "./whatsapp";

const { contacts, conversations, messages } = schema;
const DAY_MS = 24 * 60 * 60 * 1000;

export type Outgoing = { kind: "text"; body: string } | { kind: "template"; name: string; language: string };

/** Find or create the chat with a phone number (digits only, with country code, e.g. 919876543210). */
export async function conversationFor(waId: string) {
  const phoneNumberId = env().WHATSAPP_PHONE_NUMBER_ID;
  const [contact] = await db
    .insert(contacts)
    .values({ waId })
    .onConflictDoUpdate({ target: contacts.waId, set: { waId } })
    .returning();
  const [conversation] = await db
    .insert(conversations)
    .values({ contactId: contact!.id, phoneNumberId })
    .onConflictDoUpdate({ target: [conversations.contactId, conversations.phoneNumberId], set: { phoneNumberId } })
    .returning();
  return conversation!;
}

/** Sends a message and saves it. Returns an error text, or null when it worked. */
export async function sendAndStore(conversationId: string, msg: Outgoing): Promise<string | null> {
  const conversation = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
    with: { contact: true },
  });
  if (!conversation) return "Conversation not found.";

  // WhatsApp rule: free text only within 24 hours of the customer's last message.
  if (msg.kind === "text") {
    const last = conversation.lastInboundAt?.getTime() ?? 0;
    if (Date.now() - last > DAY_MS) {
      return "The customer hasn't written in the last 24 hours, so WhatsApp only allows a template message.";
    }
  }

  const to = conversation.contact.waId;
  const result: SendResult =
    msg.kind === "text" ? await sendText(to, msg.body) : await sendTemplate(to, msg.name, msg.language);

  const now = new Date();
  await db.insert(messages).values({
    conversationId,
    waMessageId: result.ok ? result.waMessageId : null,
    direction: "out",
    type: msg.kind,
    body: msg.kind === "text" ? msg.body : `[template: ${msg.name}]`,
    status: result.ok ? "pending" : "failed",
    error: result.ok ? null : result.error,
    createdAt: now,
  });
  await db.update(conversations).set({ lastMessageAt: now }).where(eq(conversations.id, conversationId));

  return result.ok ? null : result.error;
}
