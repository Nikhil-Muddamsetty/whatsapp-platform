import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { messageChanges, messageText, type ChangeValue, type WebhookPayload } from "./whatsapp";

const { contacts, conversations, messages } = schema;

/**
 * Handles one webhook from Meta: saves new incoming messages and updates
 * delivery ticks (sent / delivered / read / failed) on messages we sent.
 * Safe to run twice for the same webhook (Meta sometimes retries).
 */
export async function processWebhook(payload: WebhookPayload): Promise<void> {
  for (const change of messageChanges(payload)) {
    await saveInboundMessages(change);
    await applyStatuses(change);
  }
}

async function saveInboundMessages(change: ChangeValue) {
  const phoneNumberId = change.metadata.phone_number_id;
  for (const m of change.messages ?? []) {
    const name = change.contacts?.find((c) => c.wa_id === m.from)?.profile?.name ?? null;
    const sentAt = new Date(Number(m.timestamp) * 1000);

    await db.transaction(async (tx) => {
      const [contact] = await tx
        .insert(contacts)
        .values({ waId: m.from, name })
        .onConflictDoUpdate({ target: contacts.waId, set: { name: sql`coalesce(${name}::text, ${contacts.name})` } })
        .returning();

      const [conversation] = await tx
        .insert(conversations)
        .values({ contactId: contact!.id, phoneNumberId, lastMessageAt: sentAt, lastInboundAt: sentAt })
        .onConflictDoUpdate({ target: [conversations.contactId, conversations.phoneNumberId], set: { phoneNumberId } })
        .returning();

      const inserted = await tx
        .insert(messages)
        .values({
          conversationId: conversation!.id,
          waMessageId: m.id,
          direction: "in",
          type: m.type,
          body: messageText(m),
          status: "received",
          raw: m,
          createdAt: sentAt,
        })
        .onConflictDoNothing({ target: messages.waMessageId })
        .returning({ id: messages.id });

      if (inserted.length > 0) {
        await tx
          .update(conversations)
          .set({
            lastMessageAt: sql`greatest(${conversations.lastMessageAt}, ${sentAt.toISOString()}::timestamptz)`,
            lastInboundAt: sql`greatest(${conversations.lastInboundAt}, ${sentAt.toISOString()}::timestamptz)`,
            unreadCount: sql`${conversations.unreadCount} + 1`,
          })
          .where(eq(conversations.id, conversation!.id));
      }
    });
  }
}

// Ticks only move forward: a late "delivered" must not overwrite "read".
const rank = { pending: 0, sent: 1, delivered: 2, read: 3, failed: 4, received: 0 } as const;

async function applyStatuses(change: ChangeValue) {
  for (const s of change.statuses ?? []) {
    const lowerStatuses = (Object.keys(rank) as (keyof typeof rank)[]).filter((k) => rank[k] < rank[s.status]);
    await db
      .update(messages)
      .set({ status: s.status, error: s.errors?.map((e) => `${e.code}: ${e.title}`).join("; ") ?? null })
      .where(
        and(
          eq(messages.waMessageId, s.id),
          eq(messages.direction, "out"),
          inArray(messages.status, lowerStatuses),
        ),
      );
  }
}
