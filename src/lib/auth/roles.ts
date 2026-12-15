/**
 * Roles and what each one may do. Roles are set per person in Zitadel (project roles)
 * and arrive in the login token. This file is the one place that maps them to permissions.
 */

export const roles = ["owner", "admin", "agent", "viewer"] as const;
export type Role = (typeof roles)[number];

export const permissions = {
  "chat.read": ["owner", "admin", "agent", "viewer"],
  "chat.reply": ["owner", "admin", "agent"],
  "chat.start": ["owner", "admin", "agent"],
  "chat.assign": ["owner", "admin"],
  "templates.manage": ["owner", "admin"],
  "numbers.manage": ["owner", "admin"],
  "team.manage": ["owner", "admin"],
  "sso.manage": ["owner"],
  "billing.manage": ["owner"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export function can(userRoles: readonly Role[], permission: Permission): boolean {
  const allowed: readonly Role[] = permissions[permission];
  return userRoles.some((r) => allowed.includes(r));
}

const ROLES_CLAIM = "urn:zitadel:iam:org:project:roles";

/**
 * Reads our roles from Zitadel's token claims.
 * The roles claim looks like { "admin": { "<orgId>": "<org domain>" }, ... }
 * (some versions wrap it in an array). Only roles granted in the person's own
 * company (orgId) count, and unknown role names are ignored.
 */
export function rolesFromClaims(claims: Record<string, unknown>, projectId: string, orgId: string | null): Role[] {
  const raw = claims[`urn:zitadel:iam:org:project:${projectId}:roles`] ?? claims[ROLES_CLAIM];
  const entries = Array.isArray(raw) ? raw : [raw];
  const found = new Set<Role>();
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    for (const [name, orgs] of Object.entries(entry as Record<string, unknown>)) {
      if (!(roles as readonly string[]).includes(name)) continue;
      const orgIds = orgs && typeof orgs === "object" ? Object.keys(orgs) : [];
      if (orgId === null || orgIds.includes(orgId)) found.add(name as Role);
    }
  }
  return roles.filter((r) => found.has(r)); // stable order, strongest first
}
