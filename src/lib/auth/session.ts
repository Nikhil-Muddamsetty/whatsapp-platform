import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authEnv } from "../env";
import { can, type Permission } from "./roles";
import { SESSION_COOKIE, sessionData, unseal, type Session } from "./seal";

// With the old shared login (no Zitadel yet), the one shared user can do everything.
const sharedLoginUser: Session = {
  userId: "shared-login",
  orgId: null,
  orgName: null,
  name: "Shared login",
  email: null,
  roles: ["owner"],
};

/** The signed-in person, or null. */
export async function getSession(): Promise<Session | null> {
  const auth = authEnv();
  if (auth.mode === "basic") return sharedLoginUser; // src/proxy.ts already checked the password
  const raw = await unseal((await cookies()).get(SESSION_COOKIE)?.value, auth.SESSION_SECRET);
  const parsed = sessionData.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Use at the top of every page and server action. Fails closed. */
export async function requirePermission(permission: Permission): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/api/auth/login");
  if (!can(session.roles, permission)) redirect("/no-access");
  return session;
}
