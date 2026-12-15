import { NextResponse, type NextRequest } from "next/server";
import { authEnv } from "@/lib/env";
import { SESSION_COOKIE, unseal } from "@/lib/auth/seal";

/**
 * Login check for every page.
 * - Zitadel login (ZITADEL_ISSUER set): no valid session cookie -> sent to the Zitadel login page.
 * - Otherwise the old shared username and password (browser login box).
 * Pages and server actions also check the person's role themselves (requirePermission).
 * The webhook is NOT protected here: Meta must reach it, and it checks Meta's signature instead.
 */
export async function proxy(req: NextRequest) {
  let auth;
  try {
    auth = authEnv();
  } catch (err) {
    return new NextResponse(String((err as Error).message), { status: 500 });
  }

  if (auth.mode === "zitadel") {
    if (await unseal(req.cookies.get(SESSION_COOKIE)?.value, auth.SESSION_SECRET)) return NextResponse.next();
    if (req.method !== "GET") return new NextResponse("Your session ended. Please reload the page.", { status: 401 });
    const login = new URL("/api/auth/login", req.url);
    login.searchParams.set("returnTo", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(login);
  }

  const header = req.headers.get("authorization") ?? "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded && safeEqual(decode(encoded), `${auth.INBOX_USER}:${auth.INBOX_PASSWORD}`)) {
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
  // Everything except the webhook, the login routes, the signed-out page, Next.js internals and the favicon.
  matcher: ["/((?!api/webhook|api/auth|signed-out|_next/static|_next/image|favicon.ico).*)"],
};
