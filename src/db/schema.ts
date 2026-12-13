import { relations } from "drizzle-orm";
import { index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const direction = pgEnum("direction", ["in", "out"]);
// Delivery status of a message, as reported by WhatsApp.
export const messageStatus = pgEnum("message_status", [
  "received", // incoming message
  "pending", // we are sending it
  "sent",
  "delivered",
  "read",
  "failed",
]);

// A person who messaged us (or whom we messaged). waId = their WhatsApp number.
export const contacts = pgTable("contacts", {
  id: uuid().primaryKey().defaultRandom(),
  waId: text().notNull().unique(),
  name: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

// One chat thread per contact per business phone number.
export const conversations = pgTable(
  "conversations",
  {
    id: uuid().primaryKey().defaultRandom(),
    contactId: uuid()
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    phoneNumberId: text().notNull(),
    lastMessageAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    // Last time the customer wrote. WhatsApp only allows free-form replies within 24h of this.
    lastInboundAt: timestamp({ withTimezone: true }),
    unreadCount: integer().notNull().default(0),
  },
  (t) => [index().on(t.lastMessageAt), uniqueIndex().on(t.contactId, t.phoneNumberId)],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid().primaryKey().defaultRandom(),
    conversationId: uuid()
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    // WhatsApp's own id ("wamid..."). Unique, so a repeated webhook can't create duplicates.
    waMessageId: text().unique(),
    direction: direction().notNull(),
    type: text().notNull(), // text, template, image, ...
    body: text(),
    status: messageStatus().notNull(),
    error: text(),
    raw: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.conversationId, t.createdAt)],
);

export const contactsRelations = relations(contacts, ({ many }) => ({ conversations: many(conversations) }));
export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  contact: one(contacts, { fields: [conversations.contactId], references: [contacts.id] }),
  messages: many(messages),
}));
export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
}));
