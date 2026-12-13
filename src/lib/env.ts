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
  INBOX_USER: z.string().min(1),
  INBOX_PASSWORD: z.string().min(1),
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
