import * as client from "openid-client";
import { authEnv } from "../env";
import { rolesFromClaims } from "./roles";
import type { Session } from "./seal";

/** Talks to Zitadel with standard OpenID Connect, so any OIDC provider would work the same way. */

let cached: Promise<client.Configuration> | undefined;

function zitadel() {
  const auth = authEnv();
  if (auth.mode !== "zitadel") throw new Error("Zitadel login is not configured (set ZITADEL_ISSUER).");
  return auth;
}

export function oidcConfig(): Promise<client.Configuration> {
  const auth = zitadel();
  cached ??= client.discovery(new URL(auth.ZITADEL_ISSUER), auth.ZITADEL_CLIENT_ID, auth.ZITADEL_CLIENT_SECRET).catch(
    (err) => {
      cached = undefined; // try again next time instead of caching the failure
      throw err;
    },
  );
  return cached;
}

export const callbackUrl = () => `${zitadel().APP_URL}/api/auth/callback`;

export function scopes(projectId: string): string {
  return [
    "openid",
    "profile",
    "email",
    `urn:zitadel:iam:org:project:id:${projectId}:aud`, // token is meant for our project
    "urn:zitadel:iam:org:projects:roles", // include the person's roles
    "urn:zitadel:iam:user:resourceowner", // include the person's company (organization)
  ].join(" ");
}

export async function loginUrl(state: string, verifier: string): Promise<URL> {
  const config = await oidcConfig();
  return client.buildAuthorizationUrl(config, {
    redirect_uri: callbackUrl(),
    scope: scopes(zitadel().ZITADEL_PROJECT_ID),
    code_challenge: await client.calculatePKCECodeChallenge(verifier),
    code_challenge_method: "S256",
    state,
  });
}

/** Turns the claims of a verified ID token into our session. */
export function sessionFromClaims(claims: Record<string, unknown>, projectId: string): Session {
  const str = (k: string) => (typeof claims[k] === "string" ? (claims[k] as string) : null);
  const orgId = str("urn:zitadel:iam:user:resourceowner:id");
  return {
    userId: String(claims.sub),
    orgId,
    orgName: str("urn:zitadel:iam:user:resourceowner:name"),
    name: str("name") ?? str("preferred_username"),
    email: str("email"),
    roles: rolesFromClaims(claims, projectId, orgId),
  };
}

/** Swaps the code from Zitadel for tokens, checks them, and returns the session. */
export async function finishLogin(currentUrl: URL, state: string, verifier: string): Promise<Session> {
  const config = await oidcConfig();
  const tokens = await client.authorizationCodeGrant(config, currentUrl, {
    pkceCodeVerifier: verifier,
    expectedState: state,
  });
  const claims = tokens.claims();
  if (!claims) throw new Error("Zitadel did not return an ID token.");
  return sessionFromClaims(claims as Record<string, unknown>, zitadel().ZITADEL_PROJECT_ID);
}

export async function logoutUrl(): Promise<URL> {
  const config = await oidcConfig();
  return client.buildEndSessionUrl(config, { post_logout_redirect_uri: `${zitadel().APP_URL}/signed-out` });
}

export { client };
