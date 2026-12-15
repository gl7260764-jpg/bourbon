import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { OrderStatus, PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { signedProofUrl } from "@/lib/cloudinary";
import { updateOrderNotes, updateOrderStatus } from "./actions";
import SettlementPanel, { type SettlementData } from "./SettlementPanel";
import PaymentDetailsPanel, { type PaymentDetailsData } from "./PaymentDetailsPanel";
import OrderChatPanel from "./OrderChatPanel";
import { chatReach } from "@/lib/chat-reach";
import InvoicePanel, { type InvoicePanelData } from "./InvoicePanel";
import EditOrderPanel, { type CatalogueBottle, type EditOrderData } from "./EditOrderPanel";
import { orderIsEditable } from "@/lib/order-edit";
import { ageLabel } from "@/lib/product-format";
import { snapshotOf } from "@/lib/invoice";
import DiscountLabel from "@/components/DiscountLabel";
import {
  SHIPPING_LABELS,
  orderAddOnLines,
  orderDiscountLines,
} from "@/lib/order-snapshot";
import {
  actionsFor,
  ORDER_STATUS_BADGE,
  settlementIsActionable,
  type StatusAction,
} from "@/lib/order-status";

export const metadata = { title: "Order | Admin" };

const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  CARD: "Credit or Debit Card",
  PAYPAL: "PayPal",
  CHIME: "Chime",
  APPLE_PAY: "Apple Pay",
  CRYPTO: "Cryptocurrency",
  ZELLE: "Zelle",
  CASH_APP: "Cash App",
  OTHER: "Other",
};

function buttonClass(variant: StatusAction["variant"]) {
  switch (variant) {
    case "primary":
      return "bg-bourbon-gold text-bourbon-deep hover:bg-bourbon-amber";
    case "secondary":
      return "bg-white text-bourbon-deep border border-bourbon-deep/20 hover:border-bourbon-deep/50";
    case "danger":
      return "bg-white text-red-700 border border-red-300 hover:bg-red-50";
  }
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  });

  if (!order) notFound();

  const invoiceRows = await prisma.invoice.findMany({
    where: { orderId: order.id },
    orderBy: { issuedAt: "desc" },
  });
  const invoicePanel: InvoicePanelData = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerEmail: order.email,
    invoices: invoiceRows.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      total: String(i.total),
      issuedAt: i.issuedAt.toISOString(),
      emailSentAt: i.emailSentAt?.toISOString() ?? null,
      emailSentTo: i.emailSentTo,
      chatSentAt: i.chatSentAt?.toISOString() ?? null,
      voidedAt: i.voidedAt?.toISOString() ?? null,
      voidReason: i.voidReason,
      status: snapshotOf(i).status,
    })),
  };

  // Customer context. Lifetime counts only money actually confirmed — orders
  // sitting in PENDING are not revenue yet, and showing them as such would
  // flatter every first-time buyer who never paid.
  const [customerOrderCount, lifetimeAgg] = await Promise.all([
    prisma.order.count({ where: { email: order.email } }),
    prisma.order.aggregate({
      where: {
        email: order.email,
        status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
      },
      _sum: { total: true },
    }),
  ]);
  const customerLifetime = Number(lifetimeAgg._sum.total ?? 0);

  const updateStatus = async (formData: FormData) => {
    "use server";
    const next = formData.get("next");
    if (typeof next !== "string") return;
    await updateOrderStatus(id, next as OrderStatus);
  };

  const saveNotes = updateOrderNotes.bind(null, id);

  // Same names the customer saw at checkout and on their receipt.
  const ship = SHIPPING_LABELS[order.shippingMethod];
  const isExpress = order.shippingMethod === "EXPRESS";
  const subtotal = Number(order.subtotal);
  const shippingCost = Number(order.shippingCost);
  const tax = Number(order.tax);
  const total = Number(order.total);
  const discountLines = orderDiscountLines(order);
  const addOns = orderAddOnLines(order);
  const hasMysteryBox = addOns.some((a) => a.id === "mystery-box");

  const actions = actionsFor(order.status);

  /* The editor needs the catalogue to add bottles from; only an order that can
     still be edited pays for loading it. */
  const editable = orderIsEditable(order);
  const catalogue: CatalogueBottle[] = editable
    ? (
        await prisma.product.findMany({
          where: { availability: { not: "ARCHIVED" } },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            bottlePrice: true,
            casePrice: true,
            bottlesPerCase: true,
            ageYears: true,
            availability: true,
            images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
          },
        })
      ).map((p) => ({
        id: p.id,
        name: p.name,
        image: p.images[0]?.url ?? "",
        ageLabel: ageLabel(p.ageYears),
        bottlePrice: Number(p.bottlePrice),
        casePrice: p.casePrice !== null ? Number(p.casePrice) : null,
        bottlesPerCase: p.bottlesPerCase,
        soldOut: p.availability === "SOLD_OUT",
      }))
    : [];
  const editData: EditOrderData = {
    orderId: order.id,
    email: order.email,
    editable,
    items: order.items.map((it) => ({
      id: it.id,
      productId: it.productId,
      name: it.productName,
      image: it.productImage,
      ageLabel: it.ageLabel,
      unitPrice: Number(it.unitPrice),
      quantity: it.quantity,
      isCase: it.isCase,
    })),
    shipping: isExpress ? "express" : "standard",
    mysteryBox: order.mysteryBoxPrice !== null,
    giftNote: order.giftNotePrice !== null,
    giftNoteMessage: order.giftNoteMessage ?? "",
    subscriber: order.subscriberDiscountEmail !== null,
    appInstall: order.appInstallDiscountEmail !== null,
    paymentRate: Number(order.discountRate),
    paymentLabel: order.paymentLabel,
    hasPaymentDetails: order.paymentDetailsBody !== null,
    total,
  };

  /* Unread badge for the chat panel. A separate cheap lookup rather than an
     include on the order query, so orders that have never been messaged about
     don't pay for a join. */
  const conversationUnread =
    (
      await prisma.conversation.findUnique({
        where: { orderId: order.id },
        select: { adminUnread: true },
      })
    )?.adminUnread ?? 0;

  /* A reply here is pushed to order.customerId, the same as the order chat
     route does, so that is whose app and notifications count. */
  const reach = await chatReach({ customerId: order.customerId });

  const paymentDetails: PaymentDetailsData = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    body: order.paymentDetailsBody,
    issuedAt: order.paymentDetailsIssuedAt?.toISOString() ?? null,
    issuedBy: order.paymentDetailsIssuedBy,
    actionable: order.status === "PENDING",
  };

  const settlement: SettlementData = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    state: order.settlementState,
    // Prefer the snapshot taken at order time; fall back to the enum label for
    // orders placed before payment rails became configurable.
    paymentLabel: order.paymentLabel ?? PAYMENT_LABEL[order.paymentMethod],
    paymentInstructions: order.paymentInstructions,
    paymentReference: order.paymentReference,
    amountReceived:
      order.amountReceived !== null ? Number(order.amountReceived) : null,
    settlementNote: order.settlementNote,
    updatedAt: order.settlementUpdatedAt?.toISOString() ?? null,
    updatedBy: order.settlementUpdatedBy,
    // Signed at render time; the stored asset has no public URL.
    proofUrl: order.paymentProofPublicId
      ? signedProofUrl(order.paymentProofPublicId)
      : null,
    proofUploadedAt: order.paymentProofUploadedAt?.toISOString() ?? null,
    total,
    actionable: settlementIsActionable(order.status),
  };

  return (
    <>
      {/* Top: back link + header */}
      <div className="mb-6">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1 text-bourbon-stone hover:text-bourbon-deep text-xs tracking-widest uppercase transition-colors"
        >
          ← All orders
        </Link>
      </div>

      <header className="bg-white border border-bourbon-deep/10 p-5 sm:p-7 mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-bourbon-gold text-[10px] tracking-[0.3em] uppercase mb-2">
              Order
            </p>
            <h1 className="font-[family-name:var(--font-playfair)] text-3xl sm:text-4xl font-bold text-bourbon-deep">
              {order.orderNumber}
            </h1>
            <p className="text-bourbon-stone text-sm mt-2">
              Placed{" "}
              {order.createdAt.toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          </div>
          <span
            className={`px-3 py-1.5 text-xs font-bold tracking-widest uppercase ${ORDER_STATUS_BADGE[order.status]}`}
          >
            {order.status}
          </span>
        </div>

        {actions.length > 0 && (
          <div className="mt-5 pt-5 border-t border-bourbon-deep/10 flex flex-wrap gap-2">
            {actions.map((a) => (
              <form key={a.next} action={updateStatus}>
                <input type="hidden" name="next" value={a.next} />
                <button
                  type="submit"
                  className={`px-4 py-2 text-xs font-semibold tracking-widest uppercase transition-colors cursor-pointer ${buttonClass(a.variant)}`}
                >
                  {a.label}
                </button>
              </form>
            ))}
          </div>
        )}
      </header>

      {/* What to do beyond the bottles. Above everything else on purpose:
          whoever packs the order must not have to scroll to find out that a
          box goes in, a card needs writing, or it ships Express. */}
      {(hasMysteryBox || order.giftNoteMessage !== null || isExpress) && (
        <section
          aria-labelledby="packing-extras"
          className="mb-6 border-2 border-bourbon-gold bg-bourbon-warm p-5 sm:p-6"
        >
          <h2
            id="packing-extras"
            className="text-bourbon-deep text-xs font-bold tracking-[0.2em] uppercase mb-3"
          >
            Packing extras
          </h2>
          <ul className="space-y-2 text-bourbon-deep text-base">
            {isExpress && (
              <li className="flex items-start gap-2">
                <span aria-hidden className="mt-2 w-2 h-2 shrink-0 bg-bourbon-gold" />
                <span>
                  <strong>{ship.label}</strong> — the customer paid for faster
                  delivery. Ship this one first.
                </span>
              </li>
            )}
            {hasMysteryBox && (
              <li className="flex items-start gap-2">
                <span aria-hidden className="mt-2 w-2 h-2 shrink-0 bg-bourbon-gold" />
                <span>
                  <strong>Mystery Box</strong> — add one to this order.
                </span>
              </li>
            )}
            {order.giftNoteMessage !== null && (
              <li className="flex items-start gap-2">
                <span aria-hidden className="mt-2 w-2 h-2 shrink-0 bg-bourbon-gold" />
                <span className="flex-1 min-w-0">
                  <strong>Gift note</strong> — write this on the card:
                  <span className="mt-2 block bg-white border border-bourbon-deep/15 px-4 py-3 font-[family-name:var(--font-playfair)] text-lg leading-relaxed whitespace-pre-wrap break-words">
                    {order.giftNoteMessage}
                  </span>
                </span>
              </li>
            )}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
        <div className="space-y-6">
          {/* Customer + shipping */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <section className="bg-white border border-bourbon-deep/10 p-5">
              <h2 className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-3">
                Customer
              </h2>
              <p className="text-bourbon-deep font-semibold">{order.fullName}</p>
              {/* Clickable so the operator can reply about a payment without
                  retyping anything. */}
              <a
                href={`mailto:${order.email}?subject=${encodeURIComponent(`Your Bourbon & Oak order ${order.orderNumber}`)}`}
                className="block text-bourbon-stone hover:text-bourbon-gold text-sm mt-1 break-words underline decoration-bourbon-deep/20 transition-colors"
              >
                {order.email}
              </a>
              {order.phone && (
                <a
                  href={`tel:${order.phone.replace(/[^\d+]/g, "")}`}
                  className="block text-bourbon-stone hover:text-bourbon-gold text-sm underline decoration-bourbon-deep/20 transition-colors"
                >
                  {order.phone}
                </a>
              )}

              {/* Customer history — is this a repeat buyer or a first-timer?
                  Relevant when deciding how hard to chase a payment. */}
              <div className="mt-3 pt-3 border-t border-bourbon-deep/10">
                {customerOrderCount > 1 ? (
                  <Link
                    href={`/admin/orders?q=${encodeURIComponent(order.email)}`}
                    className="text-bourbon-deep hover:text-bourbon-gold text-sm font-semibold transition-colors"
                  >
                    {customerOrderCount} orders from this customer →
                  </Link>
                ) : (
                  <p className="text-bourbon-stone text-sm">First order</p>
                )}
                {customerLifetime > 0 && (
                  <p className="text-bourbon-stone text-xs mt-1">
                    ${customerLifetime.toFixed(2)} confirmed lifetime
                  </p>
                )}
              </div>
            </section>

            <section className="bg-white border border-bourbon-deep/10 p-5">
              <h2 className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-3">
                Shipping address
              </h2>
              <p className="text-bourbon-deep font-semibold">{order.fullName}</p>
              <p className="text-bourbon-stone text-sm leading-relaxed mt-1">
                {order.addressLine1}
                {order.addressLine2 ? (
                  <>
                    <br />
                    {order.addressLine2}
                  </>
                ) : null}
                <br />
                {order.city}, {order.region} {order.postal}
                <br />
                {order.country}
              </p>
            </section>

            {/* The customer picks Regular or Express at checkout. */}
            <section className="bg-white border border-bourbon-deep/10 p-5">
              <h2 className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-3">
                Shipping method
              </h2>
              <p className="text-bourbon-deep font-semibold">
                {ship.label}
                {isExpress && (
                  <span className="ml-2 px-2 py-0.5 bg-bourbon-gold text-bourbon-deep text-[10px] font-bold tracking-widest uppercase align-middle">
                    Express
                  </span>
                )}
              </p>
              <p className="text-bourbon-stone text-sm mt-1">{ship.detail}</p>
              <p className="text-bourbon-stone text-sm mt-3">
                Cost:{" "}
                <span className="text-bourbon-deep font-semibold">
                  {shippingCost > 0 ? `$${shippingCost.toFixed(2)}` : "Free"}
                </span>
              </p>
            </section>

            {/* Settlement replaces the old read-only payment card: same
                information, plus the controls to actually confirm the money. */}
            <PaymentDetailsPanel data={paymentDetails} />

            <InvoicePanel
              /* It keeps its rows in state, so it remounts when an edit voids
                 one invoice and issues another. */
              key={invoiceRows.map((i) => `${i.id}:${i.voidedAt ? 1 : 0}`).join(",")}
              data={invoicePanel}
            />

            <OrderChatPanel
              orderNumber={order.orderNumber}
              unread={conversationUnread}
              reach={reach}
            />

            <SettlementPanel data={settlement} />

            {discountLines.length > 0 && (
              <section className="bg-white border border-bourbon-deep/10 p-5">
                <h2 className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-3">
                  Discounts applied
                </h2>
                <ul className="space-y-1.5 text-sm">
                  {discountLines.map((l) => (
                    <li key={l.kind} className="flex items-baseline justify-between gap-3">
                      <span className="text-bourbon-stone"><DiscountLabel label={l.label} /></span>
                      <span className="text-bourbon-gold font-semibold whitespace-nowrap">
                        −${l.amount.toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
                {/* Spent by this order: the same email will not get them again. */}
                {(order.subscriberDiscountEmail || order.appInstallDiscountEmail) && (
                  <p className="text-bourbon-stone/80 text-xs mt-3">
                    This order used the one-time{" "}
                    {[
                      order.subscriberDiscountEmail ? "subscriber" : null,
                      order.appInstallDiscountEmail ? "app install" : null,
                    ]
                      .filter(Boolean)
                      .join(" and ")}{" "}
                    discount for {order.email}.
                  </p>
                )}
                {/* Cancelled before payment: order-cancel.ts released them. */}
                {order.status === "CANCELLED" &&
                  !order.subscriberDiscountEmail &&
                  !order.appInstallDiscountEmail &&
                  (Number(order.subscriberDiscount) > 0 ||
                    Number(order.appInstallDiscount) > 0) && (
                    <p className="text-bourbon-stone/80 text-xs mt-3">
                      Cancelled before payment, so the one-time discount went
                      back to {order.email} for their next order.
                    </p>
                  )}
              </section>
            )}
          </div>

          {/* Items, editable while the order is unpaid */}
          <EditOrderPanel data={editData} catalogue={catalogue}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-bourbon-deep/5 border-b border-bourbon-deep/10 text-left text-[10px] tracking-widest uppercase text-bourbon-stone">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Bottle</th>
                    <th className="px-4 py-3 font-semibold text-right">Unit</th>
                    <th className="px-4 py-3 font-semibold text-right">Qty</th>
                    <th className="px-4 py-3 font-semibold text-right">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bourbon-deep/5">
                  {order.items.map((it) => {
                    const unit = Number(it.unitPrice);
                    return (
                      <tr key={it.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="relative w-12 h-12 shrink-0 bg-bourbon-deep/5 overflow-hidden">
                              {it.productImage ? (
                                <Image
                                  src={it.productImage}
                                  alt={it.productName}
                                  fill
                                  className="object-cover"
                                  sizes="48px"
                                  unoptimized
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0">
                              <p className="text-bourbon-deep font-semibold leading-tight">
                                {it.productName}
                              </p>
                              {it.ageLabel && (
                                <p className="text-bourbon-stone text-[10px] tracking-widest uppercase mt-0.5">
                                  {it.ageLabel}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-bourbon-deep">
                          ${unit.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-bourbon-deep">
                          {it.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-[family-name:var(--font-playfair)] font-bold text-bourbon-deep">
                          ${(unit * it.quantity).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </EditOrderPanel>

          {/* Notes */}
          <section className="bg-white border border-bourbon-deep/10 p-5 sm:p-6">
            <h2 className="font-[family-name:var(--font-playfair)] text-lg font-bold text-bourbon-deep mb-3">
              Internal notes
            </h2>
            <form action={saveNotes} className="space-y-3">
              <textarea
                name="notes"
                rows={4}
                defaultValue={order.notes ?? ""}
                placeholder="Add a note for the team (only visible in admin)…"
                className="w-full bg-white border border-bourbon-deep/15 px-3 py-3 text-bourbon-deep text-sm focus:outline-none focus:border-bourbon-gold transition-colors resize-y"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-bourbon-deep text-bourbon-cream text-xs font-semibold tracking-widest uppercase hover:bg-bourbon-deep/85 transition-colors cursor-pointer"
              >
                Save notes
              </button>
            </form>
          </section>
        </div>

        {/* Totals */}
        <aside>
          <div className="lg:sticky lg:top-6 bg-white border border-bourbon-deep/10 p-5 sm:p-6">
            <h2 className="font-[family-name:var(--font-playfair)] text-lg font-bold text-bourbon-deep mb-4 pb-4 border-b border-bourbon-deep/10">
              Totals
            </h2>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-bourbon-stone">
                <span>Subtotal (bottles)</span>
                <span className="text-bourbon-deep">${subtotal.toFixed(2)}</span>
              </div>
              {discountLines.map((l) => (
                <div
                  key={l.kind}
                  className="flex items-baseline justify-between gap-3 text-bourbon-gold font-semibold"
                >
                  <span><DiscountLabel label={l.label} /></span>
                  <span className="whitespace-nowrap">−${l.amount.toFixed(2)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between text-bourbon-stone">
                <span>{ship.label}</span>
                <span className="text-bourbon-deep">
                  {shippingCost > 0 ? `$${shippingCost.toFixed(2)}` : "Free"}
                </span>
              </div>
              {addOns.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between text-bourbon-stone"
                >
                  <span>{a.label}</span>
                  <span className="text-bourbon-deep">${a.price.toFixed(2)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between text-bourbon-stone">
                <span>Tax</span>
                <span className="text-bourbon-deep">${tax.toFixed(2)}</span>
              </div>
            </div>

            <div className="mt-5 pt-5 border-t border-bourbon-deep/10 flex items-baseline justify-between">
              <span className="text-bourbon-stone text-xs tracking-widest uppercase">
                Total
              </span>
              <span className="font-[family-name:var(--font-playfair)] text-3xl font-bold text-bourbon-deep">
                ${total.toFixed(2)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
