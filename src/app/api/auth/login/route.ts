import { NextResponse, type NextRequest } from "next/server";
import { authEnv } from "@/lib/env";
import { client, loginUrl } from "@/lib/auth/oidc";
import { LOGIN_COOKIE, LOGIN_MAX_AGE, safeReturnTo, seal } from "@/lib/auth/seal";

/** Sends the browser to Zitadel's login page. */
export async function GET(req: NextRequest) {
  const auth = authEnv();
  if (auth.mode !== "zitadel") return NextResponse.redirect(new URL("/inbox", req.url));

  const state = client.randomState();
  const verifier = client.randomPKCECodeVerifier();
  const returnTo = safeReturnTo(req.nextUrl.searchParams.get("returnTo"));

  const res = NextResponse.redirect(await loginUrl(state, verifier));
  res.cookies.set(LOGIN_COOKIE, await seal({ state, verifier, returnTo }, auth.SESSION_SECRET, LOGIN_MAX_AGE), {
    httpOnly: true,
    secure: auth.APP_URL.startsWith("https://"),
    sameSite: "lax", // must survive the redirect back from Zitadel
    path: "/api/auth",
    maxAge: LOGIN_MAX_AGE,
  });
  return res;
}
