import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { customerUnreadCount, mergeIntoPrimaryThread } from "@/lib/customer-chat";
import { customerChannel } from "@/lib/realtime";
import { getOrderWelcome } from "@/lib/order-welcome";
import { customerCanCancel } from "@/lib/order-cancel";
import {
  ORDER_STATUS_BADGE,
  ORDER_STATUS_LABEL,
  SETTLEMENT_LABEL,
} from "@/lib/order-status";
import AccountClient, {
  type AccountDetails,
  type AccountOrder,
} from "./AccountClient";

export const metadata = {
  title: "Your account | Bourbon & Oak",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string }>;
}) {
  const customer = await getCurrentCustomer();
  if (!customer) redirect("/account/login");

  /* Chat is one thread per person now. Any leftover per-order threads fold in
     on the first dashboard load, so nothing is stranded behind a surface the
     customer can no longer open. Idempotent — a no-op once merged. */
  await mergeIntoPrimaryThread(customer.id).catch((err) =>
    console.error("[account] thread merge failed:", err),
  );
  const unread = await customerUnreadCount(customer.id);

  // Match on the account link AND the email, so orders placed before accounts
  // existed (customerId is null on those) still show up for their owner.
  const orders = await prisma.order.findMany({
    where: {
      OR: [{ customerId: customer.id }, { email: customer.email }],
    },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });

  /* One query for every order's invoices rather than one per order. Voided
     invoices are excluded here: the customer keeps any copy already emailed to
     them, but we do not keep offering a document we have withdrawn. */
  const invoiceRows = await prisma.invoice.findMany({
    where: { orderId: { in: orders.map((o) => o.id) }, voidedAt: null },
    orderBy: { issuedAt: "desc" },
    select: {
      orderId: true,
      invoiceNumber: true,
      total: true,
      issuedAt: true,
      snapshot: true,
    },
  });
  const invoicesByOrder = new Map<string, AccountOrder["invoices"]>();
  for (const i of invoiceRows) {
    const list = invoicesByOrder.get(i.orderId) ?? [];
    list.push({
      number: i.invoiceNumber,
      total: Number(i.total),
      issuedAt: i.issuedAt.toISOString(),
      status: (i.snapshot as { status?: string } | null)?.status ?? "DUE",
    });
    invoicesByOrder.set(i.orderId, list);
  }

  const mapped: AccountOrder[] = orders.map((o) => ({
    orderNumber: o.orderNumber,
    placedAt: o.createdAt.toISOString(),
    status: o.status,
    statusLabel: ORDER_STATUS_LABEL[o.status],
    statusBadge: ORDER_STATUS_BADGE[o.status],
    settlementLabel:
      o.status === "PENDING" ? SETTLEMENT_LABEL[o.settlementState] : null,
    total: Number(o.total),
    itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
    items: o.items.map((i) => ({
      name: i.productName,
      image: i.productImage,
      ageLabel: i.ageLabel,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
    })),
    paymentDetails: o.paymentDetailsBody,
    paymentDetailsIssuedAt: o.paymentDetailsIssuedAt?.toISOString() ?? null,
    /* A receipt can only be uploaded once the buyer has actually been told
       where to send the money. Before that the upload box is not just useless,
       it invites a payment to nowhere. */
    canUploadProof:
      o.status === "PENDING" && o.paymentDetailsIssuedAt !== null,
    hasProof: o.paymentProofPublicId !== null,
    canCancel: customerCanCancel(o),
    hasOneTimeDiscount:
      o.subscriberDiscountEmail !== null || o.appInstallDiscountEmail !== null,
    invoices: invoicesByOrder.get(o.id) ?? [],
  }));

  const details: AccountDetails = {
    email: customer.email,
    fullName: customer.fullName ?? "",
    phone: customer.phone ?? "",
    addressLine1: customer.addressLine1 ?? "",
    addressLine2: customer.addressLine2 ?? "",
    city: customer.city ?? "",
    region: customer.region ?? "",
    postal: customer.postal ?? "",
    country: customer.country ?? "",
  };

  const { chat } = await searchParams;
  /* Whether the in-chat install button is offered at all. The button hides
     itself once the app is installed; this is the operator's switch for
     whether it is ever shown. */
  const { suggestInstall } = await getOrderWelcome();

  return (
    <AccountClient
      orders={mapped}
      details={details}
      unread={unread}
      customerChannelName={customerChannel(customer.id)}
      openChatOnLoad={chat === "1"}
      showInstallCta={suggestInstall}
    />
  );
}
