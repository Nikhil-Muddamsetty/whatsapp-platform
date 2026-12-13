import { NextResponse, type NextRequest } from "next/server";

/**
 * Simple password protection for the inbox (browser shows a login box).
 * The webhook is NOT protected here: Meta must reach it, and it checks Meta's signature instead.
 */
export function proxy(req: NextRequest) {
  const user = process.env.INBOX_USER;
  const pass = process.env.INBOX_PASSWORD;
  if (!user || !pass) return new NextResponse("Set INBOX_USER and INBOX_PASSWORD in .env", { status: 500 });

  const header = req.headers.get("authorization") ?? "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded && safeEqual(decode(encoded), `${user}:${pass}`)) {
    return NextResponse.next();
  }
  return new NextResponse("Login required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Inbox"' },
  });
}

function decode(b64: string) {
  try {
    return atob(b64);
  } catch {
    return "";
  }
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const config = {
  // Everything except the webhook, Next.js internals and the favicon.
  matcher: ["/((?!api/webhook|_next/static|_next/image|favicon.ico).*)"],
};
