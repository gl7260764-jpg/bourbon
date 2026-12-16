import { formatUsPhone, isValidUsPhone, US_PHONE_ERROR } from "@/lib/phone";

/**
 * Step-by-step "how to pay" guides the operator drops into a customer's chat
 * with the Pay button, written for someone who has never sent money with that
 * app and has no saved contact for us — so every guide starts from opening the
 * app and adding a brand-new recipient.
 *
 * Pure and client-safe: the admin composer uses the labels and the validation,
 * the API route builds the message text, and payment-guide-pdf draws the
 * matching pictures from the same steps, so the words and the images cannot
 * drift apart.
 */

export type GuideMethod = "apple-pay" | "chime" | "zelle";

export const GUIDE_METHODS: { key: GuideMethod; label: string }[] = [
  { key: "apple-pay", label: "Apple Pay (Apple Cash)" },
  { key: "chime", label: "Chime" },
  { key: "zelle", label: "Zelle" },
];

export function isGuideMethod(v: unknown): v is GuideMethod {
  return GUIDE_METHODS.some((m) => m.key === v);
}

export function guideLabel(method: GuideMethod): string {
  return GUIDE_METHODS.find((m) => m.key === method)!.label;
}

/** Where the customer sends the money. At least one of the two is set. */
export interface GuideRecipient {
  email: string | null;
  /** Display form, e.g. "(202) 555-0147". */
  phone: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateRecipient(
  rawEmail: string,
  rawPhone: string,
): { ok: true; recipient: GuideRecipient } | { ok: false; error: string } {
  const email = rawEmail.trim().toLowerCase();
  const phone = rawPhone.trim();
  if (!email && !phone) {
    return { ok: false, error: "Enter the email address or the phone number they should pay — at least one." };
  }
  if (email && !EMAIL_RE.test(email)) {
    return { ok: false, error: "That email address doesn't look right." };
  }
  if (phone && !isValidUsPhone(phone)) {
    return { ok: false, error: US_PHONE_ERROR };
  }
  return {
    ok: true,
    recipient: { email: email || null, phone: phone ? formatUsPhone(phone) : null },
  };
}

/** The address block, said once at the top so the steps can stay short. */
function sendToLines(r: GuideRecipient): string[] {
  if (r.email && r.phone) return [`Send to: ${r.email}`, `or ${r.phone}`];
  return [`Send to: ${r.email ?? r.phone}`];
}

/** "the email or number above" — whichever the operator gave. */
function above(r: GuideRecipient): string {
  if (r.email && r.phone) return "the email or number above";
  return r.email ? "the email above" : "the number above";
}

/** Short name for the message and the picture's title. */
export function guideName(method: GuideMethod): string {
  return method === "apple-pay" ? "Apple Pay" : guideLabel(method);
}

/**
 * Four short steps — one per picture, in the same order. Kept short on
 * purpose: a customer skims a long list and gives up, and the picture
 * already shows where each button is.
 */
export function guideSteps(method: GuideMethod, r: GuideRecipient): string[] {
  switch (method) {
    case "apple-pay":
      return [
        "Open Messages and tap the new message icon.",
        `In To:, enter ${above(r)}.`,
        "Tap + and choose Apple Cash.",
        "Enter your order total and tap Send.",
      ];
    case "chime":
      return [
        "Open Chime and tap Pay Anyone.",
        "Tap Add a new recipient.",
        `Enter ${above(r)}.`,
        "Enter your order total and tap Pay.",
      ];
    case "zelle":
      return [
        "In your bank app, open Zelle.",
        "Tap Send Money, then Add a new recipient.",
        `Enter ${above(r)}.`,
        "Enter your order total and tap Send.",
      ];
  }
}

/** The chat message itself: who to pay, four steps, one line after. */
export function guideMessage(method: GuideMethod, r: GuideRecipient): string {
  return [
    `How to pay with ${guideName(method)}`,
    "",
    ...sendToLines(r),
    "",
    ...guideSteps(method, r).map((step, i) => `${i + 1}. ${step}`),
    "",
    "Once it's done, send us a screenshot here.",
  ].join("\n");
}

/* Stored on the guide picture's message so every chat surface can show it
   whole and large instead of cropping it like a snapshot. No schema change:
   an IMAGE message otherwise never carries a file name. */
export const PAYMENT_GUIDE_FILE_NAME = "payment-guide.jpg";
