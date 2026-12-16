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

/** "our email pay@x.com or our phone number (202) 555-0147" */
function recipientWords(r: GuideRecipient, phoneNoun = "phone number"): string {
  const parts = [
    r.email ? `our email ${r.email}` : null,
    r.phone ? `our ${phoneNoun} ${r.phone}` : null,
  ].filter(Boolean);
  return parts.join(" or ");
}

/** The written steps. The pictures follow the same order. */
export function guideSteps(method: GuideMethod, r: GuideRecipient): string[] {
  switch (method) {
    case "apple-pay":
      return [
        "Open the Messages app on your iPhone.",
        "Tap the new message icon in the top-right corner.",
        `In the To: field, enter ${recipientWords(r)}.`,
        "Select the matching recipient from the suggestions.",
        "Tap the + icon beside the message field.",
        "Select Apple Cash.",
        "Enter your order total as the amount.",
        "Tap Send and confirm with Face ID.",
      ];
    case "chime":
      return [
        "Open the Chime app.",
        "Select Pay Anyone.",
        "Choose the option to add a new recipient.",
        `Enter ${recipientWords(r)}.`,
        "Select the recipient.",
        "Enter your order total as the amount.",
        "Review the payment details.",
        "Tap Pay to confirm.",
      ];
    case "zelle":
      return [
        "Open your bank's mobile app.",
        "Select Zelle under Payments.",
        "Tap Send Money.",
        "Select Add a new recipient.",
        `Enter ${recipientWords(r, "U.S. phone number")}.`,
        "Confirm the recipient's name.",
        "Enter your order total as the amount.",
        "Review the details and tap Send.",
      ];
  }
}

/** The chat message itself: a title, the numbered steps, and what to do after. */
export function guideMessage(method: GuideMethod, r: GuideRecipient): string {
  const steps = guideSteps(method, r).map((s, i) => `${i + 1}. ${s}`);
  return [
    `How to pay with ${guideLabel(method)}`,
    "",
    ...steps,
    "",
    "Check the recipient before you confirm. Once it's sent, reply here with a screenshot of the confirmation and we'll get your order moving.",
  ].join("\n");
}

/* Stored on the guide picture's message so every chat surface can show it
   whole and large instead of cropping it like a snapshot. No schema change:
   an IMAGE message otherwise never carries a file name. */
export const PAYMENT_GUIDE_FILE_NAME = "payment-guide.jpg";
