"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import DiscountLabel from "@/components/DiscountLabel";
import { MIN_ORDER_TOTAL } from "@/lib/commerce";
import {
  ADD_ONS,
  GIFT_NOTE_MAX_LENGTH,
  SHIPPING_CHOICES,
  fromCents,
  priceOrder,
  shippingCostFor,
  toCents,
  type ShippingChoice,
} from "@/lib/order-pricing";
import type { OrderEditResult } from "@/lib/order-edit";
import { saveOrderEdit } from "./actions";

/**
 * The Items section of the order page, with an editor for unpaid orders.
 *
 * Read-only it shows the server-rendered table it is given as children.
 * Editing, it lists the lines with quantity steppers, lets the operator add a
 * bottle from the catalogue, change shipping and add-ons, and previews the new
 * total with the same priceOrder() the server will use, so the figure shown
 * before saving is the figure that gets saved.
 */

export interface EditableItem {
  id: string;
  productId: string | null;
  name: string;
  image: string;
  ageLabel: string | null;
  unitPrice: number;
  quantity: number;
  isCase: boolean;
}

export interface CatalogueBottle {
  id: string;
  name: string;
  image: string;
  ageLabel: string | null;
  bottlePrice: number;
  casePrice: number | null;
  bottlesPerCase: number | null;
  soldOut: boolean;
}

export interface EditOrderData {
  orderId: string;
  email: string;
  editable: boolean;
  items: EditableItem[];
  shipping: ShippingChoice;
  mysteryBox: boolean;
  giftNote: boolean;
  giftNoteMessage: string;
  /** This order spent the one-time discount, so it is priced in again. */
  subscriber: boolean;
  appInstall: boolean;
  paymentRate: number;
  paymentLabel: string | null;
  hasPaymentDetails: boolean;
  total: number;
}

interface Line {
  key: string;
  itemId?: string;
  productId: string | null;
  isCase: boolean;
  name: string;
  image: string;
  ageLabel: string | null;
  unitPrice: number;
  quantity: number;
}

const MAX_QTY = 99;
const money = (n: number) => `$${n.toFixed(2)}`;

function linesFrom(items: EditableItem[]): Line[] {
  return items.map((i) => ({
    key: i.id,
    itemId: i.id,
    productId: i.productId,
    isCase: i.isCase,
    name: i.name,
    image: i.image,
    ageLabel: i.ageLabel,
    unitPrice: i.unitPrice,
    quantity: i.quantity,
  }));
}

function describeSave(r: Extract<OrderEditResult, { ok: true }>, email: string): string {
  const parts = [`Saved. New total ${money(r.total)}.`];
  if (r.invoiceNumber) {
    const sent: string[] = [];
    const failed: string[] = [];
    if (r.delivery?.email.attempted) {
      if (r.delivery.email.ok) sent.push(`emailed to ${r.delivery.email.to ?? email}`);
      else failed.push(`the email failed (${r.delivery.email.error ?? "unknown error"})`);
    }
    if (r.delivery?.chat.attempted) {
      if (r.delivery.chat.ok) sent.push("posted in their chat");
      else failed.push(`the chat post failed (${r.delivery.chat.error ?? "unknown error"})`);
    }
    parts.push(
      sent.length
        ? `Invoice ${r.invoiceNumber} ${sent.join(" and ")}.`
        : `Invoice ${r.invoiceNumber} issued, not sent.`,
    );
    if (failed.length) parts.push(`But ${failed.join(" and ")} — resend it from the Invoices panel.`);
  }
  return parts.join(" ");
}

export default function EditOrderPanel({
  data,
  catalogue,
  children,
}: {
  data: EditOrderData;
  catalogue: CatalogueBottle[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [shipping, setShipping] = useState<ShippingChoice>(data.shipping);
  const [mysteryBox, setMysteryBox] = useState(data.mysteryBox);
  const [giftNote, setGiftNote] = useState(data.giftNote);
  const [giftNoteMessage, setGiftNoteMessage] = useState(data.giftNoteMessage);
  const [sendEmail, setSendEmail] = useState(true);
  const [sendChat, setSendChat] = useState(true);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  function startEditing() {
    setLines(linesFrom(data.items));
    setShipping(data.shipping);
    setMysteryBox(data.mysteryBox);
    setGiftNote(data.giftNote);
    setGiftNoteMessage(data.giftNoteMessage);
    setSendEmail(true);
    setSendChat(true);
    setQuery("");
    setError(null);
    setNotice(null);
    setEditing(true);
  }

  function setQuantity(key: string, quantity: number) {
    const q = Math.min(MAX_QTY, Math.max(1, Math.floor(quantity) || 1));
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, quantity: q } : l)));
  }

  function removeLine(key: string) {
    setLines((ls) => ls.filter((l) => l.key !== key));
  }

  function addBottle(p: CatalogueBottle, isCase: boolean) {
    setLines((ls) => {
      // The same bottle already on the order just gets one more.
      const same = ls.find((l) => l.productId === p.id && l.isCase === isCase);
      if (same) {
        return ls.map((l) =>
          l === same ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + 1) } : l,
        );
      }
      return [
        ...ls,
        {
          key: `new:${p.id}:${isCase ? "case" : "bottle"}`,
          productId: p.id,
          isCase,
          name: isCase && p.bottlesPerCase ? `${p.name} — Case of ${p.bottlesPerCase}` : p.name,
          image: p.image,
          ageLabel: p.ageLabel,
          unitPrice: isCase && p.casePrice !== null ? p.casePrice : p.bottlePrice,
          quantity: 1,
        },
      ];
    });
    setQuery("");
  }

  const subtotalCents = lines.reduce((n, l) => n + toCents(l.unitPrice) * l.quantity, 0);
  const pricing = priceOrder({
    subtotal: fromCents(subtotalCents),
    shipping,
    mysteryBox,
    giftNote,
    subscriber: data.subscriber,
    appInstall: data.appInstall,
    paymentRate: data.paymentRate,
    paymentLabel: data.paymentLabel,
  });

  const q = query.trim().toLowerCase();
  const matches = q
    ? catalogue.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 8)
    : [];

  async function save() {
    if (lines.length === 0) {
      setError("An order needs at least one bottle. To drop everything, cancel the order instead.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await saveOrderEdit(data.orderId, {
        lines: lines.map((l) =>
          l.itemId
            ? { itemId: l.itemId, quantity: l.quantity }
            : { productId: l.productId ?? undefined, isCase: l.isCase, quantity: l.quantity },
        ),
        shipping,
        mysteryBox,
        giftNote,
        giftNoteMessage,
        send: { email: sendEmail, chat: sendChat },
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setNotice(
        r.warning
          ? { tone: "warn", text: `Saved. New total ${money(r.total)}. ${r.warning}` }
          : { tone: "ok", text: describeSave(r, data.email) },
      );
      setEditing(false);
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Nothing was saved — try again.");
    } finally {
      setBusy(false);
    }
  }

  const saveLabel =
    sendEmail || sendChat ? "Save & send new invoice" : "Save & issue new invoice";

  return (
    <section className="bg-white border border-bourbon-deep/10 overflow-hidden">
      <div className="px-5 py-4 border-b border-bourbon-deep/10 flex items-center justify-between gap-3">
        <h2 className="font-[family-name:var(--font-playfair)] text-lg font-bold text-bourbon-deep">
          {editing ? "Edit items" : "Items"}
        </h2>
        {data.editable && !editing && (
          <button
            type="button"
            onClick={startEditing}
            className="px-3 py-1.5 border border-bourbon-deep/20 text-bourbon-deep text-[10px] font-semibold tracking-widest uppercase hover:border-bourbon-gold hover:text-bourbon-gold transition-colors cursor-pointer"
          >
            Edit order
          </button>
        )}
      </div>

      {notice && !editing && (
        <p
          role="status"
          className={`px-5 py-3 text-sm border-b ${
            notice.tone === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-amber-50 text-amber-900 border-amber-200"
          }`}
        >
          {notice.text}
        </p>
      )}

      {!editing ? (
        children
      ) : (
        <div className="p-5 space-y-6">
          {/* Lines */}
          {lines.length === 0 ? (
            <p className="text-bourbon-stone text-sm">
              No bottles left. Add one below, or cancel the order instead.
            </p>
          ) : (
            <ul className="divide-y divide-bourbon-deep/[0.06] border-y border-bourbon-deep/[0.06]">
              {lines.map((l) => (
                <li key={l.key} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="relative w-12 h-12 shrink-0 bg-bourbon-deep/5 overflow-hidden">
                    {l.image ? (
                      <Image src={l.image} alt="" fill className="object-cover" sizes="48px" unoptimized />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="text-bourbon-deep text-sm font-semibold leading-tight">
                      {l.name}
                      {!l.itemId && (
                        <span className="ml-2 align-middle px-1.5 py-0.5 bg-bourbon-gold/15 text-amber-800 text-[9px] font-bold tracking-widest uppercase">
                          Added
                        </span>
                      )}
                    </p>
                    <p className="text-bourbon-stone text-xs mt-0.5 tabular-nums">
                      {money(l.unitPrice)} each
                      {l.ageLabel ? ` · ${l.ageLabel}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center border border-bourbon-deep/15">
                    <button
                      type="button"
                      onClick={() => setQuantity(l.key, l.quantity - 1)}
                      disabled={l.quantity <= 1}
                      aria-label={`One fewer ${l.name}`}
                      className="w-8 h-8 text-bourbon-deep hover:bg-bourbon-deep/5 disabled:opacity-30 cursor-pointer"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_QTY}
                      value={l.quantity}
                      onChange={(e) => setQuantity(l.key, Number(e.target.value))}
                      aria-label={`Quantity of ${l.name}`}
                      className="w-11 h-8 text-center text-sm text-bourbon-deep tabular-nums border-x border-bourbon-deep/15 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity(l.key, l.quantity + 1)}
                      disabled={l.quantity >= MAX_QTY}
                      aria-label={`One more ${l.name}`}
                      className="w-8 h-8 text-bourbon-deep hover:bg-bourbon-deep/5 disabled:opacity-30 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <span className="w-24 text-right font-[family-name:var(--font-playfair)] font-bold text-bourbon-deep tabular-nums">
                    {money(l.unitPrice * l.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeLine(l.key)}
                    aria-label={`Remove ${l.name}`}
                    className="w-8 h-8 text-bourbon-stone hover:text-red-700 transition-colors cursor-pointer"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Add a bottle */}
          <div>
            <label
              htmlFor="edit-order-add"
              className="block text-bourbon-stone text-[10px] tracking-widest uppercase mb-2"
            >
              Add a bottle
            </label>
            <input
              id="edit-order-add"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the catalogue by name…"
              autoComplete="off"
              className="w-full bg-white border border-bourbon-deep/15 px-3 py-2.5 text-bourbon-deep text-sm focus:outline-none focus:border-bourbon-gold transition-colors"
            />
            {q && (
              <ul className="mt-1 border border-bourbon-deep/10 divide-y divide-bourbon-deep/[0.06] max-h-72 overflow-y-auto">
                {matches.length === 0 ? (
                  <li className="px-3 py-2.5 text-bourbon-stone text-sm">
                    No bottle matches &ldquo;{query.trim()}&rdquo;.
                  </li>
                ) : (
                  matches.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                      <span className="min-w-0 flex-1 basis-40 text-bourbon-deep text-sm">
                        {p.name}
                        {p.soldOut && (
                          <span className="ml-2 text-[9px] font-bold tracking-widest uppercase text-red-700">
                            Sold out
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => addBottle(p, false)}
                        className="px-2.5 py-1 border border-bourbon-deep/20 text-bourbon-deep text-[11px] font-semibold tabular-nums hover:border-bourbon-gold hover:text-bourbon-gold transition-colors cursor-pointer"
                      >
                        + Bottle {money(p.bottlePrice)}
                      </button>
                      {p.casePrice !== null && p.bottlesPerCase !== null && (
                        <button
                          type="button"
                          onClick={() => addBottle(p, true)}
                          className="px-2.5 py-1 border border-bourbon-deep/20 text-bourbon-deep text-[11px] font-semibold tabular-nums hover:border-bourbon-gold hover:text-bourbon-gold transition-colors cursor-pointer"
                        >
                          + Case of {p.bottlesPerCase} {money(p.casePrice)}
                        </button>
                      )}
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>

          {/* Shipping and add-ons */}
          <div className="grid gap-5 sm:grid-cols-2">
            <fieldset>
              <legend className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-2">
                Shipping
              </legend>
              <div className="space-y-2">
                {(Object.keys(SHIPPING_CHOICES) as ShippingChoice[]).map((c) => {
                  const cost = shippingCostFor(c, fromCents(subtotalCents));
                  return (
                    <label key={c} className="flex items-center gap-2.5 text-sm text-bourbon-deep cursor-pointer">
                      <input
                        type="radio"
                        name="edit-order-shipping"
                        checked={shipping === c}
                        onChange={() => setShipping(c)}
                        className="accent-bourbon-gold"
                      />
                      <span className="flex-1">{SHIPPING_CHOICES[c].label}</span>
                      <span className="tabular-nums text-bourbon-stone">
                        {cost > 0 ? money(cost) : "Free"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-2">
                Extras
              </legend>
              <div className="space-y-2">
                <label className="flex items-center gap-2.5 text-sm text-bourbon-deep cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mysteryBox}
                    onChange={(e) => setMysteryBox(e.target.checked)}
                    className="accent-bourbon-gold"
                  />
                  <span className="flex-1">{ADD_ONS["mystery-box"].title}</span>
                  <span className="tabular-nums text-bourbon-stone">
                    {money(ADD_ONS["mystery-box"].price)}
                  </span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-bourbon-deep cursor-pointer">
                  <input
                    type="checkbox"
                    checked={giftNote}
                    onChange={(e) => setGiftNote(e.target.checked)}
                    className="accent-bourbon-gold"
                  />
                  <span className="flex-1">{ADD_ONS["gift-note"].title}</span>
                  <span className="tabular-nums text-bourbon-stone">
                    {money(ADD_ONS["gift-note"].price)}
                  </span>
                </label>
              </div>
            </fieldset>
          </div>
          {giftNote && (
            <div>
              <label
                htmlFor="edit-order-gift-note"
                className="block text-bourbon-stone text-[10px] tracking-widest uppercase mb-2"
              >
                Gift note message
              </label>
              <textarea
                id="edit-order-gift-note"
                rows={3}
                maxLength={GIFT_NOTE_MAX_LENGTH}
                value={giftNoteMessage}
                onChange={(e) => setGiftNoteMessage(e.target.value)}
                className="w-full bg-white border border-bourbon-deep/15 px-3 py-2.5 text-bourbon-deep text-sm focus:outline-none focus:border-bourbon-gold transition-colors resize-y"
              />
              <p className="text-bourbon-stone/80 text-[11px] text-right tabular-nums">
                {giftNoteMessage.length}/{GIFT_NOTE_MAX_LENGTH}
              </p>
            </div>
          )}

          {/* New totals, priced as the server will price them */}
          <div className="bg-bourbon-deep/[0.03] border border-bourbon-deep/10 p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-bourbon-stone">
              <span>Subtotal (bottles)</span>
              <span className="text-bourbon-deep tabular-nums">{money(pricing.subtotal)}</span>
            </div>
            {pricing.discountLines.map((l) => (
              <div key={l.kind} className="flex items-baseline justify-between gap-3 text-bourbon-gold font-semibold">
                <span><DiscountLabel label={l.label} /></span>
                <span className="whitespace-nowrap tabular-nums">−{money(l.amount)}</span>
              </div>
            ))}
            <div className="flex justify-between text-bourbon-stone">
              <span>{SHIPPING_CHOICES[shipping].label}</span>
              <span className="text-bourbon-deep tabular-nums">
                {pricing.shippingCost > 0 ? money(pricing.shippingCost) : "Free"}
              </span>
            </div>
            {pricing.addOnLines.map((a) => (
              <div key={a.id} className="flex justify-between text-bourbon-stone">
                <span>{a.label}</span>
                <span className="text-bourbon-deep tabular-nums">{money(a.price)}</span>
              </div>
            ))}
            <div className="flex items-baseline justify-between pt-2.5 mt-1 border-t border-bourbon-deep/10">
              <span className="text-bourbon-stone text-xs tracking-widest uppercase">New total</span>
              <span className="tabular-nums">
                {pricing.total !== data.total && (
                  <span className="text-bourbon-stone line-through mr-2 text-sm">{money(data.total)}</span>
                )}
                <span className="font-[family-name:var(--font-playfair)] text-2xl font-bold text-bourbon-deep">
                  {money(pricing.total)}
                </span>
              </span>
            </div>
            {pricing.subtotal > 0 && pricing.subtotal < MIN_ORDER_TOTAL && (
              <p className="text-amber-800 text-xs pt-1">
                Below the ${MIN_ORDER_TOTAL} checkout minimum. You can still save it.
              </p>
            )}
          </div>

          {/* Send */}
          <fieldset>
            <legend className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-2">
              Send the new invoice
            </legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <label className="flex items-center gap-2 text-sm text-bourbon-deep cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="accent-bourbon-gold"
                />
                By email to {data.email}
              </label>
              <label className="flex items-center gap-2 text-sm text-bourbon-deep cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendChat}
                  onChange={(e) => setSendChat(e.target.checked)}
                  className="accent-bourbon-gold"
                />
                In their chat
              </label>
            </div>
            <p className="text-bourbon-stone/80 text-xs mt-2">
              Saving voids the current invoice and issues a new one for the new total.
              {data.hasPaymentDetails &&
                " The payment details you sent stay as they are; if they quote an amount, re-issue them."}
            </p>
          </fieldset>

          {error && (
            <p role="alert" className="text-red-700 text-sm">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy || lines.length === 0}
              className="px-5 py-2.5 bg-bourbon-gold text-bourbon-deep text-xs font-semibold tracking-widest uppercase hover:bg-bourbon-amber disabled:opacity-50 transition-colors cursor-pointer"
            >
              {busy ? "Saving…" : saveLabel}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={busy}
              className="px-5 py-2.5 border border-bourbon-deep/20 text-bourbon-deep text-xs font-semibold tracking-widest uppercase hover:border-bourbon-deep/50 transition-colors cursor-pointer"
            >
              Discard changes
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
