import { z } from "zod";

// All settings are read and checked here, once. If something is missing,
// the app fails with a clear message instead of a confusing bug later.
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  WHATSAPP_ACCESS_TOKEN: z.string().min(1),
  WHATSAPP_PHONE_NUMBER_ID: z.string().min(1),
  WHATSAPP_APP_SECRET: z.string().min(1),
  WHATSAPP_VERIFY_TOKEN: z.string().min(1),
  WHATSAPP_API_VERSION: z.string().default("v26.0"),
  WEBHOOK_MODE: z.enum(["queue", "inline"]).default("queue"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Missing or invalid settings in .env: ${missing}`);
    }
    cached = parsed.data;
  }
  return cached;
}

// Login settings, read separately so the login check doesn't need the WhatsApp settings.
// With ZITADEL_ISSUER set, people sign in through Zitadel. Without it, the old shared
// username and password (INBOX_USER / INBOX_PASSWORD) still work, so nothing breaks
// before Zitadel is set up.
const authSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("zitadel"),
    ZITADEL_ISSUER: z.url(),
    ZITADEL_CLIENT_ID: z.string().min(1),
    ZITADEL_CLIENT_SECRET: z.string().min(1),
    ZITADEL_PROJECT_ID: z.string().min(1),
    APP_URL: z.url().transform((u) => u.replace(/\/+$/, "")),
    SESSION_SECRET: z.string().min(32),
  }),
  z.object({
    mode: z.literal("basic"),
    INBOX_USER: z.string().min(1),
    INBOX_PASSWORD: z.string().min(1),
  }),
]);

export type AuthEnv = z.infer<typeof authSchema>;

let cachedAuth: AuthEnv | undefined;

export function authEnv(): AuthEnv {
  if (!cachedAuth) {
    const mode = process.env.ZITADEL_ISSUER ? "zitadel" : "basic";
    const parsed = authSchema.safeParse({ ...process.env, mode });
    if (!parsed.success) {
      const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Missing or invalid login settings in .env (${mode} login): ${missing}`);
    }
    cachedAuth = parsed.data;
  }
  return cachedAuth;
}
