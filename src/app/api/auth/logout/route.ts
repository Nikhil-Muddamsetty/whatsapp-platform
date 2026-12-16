import { NextResponse, type NextRequest } from "next/server";
import { authEnv } from "@/lib/env";
import { logoutUrl } from "@/lib/auth/oidc";
import { SESSION_COOKIE } from "@/lib/auth/seal";

/** Signs out here and at Zitadel. A POST, so a link on another site can't sign people out. */
export async function POST(req: NextRequest) {
  const auth = authEnv();
  const target = auth.mode === "zitadel" ? await logoutUrl() : new URL("/signed-out", req.url);
  const res = NextResponse.redirect(target, 303);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
