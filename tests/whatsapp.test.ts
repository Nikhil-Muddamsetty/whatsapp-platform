import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isValidSignature, messageChanges, messageText, webhookPayload } from "@/lib/whatsapp";

const secret = "test-secret";
const sign = (body: string) => "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

describe("isValidSignature", () => {
  const body = JSON.stringify({ hello: "world" });
  it("accepts a correct signature", () => expect(isValidSignature(body, sign(body), secret)).toBe(true));
  it("rejects a wrong signature", () => expect(isValidSignature(body, sign(body + "x"), secret)).toBe(false));
  it("rejects a missing header", () => expect(isValidSignature(body, null, secret)).toBe(false));
  it("rejects garbage", () => expect(isValidSignature(body, "sha256=zz", secret)).toBe(false));
});

describe("webhook parsing", () => {
  const payload = webhookPayload.parse({
    object: "whatsapp_business_account",
    entry: [
      {
        id: "WABA_ID",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: "15550000000", phone_number_id: "PNID" },
              contacts: [{ wa_id: "919876543210", profile: { name: "Asha" } }],
              messages: [{ id: "wamid.1", from: "919876543210", timestamp: "1765600000", type: "text", text: { body: "Hi" } }],
            },
          },
          { field: "account_update", value: { anything: true } },
        ],
      },
    ],
  });

  it("keeps only message changes", () => {
    const changes = messageChanges(payload);
    expect(changes).toHaveLength(1);
    expect(changes[0]!.metadata.phone_number_id).toBe("PNID");
  });

  it("reads text and non-text messages", () => {
    const m = messageChanges(payload)[0]!.messages![0]!;
    expect(messageText(m)).toBe("Hi");
    expect(messageText({ ...m, text: undefined, type: "image" })).toBe("[image message]");
  });
});
