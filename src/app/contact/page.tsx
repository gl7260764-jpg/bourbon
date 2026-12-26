import type { Metadata } from "next";
import Link from "next/link";
import {
  EXPRESS_SHIPPING_COST,
  FLAT_SHIPPING_COST,
  FREE_SHIPPING_THRESHOLD,
  MIN_ORDER_TOTAL,
} from "@/lib/commerce";
import { SHOP } from "@/lib/locations";
import { SOCIAL_ICON_PATHS, SOCIAL_PROFILES } from "@/lib/social";
import ContactForm from "./ContactForm";
import OpenStatus from "./OpenStatus";

export const metadata: Metadata = {
  title: "Contact Bourbon & Oak | Bourbon Shop in Lexington, KY",
  description:
    "Contact Bourbon & Oak at 1999 Harrodsburg Rd, Lexington, KY: questions about a release, allocated bottles, an order or shipping. One business day reply.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact Bourbon & Oak",
    description:
      "Questions about a release, allocated bottles, an order or shipping. One business day reply.",
    url: "/contact",
    type: "website",
  },
};

/* One stroke weight, one grid, drawn here rather than pulled from a set that
   would ship a hundred unused glyphs. */
function Icon({
  path,
  className = "",
}: {
  path: React.ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`w-[18px] h-[18px] shrink-0 ${className}`}
    >
      {path}
    </svg>
  );
}

const MailIcon = (
  <>
    <rect x="2.5" y="4.5" width="19" height="15" />
    <path d="m3 6 9 6.5L21 6" />
  </>
);
const PinIcon = (
  <>
    <path d="M20 10.5c0 5.2-8 12-8 12s-8-6.8-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10.5" r="2.75" />
  </>
);
const ClockIcon = (
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </>
);
const PhoneIcon = (
  <>
    <path d="M7.5 3.5h-3a1.5 1.5 0 0 0-1.5 1.6c.45 6.9 6 12.45 12.9 12.9a1.5 1.5 0 0 0 1.6-1.5v-3a1.5 1.5 0 0 0-1.3-1.49l-2.2-.3a1.5 1.5 0 0 0-1.45.66l-.7 1.05a12.5 12.5 0 0 1-4.17-4.17l1.05-.7a1.5 1.5 0 0 0 .66-1.45l-.3-2.2A1.5 1.5 0 0 0 7.5 3.5Z" />
  </>
);

/* The brand marks are filled shapes, not line art like the icons above, so
   each path overrides the stroke defaults Icon sets. */
const socialIcon = (name: string) => (
  <path d={SOCIAL_ICON_PATHS[name]} fill="currentColor" stroke="none" />
);

/** A single way to reach us. Hairlines, not nested cards. */
function Channel({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4 py-5 first:pt-0 last:pb-0 border-b border-bourbon-deep/10 last:border-0">
      <span className="text-bourbon-gold mt-0.5">
        <Icon path={icon} />
      </span>
      <div className="min-w-0">
        <p className="text-bourbon-stone/80 text-[10px] tracking-[0.2em] uppercase mb-1.5">
          {label}
        </p>
        {children}
      </div>
    </div>
  );
}

const linkClass =
  "text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors";

/* The questions most notes are about, answered before anyone has to wait a
   business day. Figures come from lib/commerce, the same constants checkout
   charges by, so this cannot drift from the price the customer pays. */
function QuickAnswers() {
  return (
    <div className="mt-14 pt-10 border-t border-bourbon-deep/10">
      <h2 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl font-bold text-bourbon-deep">
        Quick answers
      </h2>
      <p className="text-bourbon-stone text-sm mt-2 mb-7">
        The questions we hear most. If yours is here, you won&apos;t need to
        wait for a reply.
      </p>
      <dl className="space-y-6 text-sm sm:text-base leading-relaxed">
        <div>
          <dt className="text-bourbon-deep font-semibold mb-1">Where is my order?</dt>
          <dd className="text-bourbon-stone">
            <Link href="/account/login" className={linkClass}>
              Sign in to your account
            </Link>{" "}
            with the email you ordered with. Your orders, their payment details
            and a message thread with us are all there, and it is the fastest
            way to ask about a specific order.
          </dd>
        </div>
        <div>
          <dt className="text-bourbon-deep font-semibold mb-1">What does shipping cost?</dt>
          <dd className="text-bourbon-stone">
            Orders start at ${MIN_ORDER_TOTAL}. Regular shipping is a flat $
            {FLAT_SHIPPING_COST} and free on orders over ${FREE_SHIPPING_THRESHOLD}.
            Express is a flat ${EXPRESS_SHIPPING_COST} and arrives within 24–48
            hours. An adult aged 21 or over must sign for every delivery with
            photo ID. The{" "}
            <Link href="/shipping" className={linkClass}>
              shipping page
            </Link>{" "}
            has the details.
          </dd>
        </div>
        <div>
          <dt className="text-bourbon-deep font-semibold mb-1">A bottle arrived broken</dt>
          <dd className="text-bourbon-stone">
            Photograph the box and the bottle, then email us within seven days
            of delivery with your order number. We ship a replacement at no
            cost, and you don&apos;t need to send the broken bottle back. See
            the{" "}
            <Link href="/returns" className={linkClass}>
              returns page
            </Link>{" "}
            for returning unopened bottles.
          </dd>
        </div>
        <div>
          <dt className="text-bourbon-deep font-semibold mb-1">
            When will an allocated bottle be back?
          </dt>
          <dd className="text-bourbon-stone">
            Allocated bottles reach us in small numbers, and many are released
            only once a year. Join our newsletter to hear when a new allocation
            arrives.
          </dd>
        </div>
        <div>
          <dt className="text-bourbon-deep font-semibold mb-1">Can I send a bottle as a gift?</dt>
          <dd className="text-bourbon-stone">
            Yes. The recipient must be 21 or over and there in person to sign
            with photo ID, so send it where an adult will be during the day.
            You can add a gift message at checkout, and we never put prices in
            the box.
          </dd>
        </div>
      </dl>
      <p className="text-bourbon-stone text-sm mt-8">
        More on ageing, proof and storage in our{" "}
        <Link href="/faq" className={linkClass}>
          bourbon FAQ
        </Link>
        .
      </p>
    </div>
  );
}

export default function ContactPage() {
  return (
    <main className="bg-bourbon-cream min-h-screen">
      <header className="relative bg-bourbon-deep text-bourbon-cream pt-28 sm:pt-36 overflow-hidden border-b border-bourbon-gold/30">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-20 w-[38rem] h-[38rem] rounded-full opacity-[0.13]"
          style={{
            background:
              "radial-gradient(circle, #D97706 0%, rgba(217,119,6,0.35) 42%, transparent 68%)",
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-14">
          <h1 className="animate-fade-up font-[family-name:var(--font-playfair)] text-4xl sm:text-5xl md:text-6xl font-bold leading-[1.05] text-bourbon-cream max-w-3xl">
            Talk to the cellar
          </h1>
          <p
            className="animate-fade-up text-bourbon-cream/70 text-base sm:text-lg leading-relaxed mt-5 max-w-xl"
            style={{ animationDelay: "80ms" }}
          >
            A question about a release, an allocated bottle, or where your order
            has got to — a person reads every note and answers within one
            business day.
          </p>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-10 lg:gap-16">
        <section>
          <h2 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl font-bold text-bourbon-deep">
            Send a note
          </h2>
          <p className="text-bourbon-stone text-sm mt-2 mb-7">
            Everything except the subject is required.
          </p>
          <ContactForm />
          <QuickAnswers />
        </section>

        {/* Not a second white panel — hairline-separated channels sitting
            directly on the page, so the form keeps the visual weight. */}
        <aside className="lg:sticky lg:top-28 lg:self-start lg:border-l lg:border-bourbon-deep/10 lg:pl-10">
          <h2 className="font-[family-name:var(--font-playfair)] text-xl font-bold text-bourbon-deep mb-1">
            Reach us directly
          </h2>
          <div className="mb-6">
            <OpenStatus />
          </div>

          <Channel icon={MailIcon} label="Email">
            <a
              href="mailto:support@bourbonoaklover.com"
              className="text-bourbon-deep font-semibold hover:text-bourbon-gold transition-colors break-words"
            >
              support@bourbonoaklover.com
            </a>
          </Channel>

          <Channel icon={PhoneIcon} label="Phone">
            {/* tel: keeps the digits only — a formatted href fails to dial on
                some Android handsets. The visible text stays readable. */}
            <a
              href="tel:+12706812429"
              className="text-bourbon-deep font-semibold hover:text-bourbon-gold transition-colors"
            >
              (270) 681-2429
            </a>
            <p className="text-bourbon-stone text-xs mt-1">
              During the hours below. Outside them, email reaches us faster.
            </p>
          </Channel>

          {SOCIAL_PROFILES.filter(
            (profile) => SOCIAL_ICON_PATHS[profile.name],
          ).map((profile) => (
            <Channel
              key={profile.name}
              icon={socialIcon(profile.name)}
              label={profile.name}
            >
              <a
                href={profile.url}
                target="_blank"
                rel="me noopener noreferrer"
                className="text-bourbon-deep font-semibold hover:text-bourbon-gold transition-colors break-words"
              >
                {profile.handle}
              </a>
              <p className="text-bourbon-stone text-xs mt-1">{profile.blurb}</p>
            </Channel>
          ))}

          <Channel icon={ClockIcon} label="Hours">
            <dl className="text-sm space-y-1">
              <div className="flex justify-between gap-4">
                <dt className="text-bourbon-stone">Mon – Fri</dt>
                <dd className="text-bourbon-deep tabular-nums">9am – 6pm ET</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-bourbon-stone">Saturday</dt>
                <dd className="text-bourbon-deep tabular-nums">
                  10am – 4pm ET
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-bourbon-stone">Sunday</dt>
                <dd className="text-bourbon-stone">Closed</dd>
              </div>
            </dl>
          </Channel>

          <Channel icon={PinIcon} label="Shop">
            <p className="text-bourbon-deep text-sm leading-relaxed">
              {SHOP.streetAddress}
              <br />
              {SHOP.addressLocality}, {SHOP.addressRegion} {SHOP.postalCode}
            </p>
            <p className="mt-2 text-bourbon-stone text-sm leading-relaxed">
              Online orders ship from here.
            </p>
          </Channel>
        </aside>
      </div>
    </main>
  );
}
