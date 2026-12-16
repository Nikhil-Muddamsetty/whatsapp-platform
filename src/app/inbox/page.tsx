import { asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { sendTemplateAction, sendTextAction, startChatAction } from "./actions";
import { AutoRefresh } from "./auto-refresh";

export const dynamic = "force-dynamic";

const { conversations, messages } = schema;
const ticks = { received: "", pending: "🕓", sent: "✓", delivered: "✓✓", read: "✓✓ read", failed: "⚠ failed" };

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ c?: string; error?: string }> }) {
  const session = await requirePermission("chat.read");
  const canReply = can(session.roles, "chat.reply");
  const canStart = can(session.roles, "chat.start");
  const { c, error } = await searchParams;

  const list = await db.query.conversations.findMany({
    with: { contact: true },
    orderBy: desc(conversations.lastMessageAt),
    limit: 100,
  });
  const selected = list.find((x) => x.id === c);

  let thread: (typeof messages.$inferSelect)[] = [];
  if (selected) {
    thread = await db.query.messages.findMany({
      where: eq(messages.conversationId, selected.id),
      orderBy: asc(messages.createdAt),
      limit: 500,
    });
    if (selected.unreadCount > 0) {
      await db.update(conversations).set({ unreadCount: 0 }).where(eq(conversations.id, selected.id));
    }
  }

  return (
    <main className="inbox">
      <AutoRefresh />
      <aside className="list">
        <h1>Inbox</h1>
        <div className="who">
          <span className="muted">
            {session.name ?? session.email}
            {session.orgName && ` · ${session.orgName}`} · {session.roles.join(", ")}
          </span>
          {session.userId !== "shared-login" && (
            <form action="/api/auth/logout" method="post">
              <button>Sign out</button>
            </form>
          )}
        </div>
        {canStart && (
          <details className="new-chat">
            <summary>+ New chat</summary>
            <form action={startChatAction}>
              <input name="phone" placeholder="Phone with country code, e.g. 919876543210" required />
              <input name="name" placeholder="Template name" defaultValue="hello_world" required />
              <input name="language" placeholder="Language" defaultValue="en_US" required />
              <button>Send template</button>
            </form>
          </details>
        )}
        {list.length === 0 && <p className="muted">No chats yet. Send a WhatsApp message to your test number.</p>}
        {list.map((conv) => (
          <Link key={conv.id} href={`/inbox?c=${conv.id}`} className={conv.id === c ? "item active" : "item"}>
            <strong>{conv.contact.name ?? `+${conv.contact.waId}`}</strong>
            {conv.unreadCount > 0 && conv.id !== c && <span className="badge">{conv.unreadCount}</span>}
            <small className="muted">{conv.lastMessageAt.toLocaleString("en-IN")}</small>
          </Link>
        ))}
      </aside>

      <section className="chat">
        {!selected ? (
          <p className="muted center">Pick a chat on the left.</p>
        ) : (
          <>
            <header>
              <strong>{selected.contact.name ?? "Unknown"}</strong>{" "}
              <span className="muted">+{selected.contact.waId}</span>
            </header>
            <div className="messages">
              {thread.map((m) => (
                <div key={m.id} className={`bubble ${m.direction}`}>
                  <div>{m.body}</div>
                  <small className="muted">
                    {m.createdAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}{" "}
                    {m.direction === "out" && ticks[m.status]}
                    {m.error && <span title={m.error}> ({m.error})</span>}
                  </small>
                </div>
              ))}
            </div>
            {error && <p className="error">{error}</p>}
            {canReply && (
              <>
                <form action={sendTextAction} className="composer">
                  <input type="hidden" name="conversationId" value={selected.id} />
                  <input name="body" placeholder="Type a reply" autoComplete="off" required />
                  <button>Send</button>
                </form>
                <form action={sendTemplateAction} className="composer template">
                  <input type="hidden" name="conversationId" value={selected.id} />
                  <input name="name" placeholder="Template name" defaultValue="hello_world" required />
                  <input name="language" defaultValue="en_US" required />
                  <button>Send template</button>
                </form>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
