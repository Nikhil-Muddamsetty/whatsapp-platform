import { describe, expect, it } from "vitest";
import { can, rolesFromClaims } from "@/lib/auth/roles";
import { safeReturnTo, seal, unseal } from "@/lib/auth/seal";
import { sessionFromClaims } from "@/lib/auth/oidc";

const ROLES = "urn:zitadel:iam:org:project:roles";

describe("rolesFromClaims", () => {
  it("reads roles granted in the person's own company", () => {
    const claims = { [ROLES]: { admin: { org1: "acme.example" }, agent: { org1: "acme.example" } } };
    expect(rolesFromClaims(claims, "p1", "org1")).toEqual(["admin", "agent"]);
  });

  it("ignores roles granted in another company", () => {
    const claims = { [ROLES]: { owner: { org2: "other.example" }, viewer: { org1: "acme.example" } } };
    expect(rolesFromClaims(claims, "p1", "org1")).toEqual(["viewer"]);
  });

  it("ignores unknown role names and odd shapes", () => {
    expect(rolesFromClaims({ [ROLES]: { superuser: { org1: "x" } } }, "p1", "org1")).toEqual([]);
    expect(rolesFromClaims({ [ROLES]: "admin" }, "p1", "org1")).toEqual([]);
    expect(rolesFromClaims({}, "p1", "org1")).toEqual([]);
  });

  it("accepts the array form and the project-specific claim", () => {
    expect(rolesFromClaims({ [ROLES]: [{ agent: { org1: "x" } }] }, "p1", "org1")).toEqual(["agent"]);
    expect(rolesFromClaims({ "urn:zitadel:iam:org:project:p1:roles": { owner: { org1: "x" } } }, "p1", "org1")).toEqual([
      "owner",
    ]);
  });
});

describe("permissions", () => {
  it("lets agents reply but not manage templates", () => {
    expect(can(["agent"], "chat.reply")).toBe(true);
    expect(can(["agent"], "templates.manage")).toBe(false);
  });
  it("keeps viewers read-only", () => {
    expect(can(["viewer"], "chat.read")).toBe(true);
    expect(can(["viewer"], "chat.reply")).toBe(false);
  });
  it("gives no access without a role", () => expect(can([], "chat.read")).toBe(false));
  it("keeps SSO and billing for owners", () => {
    expect(can(["admin"], "sso.manage")).toBe(false);
    expect(can(["owner"], "billing.manage")).toBe(true);
  });
});

describe("sessionFromClaims", () => {
  it("builds a session from Zitadel's ID token claims", () => {
    const session = sessionFromClaims(
      {
        sub: "u1",
        name: "Asha",
        email: "asha@acme.example",
        "urn:zitadel:iam:user:resourceowner:id": "org1",
        "urn:zitadel:iam:user:resourceowner:name": "Acme",
        [ROLES]: { agent: { org1: "acme.example" } },
      },
      "p1",
    );
    expect(session).toEqual({
      userId: "u1",
      orgId: "org1",
      orgName: "Acme",
      name: "Asha",
      email: "asha@acme.example",
      roles: ["agent"],
    });
  });
});

describe("sealed cookies", () => {
  const secret = "a".repeat(32);
  it("round-trips data", async () => {
    const token = await seal({ hello: "world" }, secret, 60);
    expect((await unseal(token, secret))?.hello).toBe("world");
  });
  it("rejects a wrong secret or a tampered cookie", async () => {
    const token = await seal({ hello: "world" }, secret, 60);
    expect(await unseal(token, "b".repeat(32))).toBeNull();
    expect(await unseal(token.slice(0, -2) + "xx", secret)).toBeNull();
    expect(await unseal(undefined, secret)).toBeNull();
  });
  it("rejects an expired cookie", async () => {
    const token = await seal({ hello: "world" }, secret, -10);
    expect(await unseal(token, secret)).toBeNull();
  });
});

describe("safeReturnTo", () => {
  it("allows pages on our own site", () => expect(safeReturnTo("/inbox?c=1")).toBe("/inbox?c=1"));
  it("blocks other websites", () => {
    expect(safeReturnTo("https://evil.example")).toBe("/inbox");
    expect(safeReturnTo("//evil.example")).toBe("/inbox");
    expect(safeReturnTo("/\\evil.example")).toBe("/inbox");
    expect(safeReturnTo(null)).toBe("/inbox");
  });
});
