import { ADD_ONS, SHIPPING_CHOICES } from "@/lib/order-pricing";

const COLORS = {
  deep: "#0C0A09",
  dark: "#1C1917",
  stone: "#44403C",
  gold: "#CA8A04",
  amber: "#D97706",
  cream: "#FAFAF9",
  border: "#E7E5E4",
  muted: "#78716C",
};

const SITE =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "https://bourbonoaklover.com";

const BRAND_NAME = "Bourbon Oak Lover";
const BRAND_TAGLINE = "Aged Kentucky Reserve";

const currency = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(n);

const escapeHtml = (raw: string) =>
  raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export interface OrderEmailItem {
  name: string;
  ageLabel?: string | null;
  quantity: number;
  unitPrice: number;
  image?: string;
}

export interface OrderEmailData {
  orderNumber: string;
  placedAt: Date;
  customer: {
    fullName: string;
    email: string;
    phone?: string;
  };
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    region: string;
    postal: string;
    country: string;
  };
  /** "Regular shipping" or "Express shipping". Optional so an email built for
   *  an order that predates the choice still renders. */
  shippingMethodLabel?: string;
  paymentMethodLabel: string;
  /** One-click sign-in URL. Falls back to the sign-in page when absent. */
  dashboardUrl?: string;
  /**
   * Account details for the chosen rail, snapshotted at order time. When
   * present the customer can pay immediately instead of waiting for a
   * follow-up. Null means the operator hasn't configured that method yet.
   */
  items: OrderEmailItem[];
  /** Each discount as its own line, summing to totals.discount. When absent,
   *  the discount is shown as one "Discount" line, as it always was. */
  discountLines?: { label: string; amount: number }[];
  /** Mystery Box, Gift Note. Never discounted, not part of the subtotal. */
  addOns?: { label: string; price: number }[];
  /** What to write on the gift card, when a Gift Note was added. */
  giftNoteMessage?: string | null;
  totals: {
    /** Bottles only. */
    subtotal: number;
    discount: number;
    shippingCost: number;
    addOns?: number;
    tax: number;
    total: number;
  };
}

const SHIPPING_LABELS: Record<string, string> = {
  standard: SHIPPING_CHOICES.standard.label,
  express: SHIPPING_CHOICES.express.label,
  overnight: "Overnight Shipping",
  "white-glove": "White-Glove Delivery",
};

const PAYMENT_LABELS: Record<string, string> = {
  card: "Credit / Debit Card",
  paypal: "PayPal",
  chime: "Chime",
  "apple-pay": "Apple Pay",
  crypto: "Cryptocurrency",
};

export function shippingLabel(id: string): string {
  return SHIPPING_LABELS[id] ?? id;
}

export function paymentLabel(id: string): string {
  return PAYMENT_LABELS[id] ?? id;
}

function header(): string {
  return `
    <tr>
      <td class="gut hdr" style="padding:26px 24px 22px;text-align:center;background:${COLORS.deep};border-bottom:2px solid ${COLORS.gold};">
        <div class="eyebrow" style="font-family:Georgia,'Times New Roman',serif;font-size:10px;letter-spacing:5px;color:${COLORS.gold};text-transform:uppercase;margin-bottom:8px;">Est. 1876</div>
        <div class="brand" style="font-family:Georgia,'Times New Roman',serif;font-size:26px;letter-spacing:4px;color:${COLORS.cream};font-weight:700;text-transform:uppercase;line-height:1.15;">${BRAND_NAME}</div>
        <div class="rule" style="width:40px;height:1px;background:${COLORS.gold};margin:12px auto 8px;"></div>
        <div class="tagline" style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:12px;color:${COLORS.gold};letter-spacing:1px;">${BRAND_TAGLINE}</div>
      </td>
    </tr>
  `;
}

function footer(): string {
  return `
    <tr>
      <td class="gut" style="padding:28px 32px;text-align:center;background:${COLORS.dark};color:${COLORS.cream};">
        <div style="font-family:Georgia,'Times New Roman',serif;font-size:14px;letter-spacing:3px;color:${COLORS.gold};text-transform:uppercase;margin-bottom:8px;">${BRAND_NAME}</div>
        <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#A8A29E;line-height:1.6;">
          Crafted in Kentucky &middot; Please drink responsibly<br/>
          Questions? Reply to this email or write us at <a href="mailto:support@bourbonoaklover.com" style="color:${COLORS.gold};text-decoration:none;">support@bourbonoaklover.com</a>
        </div>
      </td>
    </tr>
  `;
}

function shell(inner: string, preheader: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${BRAND_NAME}</title>
  <!-- Progressive enhancement only. Every rule below has a sane inline
       counterpart, so a client that strips <style> (some older Outlooks) still
       renders a correct, if roomier, email. !important is required because
       inline styles otherwise win over a media rule. -->
  <style>
    @media only screen and (max-width:600px) {
      /* The 32px gutter cost 64px of a ~360px screen. */
      .gut { padding-left:16px !important; padding-right:16px !important; }
      .hdr { padding-top:20px !important; padding-bottom:16px !important; }
      /* At 26px/4px the wordmark could not fit and broke onto three lines,
         which is what pushed the whole message below the fold. */
      .brand { font-size:20px !important; letter-spacing:2px !important; }
      .eyebrow { font-size:9px !important; letter-spacing:3px !important; margin-bottom:6px !important; }
      .rule { margin-top:9px !important; margin-bottom:6px !important; }
      .tagline { font-size:11px !important; letter-spacing:0.5px !important; }
      .h1 { font-size:21px !important; margin-top:6px !important; margin-bottom:10px !important; }
      /* Full-width tap target — a 26px side padding leaves a cramped button. */
      .cta { display:block !important; text-align:center !important; padding:15px 12px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:${COLORS.cream};font-family:Helvetica,Arial,sans-serif;color:${COLORS.dark};">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.cream};">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid ${COLORS.border};">
          ${header()}
          ${inner}
          ${footer()}
        </table>
        <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;color:${COLORS.muted};margin-top:12px;">
          &copy; ${new Date().getFullYear()} ${BRAND_NAME}. All rights reserved.
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function itemsTable(items: OrderEmailItem[]): string {
  const rows = items
    .map((it) => {
      const lineTotal = it.unitPrice * it.quantity;
      const age = it.ageLabel ? `<div style="font-size:11px;color:${COLORS.gold};letter-spacing:1.5px;text-transform:uppercase;margin-top:2px;">${escapeHtml(it.ageLabel)} Aged</div>` : "";
      return `
        <tr>
          <td style="padding:14px 0;border-bottom:1px solid ${COLORS.border};vertical-align:top;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:15px;font-weight:600;color:${COLORS.deep};">${escapeHtml(it.name)}</div>
            ${age}
            <div style="font-size:12px;color:${COLORS.muted};margin-top:4px;">Qty: ${it.quantity} &times; ${currency(it.unitPrice)}</div>
          </td>
          <td style="padding:14px 0;border-bottom:1px solid ${COLORS.border};text-align:right;vertical-align:top;font-family:Georgia,'Times New Roman',serif;font-size:15px;font-weight:600;color:${COLORS.deep};white-space:nowrap;">
            ${currency(lineTotal)}
          </td>
        </tr>
      `;
    })
    .join("");

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <thead>
        <tr>
          <th align="left" style="padding:0 0 10px;font-size:11px;letter-spacing:2px;color:${COLORS.muted};text-transform:uppercase;border-bottom:1px solid ${COLORS.border};">Item</th>
          <th align="right" style="padding:0 0 10px;font-size:11px;letter-spacing:2px;color:${COLORS.muted};text-transform:uppercase;border-bottom:1px solid ${COLORS.border};">Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

/**
 * The order's money lines in the order the checkout shows them: subtotal,
 * each discount on its own line, shipping, add-ons, tax. Shared by the HTML
 * and plain-text versions of both emails so they cannot list different lines.
 */
function moneyLines(
  d: OrderEmailData,
): { label: string; value: string; kind: "plain" | "discount" }[] {
  const t = d.totals;
  const lines: { label: string; value: string; kind: "plain" | "discount" }[] = [
    { label: "Subtotal", value: currency(t.subtotal), kind: "plain" },
  ];
  const discounts = d.discountLines?.length
    ? d.discountLines
    : t.discount > 0
      ? [{ label: "Discount", amount: t.discount }]
      : [];
  for (const l of discounts) {
    // Unsigned here; each renderer puts its own minus sign in front.
    lines.push({ label: l.label, value: currency(l.amount), kind: "discount" });
  }
  /* A named method is always shown, "Free" included, so the buyer can see
     which one they chose. An email for an order from before the choice existed
     keeps the old rule: only a real charge is listed. */
  if (d.shippingMethodLabel) {
    lines.push({
      label: d.shippingMethodLabel,
      value: t.shippingCost > 0 ? currency(t.shippingCost) : "Free",
      kind: "plain",
    });
  } else if (t.shippingCost > 0) {
    lines.push({ label: "Shipping", value: currency(t.shippingCost), kind: "plain" });
  }
  for (const a of d.addOns ?? []) {
    lines.push({ label: a.label, value: currency(a.price), kind: "plain" });
  }
  // Tax is no longer charged. Kept conditional so orders placed before it was
  // removed still render their real figures.
  if (t.tax > 0) lines.push({ label: "Tax", value: currency(t.tax), kind: "plain" });
  return lines;
}

function totalsBlock(d: OrderEmailData): string {
  const totals = d.totals;
  const row = (label: string, value: string, opts?: { strong?: boolean; muted?: boolean }) => `
    <tr>
      <td style="padding:6px 0;font-size:13px;color:${opts?.muted ? COLORS.muted : COLORS.dark};${opts?.strong ? "font-weight:700;" : ""}">${label}</td>
      <td style="padding:6px 0;text-align:right;font-size:13px;color:${opts?.muted ? COLORS.muted : COLORS.dark};${opts?.strong ? "font-weight:700;" : ""}font-family:Georgia,'Times New Roman',serif;">${value}</td>
    </tr>
  `;

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px;">
      ${moneyLines(d)
        .map((l) =>
          row(
            escapeHtml(l.label),
            l.kind === "discount" ? `&minus; ${escapeHtml(l.value)}` : escapeHtml(l.value),
            { muted: l.kind === "discount" },
          ),
        )
        .join("")}
      <tr><td colspan="2" style="border-top:1px solid ${COLORS.border};padding:0;line-height:0;font-size:0;">&nbsp;</td></tr>
      <tr>
        <td style="padding:12px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:${COLORS.deep};letter-spacing:1px;text-transform:uppercase;">Total</td>
        <td style="padding:12px 0 0;text-align:right;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:700;color:${COLORS.gold};">${currency(totals.total)}</td>
      </tr>
    </table>
  `;
}

/** Plain-text money lines for the text/plain part of both emails. */
function moneyText(d: OrderEmailData): string[] {
  return moneyLines(d).map(
    (l) => `${l.label}: ${l.kind === "discount" ? "-" : ""}${l.value}`,
  );
}

/** The gift-card message, quoted, with its line breaks kept. */
function giftNoteHtml(message: string): string {
  return escapeHtml(message).replace(/\n/g, "<br/>");
}

/**
 * Extras the buyer chose, shown to them so they can check the card's wording.
 * Empty when there are none.
 */
function customerExtrasBlock(d: OrderEmailData): string {
  if (!d.giftNoteMessage) return "";
  return `
    <tr>
      <td class="gut" style="padding:14px 32px 4px;">
        ${sectionLabel("Your Gift Note")}
        <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:15px;line-height:1.6;color:${COLORS.deep};background:${COLORS.cream};border-left:3px solid ${COLORS.gold};padding:14px 16px;">
          &ldquo;${giftNoteHtml(d.giftNoteMessage)}&rdquo;
        </div>
      </td>
    </tr>`;
}

/** The packer's instruction for one add-on, by its customer-facing name. */
function packingInstruction(label: string): string {
  return label === ADD_ONS["gift-note"].title
    ? "write the card below and pack it in"
    : "add one to the box";
}

/**
 * What the packer has to do beyond the bottles: Express, the Mystery Box, the
 * card and its wording. Loud on purpose — it sits above the items in the
 * sales email so nobody seals a box without reading it.
 */
function packingExtrasBlock(d: OrderEmailData): string {
  const express = d.shippingMethodLabel === SHIPPING_CHOICES.express.label;
  const addOns = d.addOns ?? [];
  if (!express && addOns.length === 0) return "";
  const items = [
    express ? `<li style="margin:0 0 6px;"><strong>${escapeHtml(SHIPPING_CHOICES.express.label)}</strong> &mdash; ship this one first.</li>` : "",
    ...addOns.map(
      (a) => `<li style="margin:0 0 6px;"><strong>${escapeHtml(a.label)}</strong> &mdash; ${escapeHtml(packingInstruction(a.label))}.</li>`,
    ),
  ].join("");
  return `
    <tr>
      <td class="gut" style="padding:18px 32px 4px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FEF3C7;border:2px solid ${COLORS.gold};">
          <tr>
            <td style="padding:16px 18px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:${COLORS.deep};">
              ${sectionLabel("Packing extras")}
              <ul style="margin:0;padding:0 0 0 18px;">${items}</ul>
              ${
                d.giftNoteMessage
                  ? `<div style="margin-top:10px;font-weight:700;">Write this on the gift card:</div>
              <div style="margin-top:6px;font-family:Georgia,'Times New Roman',serif;font-size:15px;background:#ffffff;border:1px solid ${COLORS.border};padding:12px 14px;">${giftNoteHtml(d.giftNoteMessage)}</div>`
                  : ""
              }
            </td>
          </tr>
        </table>
      </td>
    </tr>`;
}

/** Plain-text twin of packingExtrasBlock; ends with a blank line when present. */
function packingExtrasText(d: OrderEmailData): string[] {
  const express = d.shippingMethodLabel === SHIPPING_CHOICES.express.label;
  const addOns = d.addOns ?? [];
  if (!express && addOns.length === 0) return [];
  return [
    "PACKING EXTRAS:",
    ...(express ? [`  - ${SHIPPING_CHOICES.express.label}: ship this one first`] : []),
    ...addOns.map((a) => `  - ${a.label}: ${packingInstruction(a.label)}`),
    ...(d.giftNoteMessage
      ? [
          "",
          "  Write this on the gift card:",
          ...d.giftNoteMessage.split("\n").map((l) => `    ${l}`),
        ]
      : []),
    "",
  ];
}

function addressBlock(d: OrderEmailData): string {
  const line2 = d.shippingAddress.line2 ? `<div>${escapeHtml(d.shippingAddress.line2)}</div>` : "";
  return `
    <div style="font-family:Helvetica,Arial,sans-serif;font-size:13px;color:${COLORS.dark};line-height:1.6;">
      <div style="font-weight:600;">${escapeHtml(d.customer.fullName)}</div>
      <div>${escapeHtml(d.shippingAddress.line1)}</div>
      ${line2}
      <div>${escapeHtml(d.shippingAddress.city)}, ${escapeHtml(d.shippingAddress.region)} ${escapeHtml(d.shippingAddress.postal)}</div>
      <div>${escapeHtml(d.shippingAddress.country)}</div>
    </div>
  `;
}

function sectionLabel(text: string): string {
  return `<div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:3px;color:${COLORS.gold};text-transform:uppercase;margin:0 0 10px;font-weight:700;">${text}</div>`;
}

/**
 * How-to-pay panel. Rendered high in the customer email because it is the one
 * thing that has to happen next — everything else is confirmation. Returns an
 * empty string when the rail has no details configured, so the email quietly
 * falls back to "we'll be in touch" rather than showing an empty box.
 */
/**
 * Buyer-facing call to action: get them into the signed-in dashboard.
 *
 * Payment details are issued per order by a human and shown ONLY there. This
 * email therefore points at the dashboard instead of carrying account or
 * wallet details — emailed payment details are precisely what payment-
 * redirection fraud imitates, and a lookalike "our bank changed" follow-up is
 * indistinguishable to the recipient. Same reasoning as
 * notifyPaymentDetailsIssued in paymentDetailsEmail.ts.
 *
 * The address is carried into the sign-in step so the buyer never retypes
 * what they just entered at checkout; it only prefills, and the emailed code
 * is still what grants the session.
 */
function dashboardPanel(data: OrderEmailData): string {
  /* A one-click link when the caller minted one, so the button lands the buyer
     on the dashboard rather than on a form. The fallback still prefills the
     address so they never retype what they just entered at checkout. */
  const url =
    data.dashboardUrl ??
    `${SITE}/account/login?email=${encodeURIComponent(data.customer.email)}`;
  return `
    <tr>
      <td class="gut" style="padding:8px 32px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.cream};border:2px solid ${COLORS.gold};">
          <tr>
            <td style="padding:22px;">
              ${sectionLabel("What happens next")}
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:19px;color:${COLORS.deep};margin:2px 0 10px;line-height:1.3;">
                We&rsquo;re preparing your ${escapeHtml(data.paymentMethodLabel)} payment details
              </div>
              <div style="font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.7;color:${COLORS.stone};margin:0 0 18px;">
                Nothing to do yet &mdash; we&rsquo;ll email you the moment they&rsquo;re ready.
                You&rsquo;ll pay <strong style="color:${COLORS.deep};">${currency(data.totals.total)}</strong>
                and upload your receipt from your dashboard.
              </div>
              <a href="${url}" class="cta" style="display:inline-block;background:${COLORS.gold};color:${COLORS.deep};text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-weight:bold;letter-spacing:.1em;text-transform:uppercase;font-size:13px;padding:14px 26px;">
                Open your dashboard
              </a>
              <div style="font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:${COLORS.muted};margin-top:16px;padding-top:14px;border-top:1px solid ${COLORS.gold}33;">
                We never send payment details by email. If you get one that does,
                it is not from us.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>`;
}

export function buildCustomerOrderEmail(data: OrderEmailData): { subject: string; html: string; text: string } {
  const firstName = data.customer.fullName.split(/\s+/)[0] ?? "there";
  const placedAt = data.placedAt.toLocaleString("en-US", {
    dateStyle: "long",
    timeStyle: "short",
  });

  const inner = `
    <tr>
      <td class="gut" style="padding:28px 32px 8px;">
        <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:3px;color:${COLORS.gold};text-transform:uppercase;font-weight:700;">Order Received</div>
        <h1 class="h1" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;color:${COLORS.deep};margin:10px 0 14px;line-height:1.2;">Thank you, ${escapeHtml(firstName)}.</h1>
      </td>
    </tr>

    ${dashboardPanel(data)}

    <tr>
      <td class="gut" style="padding:14px 32px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.cream};border:1px solid ${COLORS.border};">
          <tr>
            <td style="padding:18px 20px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:2px;color:${COLORS.muted};text-transform:uppercase;">Order Number</td>
                  <td align="right" style="font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:2px;color:${COLORS.muted};text-transform:uppercase;">Placed</td>
                </tr>
                <tr>
                  <td style="font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:${COLORS.deep};padding-top:4px;">${escapeHtml(data.orderNumber)}</td>
                  <td align="right" style="font-family:Georgia,'Times New Roman',serif;font-size:14px;color:${COLORS.deep};padding-top:4px;">${escapeHtml(placedAt)}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td class="gut" style="padding:20px 32px 4px;">
        ${sectionLabel("Your Order")}
        ${itemsTable(data.items)}
      </td>
    </tr>

    <tr>
      <td class="gut" style="padding:14px 32px 8px;">
        ${totalsBlock(data)}
      </td>
    </tr>

    ${customerExtrasBlock(data)}

    <tr>
      <td class="gut" style="padding:24px 32px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td width="50%" valign="top" style="padding-right:12px;">
              ${sectionLabel("Shipping To")}
              ${addressBlock(data)}
            </td>
            <td width="50%" valign="top" style="padding-left:12px;">
              ${sectionLabel("Payment")}
              <div style="font-family:Helvetica,Arial,sans-serif;font-size:13px;color:${COLORS.dark};line-height:1.6;">
                <div>${escapeHtml(data.paymentMethodLabel)}</div>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td class="gut" style="padding:28px 32px 36px;">
        <div style="border-top:1px solid ${COLORS.border};padding-top:20px;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.7;color:${COLORS.stone};">
          <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;color:${COLORS.gold};">&mdash; The ${BRAND_NAME} Team</div>
        </div>
      </td>
    </tr>
  `;

  const subject = `We've received your order ${data.orderNumber} — ${BRAND_NAME}`;

  const text = [
    `Thank you, ${firstName}.`,
    "",
    `We're preparing your ${data.paymentMethodLabel} payment details for order ${data.orderNumber}.`,
    "",
    `Nothing to do yet — we'll email you the moment they're ready. You'll pay ${currency(data.totals.total)} and upload your receipt from your dashboard:`,
    data.dashboardUrl ??
      `${SITE}/account/login?email=${encodeURIComponent(data.customer.email)}`,
    "",
    "Order summary:",
    ...data.items.map((it) => `  - ${it.name} (${it.ageLabel ?? ""}) x${it.quantity} @ ${currency(it.unitPrice)}`),
    "",
    ...moneyText(data),
    `Total: ${currency(data.totals.total)}`,
    ...(data.giftNoteMessage ? ["", "Your gift note:", data.giftNoteMessage] : []),
    "",
    `Shipping to: ${data.customer.fullName}, ${data.shippingAddress.line1}, ${data.shippingAddress.city}, ${data.shippingAddress.region} ${data.shippingAddress.postal}, ${data.shippingAddress.country}`,
    `Payment: ${data.paymentMethodLabel}`,
    "",
    "We never send payment details by email. If you get one that does, it is not from us.",
    "",
    `— The ${BRAND_NAME} Team`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  return {
    subject,
    html: shell(inner, `Order ${data.orderNumber} received — we'll be in touch shortly.`),
    text,
  };
}

export function buildSalesOrderEmail(data: OrderEmailData): { subject: string; html: string; text: string } {
  const placedAt = data.placedAt.toLocaleString("en-US", {
    dateStyle: "long",
    timeStyle: "short",
  });

  const inner = `
    <tr>
      <td class="gut" style="padding:30px 32px 8px;">
        <div style="font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:3px;color:${COLORS.amber};text-transform:uppercase;font-weight:700;">New Order &middot; Action Required</div>
        <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:24px;color:${COLORS.deep};margin:10px 0 6px;">${escapeHtml(data.orderNumber)}</h1>
        <div style="font-family:Helvetica,Arial,sans-serif;font-size:13px;color:${COLORS.muted};">${escapeHtml(placedAt)}</div>
      </td>
    </tr>

    <tr>
      <td class="gut" style="padding:18px 32px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.cream};border:1px solid ${COLORS.border};">
          <tr>
            <td style="padding:18px 20px;">
              ${sectionLabel("Customer")}
              <div style="font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.7;color:${COLORS.dark};">
                <div style="font-weight:600;font-size:15px;">${escapeHtml(data.customer.fullName)}</div>
                <div><a href="mailto:${escapeHtml(data.customer.email)}" style="color:${COLORS.gold};text-decoration:none;">${escapeHtml(data.customer.email)}</a></div>
                ${data.customer.phone ? `<div>${escapeHtml(data.customer.phone)}</div>` : ""}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    ${packingExtrasBlock(data)}

    <tr>
      <td class="gut" style="padding:18px 32px 4px;">
        ${sectionLabel("Items")}
        ${itemsTable(data.items)}
      </td>
    </tr>

    <tr>
      <td class="gut" style="padding:14px 32px 8px;">
        ${totalsBlock(data)}
      </td>
    </tr>

    <tr>
      <td class="gut" style="padding:24px 32px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td width="50%" valign="top" style="padding-right:12px;">
              ${sectionLabel("Ship To")}
              ${addressBlock(data)}
            </td>
            <td width="50%" valign="top" style="padding-left:12px;">
              ${sectionLabel("Payment")}
              <div style="font-family:Helvetica,Arial,sans-serif;font-size:13px;color:${COLORS.dark};line-height:1.6;">
                ${data.shippingMethodLabel ? `<div><strong>Shipping:</strong> ${escapeHtml(data.shippingMethodLabel)}</div>` : ""}
                <div><strong>Payment:</strong> ${escapeHtml(data.paymentMethodLabel)}</div>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td class="gut" style="padding:24px 32px 32px;">
        <div style="border-top:1px solid ${COLORS.border};padding-top:18px;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:${COLORS.muted};line-height:1.6;">
          Reach out to the customer to confirm payment and arrange shipping. Manage this order in the admin panel using the order number above.
        </div>
      </td>
    </tr>
  `;

  const subject = `[New Order] ${data.orderNumber} — ${currency(data.totals.total)} — ${data.customer.fullName}`;

  const text = [
    `NEW ORDER: ${data.orderNumber}`,
    `Placed: ${placedAt}`,
    "",
    `Customer: ${data.customer.fullName} <${data.customer.email}>${data.customer.phone ? ` / ${data.customer.phone}` : ""}`,
    "",
    ...packingExtrasText(data),
    "Items:",
    ...data.items.map((it) => `  - ${it.name} (${it.ageLabel ?? ""}) x${it.quantity} @ ${currency(it.unitPrice)} = ${currency(it.unitPrice * it.quantity)}`),
    "",
    ...moneyText(data),
    `Total: ${currency(data.totals.total)}`,
    "",
    "Ship to:",
    `  ${data.customer.fullName}`,
    `  ${data.shippingAddress.line1}${data.shippingAddress.line2 ? ", " + data.shippingAddress.line2 : ""}`,
    `  ${data.shippingAddress.city}, ${data.shippingAddress.region} ${data.shippingAddress.postal}`,
    `  ${data.shippingAddress.country}`,
    "",
    // Guarded like the HTML above: an email for an order that predates the
    // Regular/Express choice has no label, and interpolating it printed the
    // literal string "Shipping method: undefined".
    data.shippingMethodLabel ? `Shipping method: ${data.shippingMethodLabel}` : null,
    `Payment method: ${data.paymentMethodLabel}`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  return {
    subject,
    html: shell(inner, `New order ${data.orderNumber} — ${currency(data.totals.total)}`),
    text,
  };
}
