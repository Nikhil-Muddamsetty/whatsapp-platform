"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { conversationFor, sendAndStore } from "@/lib/outbound";

function back(conversationId: string, error: string | null): never {
  const q = new URLSearchParams({ c: conversationId });
  if (error) q.set("error", error);
  redirect(`/inbox?${q}`);
}

const textForm = z.object({ conversationId: z.uuid(), body: z.string().trim().min(1).max(4096) });

export async function sendTextAction(form: FormData) {
  await requirePermission("chat.reply");
  const data = textForm.parse(Object.fromEntries(form));
  back(data.conversationId, await sendAndStore(data.conversationId, { kind: "text", body: data.body }));
}

const templateForm = z.object({
  conversationId: z.uuid(),
  name: z.string().trim().min(1),
  language: z.string().trim().min(2).default("en_US"),
});

export async function sendTemplateAction(form: FormData) {
  await requirePermission("chat.reply");
  const data = templateForm.parse(Object.fromEntries(form));
  back(data.conversationId, await sendAndStore(data.conversationId, { kind: "template", ...data }));
}

const newChatForm = z.object({
  // Country code + number, digits only. "+91 98765 43210" becomes "919876543210".
  phone: z
    .string()
    .transform((s) => s.replace(/\D/g, ""))
    .pipe(z.string().min(8).max(15)),
  name: z.string().trim().min(1),
  language: z.string().trim().min(2).default("en_US"),
});

export async function startChatAction(form: FormData) {
  await requirePermission("chat.start");
  const data = newChatForm.parse(Object.fromEntries(form));
  const conversation = await conversationFor(data.phone);
  back(conversation.id, await sendAndStore(conversation.id, { kind: "template", name: data.name, language: data.language }));
}
