import { NextResponse, type NextRequest } from "next/server";
import { authEnv } from "@/lib/env";
import { finishLogin } from "@/lib/auth/oidc";
import { LOGIN_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE, loginData, seal, unseal } from "@/lib/auth/seal";

/** Zitadel sends the browser back here after login. */
export async function GET(req: NextRequest) {
  const auth = authEnv();
  if (auth.mode !== "zitadel") return NextResponse.redirect(new URL("/inbox", req.url));

  const pending = loginData.safeParse(await unseal(req.cookies.get(LOGIN_COOKIE)?.value, auth.SESSION_SECRET));
  if (!pending.success) return NextResponse.redirect(`${auth.APP_URL}/api/auth/login`); // expired or missing: start again

  // Build the URL from APP_URL so it matches the redirect URI registered in Zitadel exactly.
  const current = new URL(`${auth.APP_URL}/api/auth/callback${req.nextUrl.search}`);
  let session;
  try {
    session = await finishLogin(current, pending.data.state, pending.data.verifier);
  } catch (err) {
    console.error("Login failed", err);
    return new NextResponse("Login failed. Please go back and try again.", { status: 400 });
  }

  const secure = auth.APP_URL.startsWith("https://");
  const target = session.roles.length > 0 ? pending.data.returnTo : "/no-access";
  const res = NextResponse.redirect(`${auth.APP_URL}${target}`);
  res.cookies.set(SESSION_COOKIE, await seal(session, auth.SESSION_SECRET, SESSION_MAX_AGE), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  res.cookies.delete({ name: LOGIN_COOKIE, path: "/api/auth" });
  return res;
}
