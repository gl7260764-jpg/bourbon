import Link from "next/link";
import type { Metadata } from "next";
import {
  EXPRESS_SHIPPING_COST,
  FLAT_SHIPPING_COST,
  FREE_SHIPPING_THRESHOLD,
} from "@/lib/commerce";

export const metadata: Metadata = {
  title: "Bourbon FAQ: Shipping, Allocation & Aging | Bourbon & Oak",
  description:
    "Answers to the most-asked Kentucky bourbon questions: state shipping restrictions, single barrel vs small batch, bottled-in-bond, allocated bottles, and storage.",
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "Bourbon FAQ — Shipping, Allocation, Aging & Tasting",
    description:
      "The most-asked Kentucky bourbon questions answered: shipping, single barrel, bottled-in-bond, allocated bottles, storage and proof.",
    type: "website",
    url: "/faq",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bourbon FAQ — Shipping, Allocation, Aging & Tasting",
    description:
      "The most-asked Kentucky bourbon questions answered.",
  },
  keywords: [
    "bourbon FAQ",
    "what is single barrel bourbon",
    "what is bottled in bond bourbon",
    "can you ship bourbon to my state",
    "how old to buy bourbon",
    "is bourbon gluten free",
    "what does allocated bourbon mean",
    "how to store bourbon",
    "proof vs ABV",
    "Kentucky straight bourbon definition",
    "difference between bourbon and whiskey",
    "what is mash bill",
  ],
};

type QA = {
  q: string;
  // a is JSX so we can include links and emphasis; we strip to plain text for JSON-LD
  a: React.ReactNode;
  // Plain-text version used by FAQPage schema (Google parses the answer text)
  text: string;
};

const faqs: QA[] = [
  {
    q: "Can you ship bourbon to my state?",
    text: "We ship bourbon to every U.S. state where it is legal to receive distilled spirits by mail. As of 2026 we do not ship to AL, AR, DE, KY, MS, RI, SD or UT — those states either prohibit direct-to-consumer alcohol shipping or require an in-state license we don't hold.",
    a: (
      <>
        We ship Kentucky bourbon to every U.S. state where it&apos;s legal to
        receive distilled spirits by mail. As of 2026 we do <em>not</em> ship
        to AL, AR, DE, KY, MS, RI, SD or UT — those states either prohibit
        direct-to-consumer alcohol shipping or require an in-state license we
        don&apos;t hold. See the full state-by-state breakdown on our{" "}
        <Link
          href="/shipping"
          className="text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors"
        >
          shipping page
        </Link>
        .
      </>
    ),
  },
  {
    q: "How old do you have to be to buy bourbon?",
    text: "You must be 21 or older to buy bourbon in the United States. We verify age on every order — first on this site, then again at delivery, where the carrier checks government-issued ID matching the order name.",
    a: (
      <>
        You must be 21 or older to buy bourbon in the United States. We verify
        age on every order — first on this site through our age gate, then
        again at delivery, where the carrier checks a government-issued ID
        matching the order name. If the recipient is not 21 or refuses to
        present ID, the carrier returns the package and we refund the bottles
        minus shipping.
      </>
    ),
  },
  {
    q: "What is single barrel bourbon?",
    text: "Single barrel bourbon is whiskey bottled from one specific cask, never married with other barrels. The barrel number, warehouse and often rick position appear on the label, so every bottle from that barrel will taste the same as every other — but a different single-barrel release from the same distillery can taste markedly different. Single barrel is the most personal expression in American whiskey.",
    a: (
      <>
        Single barrel bourbon is whiskey bottled from one specific cask, never
        married with other barrels. The barrel number, warehouse and often
        rick position appear on the label, so every bottle from that barrel
        will taste the same as every other from it — but a different
        single-barrel release from the same distillery can taste markedly
        different. Read our master distiller&apos;s{" "}
        <Link
          href="/blog/master-distiller-barrel-selection-guide"
          className="text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors"
        >
          guide to how single barrels are picked
        </Link>
        .
      </>
    ),
  },
  {
    q: "What is small batch bourbon?",
    text: "Small batch bourbon is a hand-married blend of a small number of barrels — typically 8 to 30, sometimes up to 100 — chosen for a consistent flavor profile. There is no legal definition; 'small batch' is a marketing term, but reputable distilleries use it to mean a deliberately curated mingling. Small batch bourbons are usually less expensive than single barrels and more consistent bottle-to-bottle.",
    a: (
      <>
        Small batch bourbon is a hand-married blend of a small number of
        barrels — typically 8 to 30, sometimes up to 100 — chosen for a
        consistent flavor profile. There is no legal definition; &quot;small
        batch&quot; is a marketing term, but reputable distilleries use it to
        mean a deliberately curated mingling. Small batch bourbons are usually
        less expensive than single barrels and more consistent bottle-to-bottle.
      </>
    ),
  },
  {
    q: "What is bottled-in-bond bourbon?",
    text: "Bottled-in-bond is a federally regulated whiskey category created by the Bottled-in-Bond Act of 1897. To carry the label, the bourbon must be: the product of one distillery, made by one master distiller, in one distilling season (Jan–Jun or Jul–Dec), aged in a federally bonded warehouse for at least four years, and bottled at exactly 100 proof. It's the strictest authenticity guarantee in American whiskey.",
    a: (
      <>
        Bottled-in-bond is a federally regulated whiskey category created by
        the{" "}
        <a
          href="https://www.ttb.gov/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors"
        >
          Bottled-in-Bond Act of 1897
        </a>
        . To carry the label, the bourbon must be: the product of one
        distillery, made by one master distiller, in one distilling season
        (January–June or July–December), aged in a federally bonded warehouse
        for at least four years, and bottled at exactly 100 proof. It&apos;s
        the strictest authenticity guarantee in American whiskey.
      </>
    ),
  },
  {
    q: "What does 'allocated' bourbon mean?",
    text: "An allocated bourbon is one where annual demand vastly exceeds annual supply, so the distillery rations bottles to retailers in fixed quotas. Pappy Van Winkle, E.H. Taylor Barrel Proof, William Larue Weller and George T. Stagg are the most famous examples. Allocated bottles usually sell out within hours of release at retail, which is why the secondary market exists.",
    a: (
      <>
        An allocated bourbon is one where annual demand vastly exceeds annual
        supply, so the distillery rations bottles to retailers in fixed
        quotas. <strong className="text-bourbon-deep">Pappy Van Winkle</strong>
        , <strong className="text-bourbon-deep">E.H. Taylor Barrel Proof</strong>,{" "}
        <strong className="text-bourbon-deep">William Larue Weller</strong> and{" "}
        <strong className="text-bourbon-deep">George T. Stagg</strong> are the
        most famous examples. Allocated bottles usually sell out within hours
        of release at retail. Get on our newsletter list to be notified when
        we receive an allocation.
      </>
    ),
  },
  {
    q: "How should I store bourbon?",
    text: "Store bourbon upright (not on its side — the high-proof spirit will degrade the cork), out of direct sunlight, at room temperature. An unopened bottle will last decades. Once opened, oxidation slowly changes the flavor; finish a bottle within 1–2 years for best taste. Half-empty bottles oxidize faster — transfer to a smaller bottle if you're a slow drinker.",
    a: (
      <>
        Store bourbon <strong className="text-bourbon-deep">upright</strong>{" "}
        (not on its side — the high-proof spirit will degrade the cork), out
        of direct sunlight, at room temperature. An unopened bottle will last
        decades. Once opened, oxidation slowly changes the flavor — finish a
        bottle within one to two years for best taste. Half-empty bottles
        oxidize faster, so transfer the remainder to a smaller bottle if
        you&apos;re a slow drinker.
      </>
    ),
  },
  {
    q: "Is bourbon gluten-free?",
    text: "Yes. Distillation removes the gluten protein from any grain mash, including bourbon's corn-rye-malt or corn-wheat-malt base. Bourbon is safe for people with celiac disease and gluten sensitivity. The TTB and the FDA both classify distilled spirits as gluten-free regardless of the source grain.",
    a: (
      <>
        Yes. Distillation removes the gluten protein from any grain mash,
        including bourbon&apos;s corn-rye-malt or corn-wheat-malt base.
        Bourbon is safe for people with celiac disease and gluten sensitivity.
        The TTB and the FDA both classify distilled spirits as gluten-free
        regardless of the source grain.
      </>
    ),
  },
  {
    q: "What's the difference between proof and ABV?",
    text: "Proof is exactly twice the ABV (alcohol by volume). A bourbon labeled '90 proof' is 45% ABV. The U.S. proof system was created so distillers could prove the alcohol content by 'gunpowder test' — soaking gunpowder in spirit and lighting it. 100 proof was the minimum strength at which the powder would still ignite.",
    a: (
      <>
        Proof is exactly twice the ABV (alcohol by volume). A bourbon labeled
        &quot;90 proof&quot; is 45% ABV. The U.S. proof system was created so
        distillers could <em>prove</em> the alcohol content by &quot;gunpowder
        test&quot; — soaking gunpowder in spirit and lighting it. 100 proof
        was the minimum strength at which the powder would still ignite.
      </>
    ),
  },
  {
    q: "What's the difference between bourbon and whiskey?",
    text: "All bourbon is whiskey, but not all whiskey is bourbon. Bourbon is a legally defined American whiskey that must be: made in the U.S., from a mash bill of at least 51% corn, distilled to no more than 160 proof, aged in NEW charred American oak barrels at no more than 125 proof entry, and bottled at no less than 80 proof. Scotch, Irish, Japanese and rye whiskeys don't meet those rules.",
    a: (
      <>
        All bourbon is whiskey, but not all whiskey is bourbon. Bourbon is a
        legally defined American whiskey that must be: made in the U.S., from
        a mash bill of at least 51% corn, distilled to no more than 160 proof,
        aged in <strong className="text-bourbon-deep">new</strong> charred
        American oak barrels at no more than 125 proof entry, and bottled at
        no less than 80 proof. Scotch, Irish, Japanese and most rye whiskeys
        don&apos;t meet those rules.
      </>
    ),
  },
  {
    q: "What is a mash bill?",
    text: "A mash bill is the grain recipe a distillery uses for a particular whiskey. For bourbon, the mash bill must be at least 51% corn; the remainder is typically rye and malted barley, or wheat and malted barley (a 'wheated' bourbon). High-rye bourbon tastes spicier and drier; wheated bourbon tastes softer and more honeyed. Same distillery, different mash bill, completely different bourbon.",
    a: (
      <>
        A mash bill is the grain recipe a distillery uses for a particular
        whiskey. For bourbon, the mash bill must be at least 51% corn; the
        remainder is typically rye and malted barley, or wheat and malted
        barley (a &quot;wheated&quot; bourbon). High-rye bourbon tastes
        spicier and drier; wheated bourbon tastes softer and more honeyed.
        Same distillery, different mash bill, completely different bourbon.
      </>
    ),
  },
  {
    q: "How long does bourbon have to be aged?",
    text: "There's no minimum aging requirement to call something 'bourbon,' but to call it 'straight bourbon' it must be aged at least two years. If aged less than four years, the age must be stated on the label. Bottled-in-bond bourbon requires four years. Most premium Kentucky bourbon ages 6–12 years; allocated bottles like Pappy Van Winkle 23 age more than two decades.",
    a: (
      <>
        There&apos;s no minimum aging requirement to call something
        &quot;bourbon,&quot; but to call it{" "}
        <strong className="text-bourbon-deep">&quot;straight bourbon&quot;</strong>{" "}
        it must be aged at least two years. If aged less than four years, the
        age must be stated on the label. Bottled-in-bond bourbon requires four
        years. Most premium Kentucky bourbon ages 6–12 years; allocated bottles
        like Pappy Van Winkle 23 age more than two decades.
      </>
    ),
  },
  {
    q: "Do you offer free shipping?",
    // Figures from lib/commerce, which checkout charges by. This answer said
    // "free over $250, otherwise $18–$32" long after checkout changed.
    text: `Yes — orders over $${FREE_SHIPPING_THRESHOLD} ship free within the continental United States. Below that, Regular shipping is a flat $${FLAT_SHIPPING_COST}, however many bottles you order. Express, delivered within 24–48 hours, is a flat $${EXPRESS_SHIPPING_COST} on any order. Allocated bottles ship in custom protective cartons.`,
    a: (
      <>
        Yes — orders over{" "}
        <strong className="text-bourbon-deep">${FREE_SHIPPING_THRESHOLD}</strong>{" "}
        ship free within the continental United States. Below that, Regular
        shipping is a flat ${FLAT_SHIPPING_COST}, however many bottles you
        order. Express, delivered within 24–48 hours, is a flat $
        {EXPRESS_SHIPPING_COST} on any order. Allocated bottles ship in custom
        protective cartons. Full details on the{" "}
        <Link
          href="/shipping"
          className="text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors"
        >
          shipping page
        </Link>
        .
      </>
    ),
  },
  {
    q: "What happens if my bottle arrives broken?",
    text: "Damaged-in-transit bottles are replaced free of charge. Photograph the package and the broken bottle, email support@bourbonoaklover.com within 7 days of delivery, and we'll ship a replacement at no cost. Full policy and how to file a claim is on our returns page.",
    a: (
      <>
        Damaged-in-transit bottles are replaced free of charge. Photograph the
        package and the broken bottle, email{" "}
        <a
          href="mailto:support@bourbonoaklover.com"
          className="text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors"
        >
          support@bourbonoaklover.com
        </a>{" "}
        within seven days of delivery, and we&apos;ll ship a replacement at
        no cost. Full policy on the{" "}
        <Link
          href="/returns"
          className="text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors"
        >
          returns page
        </Link>
        .
      </>
    ),
  },
  {
    q: "Can I send a bottle as a gift to someone else?",
    text: "Yes, but the recipient must be 21 or older and physically present to sign for it with government-issued photo ID. Carriers cannot leave spirits on a doorstep, with a neighbour, or in a parcel locker, and they will not release the package to anyone who cannot produce ID. Send to an address where an adult will be in during business hours — a workplace is usually more reliable than a home. We do not include prices in the box, and you can add a gift message at checkout.",
    a: (
      <>
        Yes — with one condition that catches people out. The recipient must be
        21 or older and <em>physically present</em> to sign with
        government-issued photo ID. Carriers cannot leave spirits on a
        doorstep, with a neighbour, or in a parcel locker, and they will not
        release the package to anyone who can&apos;t produce ID.
        <br />
        <br />
        So send it somewhere an adult will actually be during business hours —
        a workplace is often more reliable than a home address. We never
        include prices in the box, and you can add a gift message at checkout.
        If nobody is home, the carrier will reattempt, then hold the package
        for collection before returning it to us.
      </>
    ),
  },
  {
    q: "Is older bourbon always better?",
    text: "No. Bourbon stops changing the moment it leaves the barrel, so age only refers to time in oak, and more oak is not automatically better. Kentucky's climate ages whiskey quickly because of large temperature swings, and past roughly twelve to fifteen years many bourbons become dry, tannic and bitter as wood tannins overtake the spirit. Older bottles cost more because so little liquid survives evaporation, not because age guarantees quality. Some of the best-balanced bourbons are 8 to 12 years old.",
    a: (
      <>
        No — and this is the most expensive misconception in bourbon. Age
        refers only to time in oak, and bourbon stops changing the instant
        it&apos;s bottled. A 23 year old bottle opened today is exactly as old
        as it was on bottling day.
        <br />
        <br />
        Kentucky&apos;s climate ages whiskey fast, because big summer-to-winter
        temperature swings drive the spirit in and out of the wood. Past
        roughly twelve to fifteen years, many bourbons turn dry, tannic and
        bitter as wood tannin overtakes the spirit. Very old bottles command
        high prices mostly because evaporation leaves so little liquid behind
        — not because age guarantees quality. Plenty of the best-balanced
        bourbons we sell are 8 to 12 years old. See our{" "}
        <Link
          href="/blog/does-older-bourbon-mean-better"
          className="text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors"
        >
          guide to age statements
        </Link>
        .
      </>
    ),
  },
  {
    q: "Why does my bourbon look cloudy or have floating bits?",
    text: "Almost always because it is non-chill-filtered, which is a mark of quality rather than a fault. Fatty acids and esters that carry flavour stay in the whiskey instead of being filtered out, and they can come out of solution as a haze when the bourbon is chilled, served over ice, or stored somewhere cold. This is called chill haze and it is harmless — let the bottle return to room temperature and it clears. Small dark flecks are usually harmless barrel char. Contact us if the liquid smells wrong, the seal is damaged, or particles do not dissolve at room temperature.",
    a: (
      <>
        Almost always because the bourbon is <em>non-chill-filtered</em> — and
        that is a mark of quality, not a fault. Chill filtering removes fatty
        acids and esters that would otherwise cloud the whiskey when cold, but
        those compounds carry flavour and texture, so many of the best
        bottlings deliberately leave them in.
        <br />
        <br />
        When that whiskey gets cold — over ice, or stored somewhere chilly —
        those compounds come out of solution as a faint haze. It&apos;s called
        chill haze, it&apos;s harmless, and it clears once the bottle returns
        to room temperature. Small dark flecks are usually barrel char, also
        harmless.
        <br />
        <br />
        Do get in touch if the liquid smells sour or solventy, the seal or
        capsule is damaged, or particles don&apos;t dissolve at room
        temperature — those are different problems and we&apos;ll replace the
        bottle.
      </>
    ),
  },
];

export default function FAQPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.text,
      },
    })),
  };

  return (
    <main className="bg-bourbon-cream min-h-screen pt-24 sm:pt-32 pb-16 sm:pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10 sm:mb-14">
        <p className="text-bourbon-gold text-xs tracking-[0.3em] uppercase mb-3">
          Frequently Asked
        </p>
        <h1 className="font-[family-name:var(--font-playfair)] text-4xl sm:text-5xl md:text-6xl font-bold text-bourbon-deep leading-tight mb-3">
          Bourbon FAQ
        </h1>
        <div className="w-20 h-0.5 bg-bourbon-gold mb-5" />
        <p className="text-bourbon-stone max-w-2xl text-base sm:text-lg leading-relaxed">
          The most-asked questions about Kentucky bourbon — shipping rules by
          state, what single barrel and bottled-in-bond actually mean, why
          some bottles are allocated, and how to store bourbon so it lasts.
          Have a question we haven&apos;t answered? Email{" "}
          <a
            href="mailto:support@bourbonoaklover.com"
            className="text-bourbon-gold underline decoration-bourbon-gold/30 underline-offset-4 hover:decoration-bourbon-gold transition-colors"
          >
            support@bourbonoaklover.com
          </a>
          .
        </p>
      </header>

      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {faqs.map((faq, i) => (
          <article
            key={i}
            className="bg-white border border-bourbon-deep/10 p-5 sm:p-7"
          >
            <h2 className="font-[family-name:var(--font-playfair)] text-lg sm:text-xl font-bold text-bourbon-deep mb-3 leading-tight">
              {faq.q}
            </h2>
            <div className="text-bourbon-stone text-sm sm:text-base leading-relaxed">
              {faq.a}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
