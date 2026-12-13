import { NextResponse } from "next/server";

/**
 * Placeholder for Meta "Embedded Signup" (v4).
 * Later, this is where a customer's business connects their own WhatsApp number to the platform:
 *  1. The browser runs Meta's signup popup and gets a short-lived "code".
 *  2. This route swaps the code for a business token and saves the customer's WABA id and phone number id.
 *  3. We subscribe our app to that WABA's webhooks.
 * Not needed for the POC, which uses Meta's free test number.
 */
export function POST() {
  return NextResponse.json({ error: "Embedded Signup is not built yet." }, { status: 501 });
}
