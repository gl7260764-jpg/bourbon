// Location / visitor landing pages.
//
// Bourbon & Oak has TWO physical sites and no more: the distillery at 1876 Oak
// Barrel Lane, Bardstown KY, and the shop at 1999 Harrodsburg Rd, Lexington KY,
// where online orders ship from. Everything here must stay consistent with
// that. A page for a city we do not operate in is written as a *catchment* page
// ("we are 40 miles south of you, here is how to get here"), never as another
// storefront: inventing branch locations misleads customers and is exactly the
// pattern Google's local spam policy targets.
//
// To add a location: append to LOCATIONS. /visit/[city] and the sitemap pick it
// up automatically.

export type LocationFaq = { question: string; answer: string };

export type LocationSection = {
  heading: string;
  paragraphs: string[];
  list?: string[];
};

export type Location = {
  slug: string;
  /** ISO date this page's copy last changed. Drives <lastmod> in the sitemap —
      never let it predate publication, or crawlers deprioritise a new page. */
  updatedAt: string;
  /** City this page targets — not necessarily where we are. */
  city: string;
  /** True when the physical distillery is in this city. */
  isPrimarySite: boolean;
  /** One-line summary for the /visit index card. Falls back to metaDescription. */
  cardSummary?: string;
  /** Short distance/drive line for the /visit index card, e.g.
      "59 miles · about 1 hr 5 min". For the primary site this is the address
      instead — there is no drive. */
  driveNote?: string;
  title: string;
  h1: string;
  subtitle: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  heroImage: string;
  heroAlt: string;
  intro: string[];
  sections: LocationSection[];
  faq: LocationFaq[];
};

// The one real site. Used for NAP consistency across every location page and
// the Organization schema in layout.tsx — these must never disagree.
export const DISTILLERY = {
  name: "Bourbon & Oak Distillery",
  streetAddress: "1876 Oak Barrel Lane",
  addressLocality: "Bardstown",
  addressRegion: "KY",
  postalCode: "40004",
  addressCountry: "US",
  telephone: "+1-270-681-2429",
  email: "support@bourbonoaklover.com",
  latitude: "37.8095",
  longitude: "-85.4669",
} as const;

// The shop, the second real site: online orders are packed and shipped from
// here and post reaches us here, so it is the seller address on invoices and
// the postal address in email footers. It shares the distillery's phone and
// email, one support desk for both. No coordinates: none are on record, and a
// guessed map pin is worse than none.
export const SHOP = {
  streetAddress: "1999 Harrodsburg Rd",
  addressLocality: "Lexington",
  addressRegion: "KY",
  postalCode: "40503",
  addressCountry: "US",
} as const;

type StreetAddress = {
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
};

/** One line, e.g. "1999 Harrodsburg Rd, Lexington, KY 40503". */
export function addressLine(a: StreetAddress): string {
  return `${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}`;
}

/** The postal address printed at the foot of every email we send. */
export const POSTAL_LINE = `Bourbon & Oak, ${addressLine(SHOP)}`;

/* TODO (owner): no opening hours are published anywhere on the site, so none
   are emitted in schema. Publishing wrong hours is worse than publishing none —
   Google surfaces them directly in the local panel. Add real hours here and
   wire them into `openingHoursSpecification` when you have them. */

export const LOCATIONS: Location[] = [
  {
    slug: "bardstown",
    updatedAt: "2026-08-16",
    city: "Bardstown",
    isPrimarySite: true,
    cardSummary:
      "The distillery itself — the stills, the rickhouses and the tasting room, on the same ground since 1876.",
    driveNote: "1876 Oak Barrel Lane · free on-site parking",
    title: "Visit the Distillery in Bardstown",
    h1: "Visit Our Distillery in Bardstown, Kentucky",
    subtitle:
      "Six generations of bourbon, made and matured on the same ground since 1876 — in the town that calls itself the Bourbon Capital of the World.",
    metaTitle: "Bourbon Distillery in Bardstown, KY | Visit Bourbon & Oak",
    metaDescription:
      "Visit Bourbon & Oak in Bardstown, Kentucky — address, directions, parking, what to see on site, and how the distillery fits into the Kentucky Bourbon Trail.",
    keywords: [
      "bourbon distillery Bardstown",
      "Bardstown Kentucky bourbon",
      "distillery near me Bardstown",
      "Bourbon Capital of the World",
      "Kentucky Bourbon Trail Bardstown",
      "things to do in Bardstown Kentucky",
      "bourbon tasting Bardstown",
      "Bardstown distillery tours",
    ],
    heroImage: "/visit-shop.webp",
    heroAlt:
      "Backlit shelves of Kentucky bourbon in the Bourbon & Oak tasting room in Bardstown",
    intro: [
      "Bardstown has a fair claim to being the most concentrated square mileage of whiskey-making anywhere on earth. Within a short drive of our gate there are more working distilleries than most countries manage, and the town has been shipping bourbon since long before it was fashionable. We have been part of that since 1876, on the same ground, under the same family.",
      "This page covers the practical side of coming to see us: where we are, how to get here, what is actually on site, and what else is worth your time while you are in town.",
    ],
    sections: [
      {
        heading: "Where We Are",
        paragraphs: [
          "The distillery sits on the edge of Bardstown, a few minutes from the town square. The rickhouses are visible from the road — if you can see the black-stained warehouse roofs, you have found us.",
        ],
        list: [
          "1876 Oak Barrel Lane, Bardstown, KY 40004",
          "Phone: (270) 681-2429",
          "Email: support@bourbonoaklover.com",
          "Free on-site parking, including coach and RV spaces",
        ],
      },
      {
        heading: "Getting Here",
        paragraphs: [
          "Bardstown is roughly 40 miles south-east of Louisville — about a 45 minute drive on a clear run. From Louisville, take I-65 south and join the Bluegrass Parkway east, or follow KY-245 through the heart of the bourbon country if you would rather see the landscape than the interstate.",
          "From Lexington the drive is a little over an hour west along the Bluegrass Parkway. The nearest commercial airport is Louisville Muhammad Ali International (SDF), about 45 minutes away; there is no public transport that reaches us, so plan on a car or a booked tour coach.",
        ],
      },
      {
        heading: "What Is On Site",
        paragraphs: [
          "This is a working distillery rather than a visitor centre with a still parked outside for photographs. Depending on the day and the season you may walk past an active fermenter, a running column still, or a crew dumping barrels.",
        ],
        list: [
          "The mash floor and still house, in operation on production days",
          "Rickhouse No. 7, our newest warehouse, holding 20,000 barrels",
          "The tasting room, where flights are poured at cask strength and proofed side by side",
          "The bottling line and single-barrel selection room",
        ],
      },
      {
        heading: "Tours and Tastings",
        paragraphs: [
          "Everything on site runs by advance booking rather than walk-up, because the rickhouse walks are capped at small numbers and the barrel-pick experience takes half a day. Tour options, durations and current pricing are listed in full on the tours page.",
        ],
      },
      {
        heading: "While You Are In Bardstown",
        paragraphs: [
          "You are unlikely to have come all this way for one distillery, and we would not pretend you should. Bardstown packs an unusual amount into a small town.",
        ],
        list: [
          "My Old Kentucky Home State Park, the house behind the state song, ten minutes from us",
          "The Oscar Getz Museum of Whiskey History on the old Spalding Hall site",
          "The Bardstown town square, worth an hour on foot for the architecture alone",
          "Several other Kentucky Bourbon Trail stops within a fifteen minute drive",
        ],
      },
    ],
    faq: [
      {
        question: "Where is Bourbon & Oak located?",
        answer:
          "At 1876 Oak Barrel Lane, Bardstown, Kentucky 40004, on the edge of town a few minutes from the square. There is free on-site parking including coach and RV spaces.",
      },
      {
        question: "How far is Bardstown from Louisville?",
        answer:
          "About 40 miles south-east, or roughly a 45 minute drive. Take I-65 south to the Bluegrass Parkway east, or follow KY-245 for the scenic route through bourbon country.",
      },
      {
        question: "Do I need to book a tour in advance?",
        answer:
          "Yes. Rickhouse walks are capped at small group sizes and the private barrel-pick experience takes most of a day, so everything runs by advance booking rather than walk-up.",
      },
      {
        question: "Is Bourbon & Oak on the Kentucky Bourbon Trail?",
        answer:
          "We sit in Bardstown, the town at the centre of the Trail, with several other stops within a fifteen minute drive. Most visitors build us into a Bardstown day rather than treating us as a standalone trip.",
      },
      {
        question: "Can I buy allocated bottles at the distillery?",
        answer:
          "Allocated releases such as the Buffalo Trace Antique Collection arrive in fixed quantities that cannot be increased, so availability at the gate changes constantly. Current stock is listed in the online collection.",
      },
      {
        question: "Is the distillery accessible?",
        answer:
          "The tasting room, bottling line and parking are step-free. Rickhouse floors are reached by stairs and the surfaces are uneven working warehouse floors, so please call ahead on (270) 681-2429 and we will plan a route that works.",
      },
    ],
  },
  {
    slug: "louisville",
    updatedAt: "2026-08-16",
    city: "Louisville",
    isPrimarySite: false,
    cardSummary:
      "The shortest run into bourbon country, and the reason most Louisville visitors end up in Bardstown anyway.",
    driveNote: "40 miles · about 45 min via I-65 and the Bluegrass Parkway",
    title: "Bourbon Distillery Near Louisville",
    h1: "A Kentucky Distillery 45 Minutes From Louisville",
    subtitle:
      "We are not in Louisville — we are in Bardstown, and that drive south is the best hour you will spend on a bourbon trip.",
    metaTitle: "Bourbon Distillery Near Louisville, KY | Bourbon & Oak",
    metaDescription:
      "Looking for a bourbon distillery near Louisville? Bourbon & Oak is 40 miles south in Bardstown — directions, drive time, and how to build a day trip from the city.",
    keywords: [
      "bourbon distillery near Louisville",
      "distillery day trip from Louisville",
      "Louisville bourbon tour",
      "Kentucky Bourbon Trail from Louisville",
      "bourbon tasting near Louisville",
      "Bardstown from Louisville",
      "things to do near Louisville Kentucky",
    ],
    heroImage: "/blog-btac.webp",
    heroAlt:
      "Kentucky bourbon poured at a distillery tasting room bar within driving distance of Louisville",
    intro: [
      "Let us be straightforward about this, because plenty of pages like this one are not: Bourbon & Oak does not have a Louisville location. Our distillery is in Bardstown, about 40 miles south-east of the city.",
      "That matters less than you might think. Almost nobody making bourbon at any scale is inside Louisville city limits, and the drive south is short, genuinely scenic, and passes through the densest concentration of working distilleries in the world. This page is about making that trip worth doing.",
    ],
    sections: [
      {
        heading: "The Drive From Louisville",
        paragraphs: [
          "Roughly 40 miles, and about 45 minutes without traffic. Two sensible routes: I-65 south then the Bluegrass Parkway east, which is quickest, or KY-245 south-east, which is slower by ten minutes and considerably better looking — rolling farmland, horse fence and rickhouses on the ridgelines.",
          "If you are flying in, Louisville Muhammad Ali International (SDF) is the closest airport and the drive from the terminal is much the same. There is no train or bus that reaches Bardstown, so hire a car or book onto a tour coach.",
        ],
      },
      {
        heading: "Building a Day Trip",
        paragraphs: [
          "A Louisville-based bourbon day works best if you stop chasing distilleries and pick a cluster. Bardstown is the obvious one, because you can walk between several and still be back in the city for dinner.",
        ],
        list: [
          "Leave Louisville mid-morning — most distillery tours start on the hour and the roads are quiet after nine",
          "Book two tours, not four. Three hours of rickhouse walking is plenty, and tasting flights compound",
          "Eat in Bardstown rather than driving back hungry; the square has more than it looks like it should",
          "Nominate a driver before the first pour. Kentucky's limits are not generous and the road back is rural and dark",
        ],
      },
      {
        heading: "Why Bardstown Rather Than Whiskey Row",
        paragraphs: [
          "Louisville's Whiskey Row is genuinely good, and if you only have an afternoon it is the sensible choice. What it cannot give you is scale. The experience that changes how people think about bourbon is standing on the upper floor of a working rickhouse in August, where the heat is brutal, the air is thick with evaporating whiskey, and you can hear the barrels working.",
          "That is not something a downtown visitor centre can reproduce, and it is the reason the drive is worth making.",
        ],
      },
      {
        heading: "Shipping to Louisville and Beyond",
        paragraphs: [
          "If the trip is not happening this time, we ship. Kentucky permits direct-to-consumer alcohol shipping, so orders reach Louisville addresses without difficulty. Rules elsewhere vary considerably by state, and a handful prohibit it outright.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a bourbon distillery in Louisville?",
        answer:
          "There are several downtown visitor experiences on Whiskey Row, but most large-scale production sits outside the city. Bourbon & Oak is in Bardstown, about 40 miles south-east and a 45 minute drive.",
      },
      {
        question:
          "How long does it take to drive from Louisville to Bardstown?",
        answer:
          "Roughly 45 minutes on a clear run. I-65 south to the Bluegrass Parkway east is quickest; KY-245 takes about ten minutes longer and is far more scenic.",
      },
      {
        question: "Can I visit a distillery without a car from Louisville?",
        answer:
          "Not easily. No train or public bus service reaches Bardstown, so you will need a hire car, a rideshare, or a seat on an organised bourbon tour coach departing from Louisville.",
      },
      {
        question: "How many distilleries should I visit in one day?",
        answer:
          "Two. Tours run 60 to 90 minutes each and tasting flights accumulate quickly. Four stops sounds ambitious and ends up being a blur with a designated driver who has seen four gift shops.",
      },
      {
        question: "Do you ship bourbon to Louisville?",
        answer:
          "Yes. Kentucky allows direct-to-consumer shipping, so Louisville addresses are straightforward. Rules for other states vary and some prohibit it entirely.",
      },
    ],
  },
  {
    slug: "lexington",
    updatedAt: "2026-12-13",
    city: "Lexington",
    isPrimarySite: false,
    cardSummary:
      "Our shop is on Harrodsburg Road. The distillery is an hour west along the Bluegrass Parkway, past more of the Kentucky Bourbon Trail than any other approach.",
    driveNote:
      "59 miles · about 1 hr 5 min via US-60 and the Bluegrass Parkway",
    title: "Visiting From Lexington",
    h1: "A Bourbon Distillery an Hour From Lexington",
    subtitle:
      "Our shop is here, at 1999 Harrodsburg Rd. The distillery is 59 miles west in Bardstown, at the far end of the Bluegrass Parkway — the easiest hour's drive in Kentucky bourbon.",
    metaTitle: "Bourbon Distillery Near Lexington, KY | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's shop is at 1999 Harrodsburg Rd, Lexington, and the distillery is 59 miles west in Bardstown — about an hour on the Bluegrass Parkway. Routes, timings, and how to plan the day.",
    keywords: [
      "bourbon distillery near Lexington",
      "Lexington to Bardstown",
      "Kentucky Bourbon Trail from Lexington",
      "distillery day trip from Lexington KY",
      "bourbon tasting near Lexington",
      "Bluegrass Parkway distilleries",
      "things to do near Lexington Kentucky",
      "Lexington bourbon tour",
      "bourbon distillery near me Lexington",
      "bourbon shop Lexington KY",
      "Harrodsburg Road bourbon",
    ],
    heroImage: "/shop-shelves.webp",
    heroAlt:
      "Backlit shelves of Kentucky bourbon at Bourbon & Oak",
    intro: [
      "Bourbon & Oak has two addresses, and one of them is in Lexington: our shop at 1999 Harrodsburg Rd, which is also where online orders ship from. The distillery is not here. It is in Bardstown, 59 miles west — one set of rickhouses, the same ones the family has been filling since 1876, and the only place we make whiskey.",
      "Lexington also has the best road to the distillery. The Bluegrass Parkway begins a short drive from the city's western edge and runs straight into bourbon country on a road that is almost never busy. This page covers that drive, what is worth stopping for along it, and how to turn the trip into a proper day out rather than two hours of windscreen.",
    ],
    sections: [
      {
        heading: "Our Lexington Shop",
        paragraphs: [
          "The shop on Harrodsburg Road is our second address. Online orders are packed and shipped from here, and it is where post reaches us. The stills, the rickhouses and the tours are all at the distillery in Bardstown.",
        ],
        list: [
          "1999 Harrodsburg Rd, Lexington, KY 40503",
          "Phone: (270) 681-2429",
          "Email: support@bourbonoaklover.com",
        ],
      },
      {
        heading: "The Drive From Lexington",
        paragraphs: [
          "Fifty-nine miles, and about an hour and five minutes without stops. Head west out of Lexington on US-60 through Versailles and pick up the Bluegrass Parkway at its eastern end. From there it is a straight run west — the parkway covers 71 miles between Versailles and Elizabethtown — and you leave it at Exit 21 for US-150, the Springfield Road, which drops you into Bardstown a few minutes from our gate.",
          "One thing that catches first-timers out: the Bluegrass Parkway does not connect directly to I-64. If your navigation is insisting on the interstate it is sending you a longer way round. US-60 west through Versailles is the correct approach.",
          "The scenic alternative is US-62 west through Lawrenceburg and Bloomfield. It adds roughly twenty-five minutes and takes you through horse fence, tobacco barns and a great deal of rolling limestone country. In October it is worth every extra minute.",
        ],
        list: [
          "59 miles, roughly 1 hour 5 minutes on a clear run",
          "Fastest: US-60 west to the Bluegrass Parkway, west to Exit 21 (US-150)",
          "Scenic: US-62 west via Lawrenceburg and Bloomfield, about 25 minutes longer",
          "Blue Grass Airport (LEX) serves Lexington; Louisville (SDF) is the closer airport to us",
          "No rail and no scheduled bus service reaches Bardstown — you will need a car or a tour coach",
        ],
      },
      {
        heading: "What You Pass On The Way",
        paragraphs: [
          "The Lexington approach runs through the best-stocked stretch of the Kentucky Bourbon Trail, which is both an opportunity and a trap. You can build an excellent two-day route out of it. You cannot do it all in an afternoon, and trying to is the most common mistake we see.",
        ],
        list: [
          "Woodford Reserve, just outside Versailles, barely ten minutes into the drive",
          "Four Roses and Wild Turkey, both at Lawrenceburg and a short hop off the parkway",
          "Buffalo Trace at Frankfort, a detour north on US-127 of about twenty minutes",
          "Willett, Heaven Hill and Barton 1792, all in Bardstown itself alongside us",
        ],
      },
      {
        heading: "Making It a Day or a Weekend",
        paragraphs: [
          "An hour each way makes a Lexington day trip genuinely comfortable. Leave at nine, see two distilleries properly rather than four badly, and be home for dinner.",
          "With two days, base yourself in Bardstown overnight and split the route: the Versailles and Lawrenceburg distilleries on the way out, the Bardstown cluster on the way back. That way the drive earns its keep twice. Our Kentucky Bourbon Trail guide on the blog works through how to sequence the stops without spending the whole day in the car.",
        ],
        list: [
          "Book before you leave. Rickhouse walks here are capped at small numbers and go weeks ahead in spring and autumn",
          "Two distilleries a day is the honest maximum; three is a blur and four is a gift shop tour",
          "Leave two hours between bookings — the country roads between stops are slower than the map suggests",
          "Eat in Bardstown rather than on the parkway; there is very little on the road itself",
          "A private barrel pick takes most of a day on its own. Do not pair one with anything else",
        ],
      },
      {
        heading: "Where To Stay",
        paragraphs: [
          "Lexington has far more rooms than Bardstown, and if you are already there you may as well use them. An hour is not a long enough drive to justify moving hotels for a single distillery.",
          "For a two-day trip Bardstown is the better base despite the smaller supply. Rooms in town book out badly from April through to the first frost, and during Kentucky Bourbon Festival week in September they are effectively gone by spring. Book early, or stay in Lexington and drive.",
        ],
      },
      {
        heading: "Someone Has To Drive",
        paragraphs: [
          "This is the part most bourbon trip guides skate over. A trail tasting is several pours, a good number of them at barrel strength rather than 80 proof, and Kentucky's limit is 0.08 with no useful margin in it. The parkway is a fast rural road and the last stretch into Bardstown is unlit.",
          "The options that actually work are simple: nominate a driver and mean it, book a Lexington-based bourbon coach that does the driving for you, or stay the night in Bardstown and walk. Rideshare coverage in Nelson County is thin and unreliable after dark, so do not build a plan around it.",
          "If you are the driver, say so when you book and we will plan the tasting around it rather than leaving you with a glass of water for an hour.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown from Lexington?",
        answer:
          "About 59 miles, or an hour and five minutes on a clear run. Take US-60 west through Versailles to the Bluegrass Parkway, then west to Exit 21 for US-150 into Bardstown.",
      },
      {
        question: "Is there a Bourbon & Oak distillery in Lexington?",
        answer:
          "No. The distillery is at 1876 Oak Barrel Lane, Bardstown, Kentucky 40004, about an hour west of Lexington. What we have in Lexington is our shop, at 1999 Harrodsburg Rd, Lexington, KY 40503, which is where online orders ship from.",
      },
      {
        question: "What is the best route from Lexington to Bardstown?",
        answer:
          "US-60 west to the Bluegrass Parkway and west to Exit 21 is quickest. Note that the parkway does not connect directly to I-64, so routing via the interstate takes longer. US-62 through Lawrenceburg and Bloomfield is about twenty-five minutes slower and considerably prettier.",
      },
      {
        question:
          "Can I do the Kentucky Bourbon Trail as a day trip from Lexington?",
        answer:
          "Part of it, comfortably. Two distilleries in a day is realistic with an hour's drive each way. Attempting four means seeing very little of any of them, and the trail as a whole needs several days.",
      },
      {
        question: "Do I need to book a tour in advance?",
        answer:
          "Yes. Rickhouse walks are capped at small group sizes and the private barrel-pick experience takes most of a day, so everything runs by advance booking rather than walk-up.",
      },
      {
        question: "Do you ship bourbon to Lexington?",
        answer:
          "Yes. Orders ship from our shop on Harrodsburg Road, and Kentucky permits direct-to-consumer shipping, so Lexington addresses are straightforward. Availability for allocated releases changes constantly — the online collection shows what is actually in stock.",
      },
    ],
  },
  {
    slug: "cincinnati",
    updatedAt: "2026-12-13",
    city: "Cincinnati",
    isPrimarySite: false,
    cardSummary:
      "A straight run south on I-71 into Kentucky — a long day trip, and an excellent weekend.",
    driveNote: "131 miles · about 2 hr 10 min via I-71 and I-65",
    title: "Visiting From Cincinnati",
    h1: "Kentucky Bourbon Country, Two Hours South of Cincinnati",
    subtitle:
      "We have one distillery and it is in Bardstown, Kentucky — 131 miles south of Cincinnati, and the natural anchor for a bourbon weekend.",
    metaTitle:
      "Bourbon Distillery Near Cincinnati | Bourbon & Oak, Bardstown KY",
    metaDescription:
      "Bourbon & Oak is 131 miles south of Cincinnati in Bardstown, Kentucky — about two hours ten minutes via I-71. Routes, where to stay, and how to plan a bourbon weekend.",
    keywords: [
      "bourbon distillery near Cincinnati",
      "Cincinnati to Bardstown",
      "Kentucky Bourbon Trail from Cincinnati",
      "bourbon weekend from Cincinnati",
      "distillery road trip from Cincinnati",
      "Cincinnati to Kentucky bourbon country",
      "bourbon tasting near Cincinnati",
      "things to do south of Cincinnati Ohio",
      "CVG to Bardstown Kentucky",
    ],
    heroImage: "/bar-cabinet.webp",
    heroAlt:
      "A dark wood bar cabinet stocked with Kentucky bourbon, of the kind shipped to collectors in Cincinnati",
    intro: [
      "There is no Bourbon & Oak in Cincinnati, or anywhere in Ohio. We have a single distillery, at 1876 Oak Barrel Lane in Bardstown, Kentucky, and every bottle we make comes off that one site. This page exists because a great many people search for a bourbon distillery near Cincinnati and deserve a straight answer about where the nearest real one is and what the drive actually involves.",
      "The answer is 131 miles, most of it on a single interstate, and it lands you in the densest concentration of working distilleries anywhere in the world. It makes a long day trip and a very good weekend.",
    ],
    sections: [
      {
        heading: "The Drive From Cincinnati",
        paragraphs: [
          "About 131 miles and two hours ten minutes with clear roads. I-71 south is the spine of it — roughly a hundred miles down through northern Kentucky to Louisville, then round the city on I-265, the Gene Snyder Freeway, and onto I-65 south.",
          "Leave I-65 at Exit 112 for KY-245 and head east. That last twenty minutes is the good part: it runs through Clermont past the edge of Bernheim Forest and comes into Bardstown through open country rather than off a slip road.",
          "If you would rather approach from the east, the alternative is I-75 south to Lexington and then west on the Bluegrass Parkway. It is longer at around 140 miles, but it puts the Versailles and Lawrenceburg distilleries on your route instead of saving them for another trip.",
        ],
        list: [
          "131 miles, about 2 hours 10 minutes on a clear run",
          "Fastest: I-71 south, I-265 (Gene Snyder) west, I-65 south, Exit 112 for KY-245 east",
          "Eastern alternative: I-75 south to Lexington, then the Bluegrass Parkway west, around 140 miles",
          "Cincinnati/Northern Kentucky International (CVG) already sits on the Kentucky side of the river",
          "Louisville is the only real bottleneck — avoid crossing it between 4pm and 6pm on a weekday",
        ],
      },
      {
        heading: "Day Trip or Weekend",
        paragraphs: [
          "Four and a half hours of driving for a single tour is a lot to ask of a Saturday. It can be done — leave at seven, take a morning tour and an afternoon tour, be home by eight — but you will spend more of the day in the car than in a rickhouse.",
          "Two days is the version we would actually recommend. Drive down Friday evening or early Saturday, spend a full day on the trail, stay in or near Bardstown, and drive back Sunday with a stop in Louisville on the way.",
        ],
        list: [
          "Friday evening: drive down, eat in Bardstown, early night",
          "Saturday: two distillery tours with a proper lunch between them",
          "Saturday evening: the Bardstown square, which has more in it than a town that size should",
          "Sunday: one more stop, or Louisville's Whiskey Row on the way home",
        ],
      },
      {
        heading: "What Is Worth Stopping For",
        paragraphs: [
          "Bardstown is not a one-distillery town, and we would not pretend otherwise. Within fifteen minutes of our gate there are several more Kentucky Bourbon Trail stops, and the town itself has a genuinely old square rather than a reconstructed one.",
        ],
        list: [
          "Heaven Hill, Willett and Barton 1792, all a short drive from us",
          "Jim Beam's home site at Clermont, which you pass on KY-245 coming in",
          "Bernheim Arboretum and Research Forest, 16,000 acres next to Clermont",
          "My Old Kentucky Home State Park, ten minutes from the distillery",
          "The Oscar Getz Museum of Whiskey History, on the old Spalding Hall site in town",
        ],
      },
      {
        heading: "Where To Stay",
        paragraphs: [
          "Bardstown is a small town with a big season. Rooms are comfortable and reasonably priced between November and March, and close to impossible during Kentucky Bourbon Festival week in September.",
          "If Bardstown is full, Louisville is 45 minutes north with the room supply of a proper city and Whiskey Row within walking distance of most downtown hotels. Elizabethtown, 25 minutes south-west on I-65, is the cheaper fallback and nobody's idea of a night out.",
        ],
      },
      {
        heading: "Driving, Drinking and Crossing the River",
        paragraphs: [
          "Ohio's rules do not follow you south. Kentucky's limit is 0.08 and enforcement on the roads around Bardstown is not casual — this is a bourbon county and the police know exactly what visitors are there to do.",
          "Tastings accumulate faster than most people expect: several distilleries, three or four pours each, a good share of it above 100 proof. Nominate a driver, book a coach, or stay the night. Rideshare in Nelson County thins out badly after dark, so it is not a plan. Tell us when you book if you are driving and we will arrange your tasting around it.",
          "If the trip is not happening this year, we ship. Rules for sending spirits across state lines vary a great deal and change often, and Ohio's are not Kentucky's — the shipping page carries the current state-by-state position.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Cincinnati?",
        answer:
          "About 131 miles, or two hours ten minutes on a clear run. Take I-71 south to Louisville, I-265 round the city to I-65 south, then Exit 112 for KY-245 east into Bardstown.",
      },
      {
        question: "Is there a bourbon distillery near Cincinnati?",
        answer:
          "Not one of ours. Bourbon & Oak has a single distillery, in Bardstown, Kentucky, about two hours south. Bardstown is the closest place to Cincinnati where several working bourbon distilleries sit within a few minutes of each other.",
      },
      {
        question:
          "Can I visit the Kentucky Bourbon Trail as a day trip from Cincinnati?",
        answer:
          "You can, with an early start and no more than two tours, but it means roughly four and a half hours of driving in a day. A two-night weekend based in or near Bardstown gets you far more for the same fuel.",
      },
      {
        question: "What is the best route from Cincinnati to Bardstown?",
        answer:
          "I-71 south to Louisville and I-65 south is quickest. If you want the Versailles and Lawrenceburg distilleries on the way, take I-75 south to Lexington and the Bluegrass Parkway west instead — about ten miles longer and a far better bourbon route.",
      },
      {
        question: "Where should I stay for the Bourbon Trail from Cincinnati?",
        answer:
          "Bardstown itself if you can get a room, Louisville at 45 minutes north if you cannot, Elizabethtown at 25 minutes south-west as the budget option. Book months ahead for September, when the Kentucky Bourbon Festival fills the town.",
      },
      {
        question: "Do you ship bourbon to Ohio?",
        answer:
          "Shipping spirits across state lines is governed state by state and the rules change, so check the shipping page for the current position before ordering.",
      },
    ],
  },
  {
    slug: "nashville",
    updatedAt: "2026-12-13",
    city: "Nashville",
    isPrimarySite: false,
    cardSummary:
      "I-65 north until you cross into Eastern time, then twenty minutes east into the Bourbon Capital of the World.",
    driveNote: "154 miles · about 2 hr 30 min via I-65 north",
    title: "Visiting From Nashville",
    h1: "A Kentucky Bourbon Distillery Two and a Half Hours From Nashville",
    subtitle:
      "One straight run north on I-65 separates Nashville from Bardstown — 154 miles, one time zone, and the difference between Tennessee whiskey and Kentucky bourbon.",
    metaTitle:
      "Bourbon Distillery Near Nashville | Bourbon & Oak, Bardstown KY",
    metaDescription:
      "Bourbon & Oak is 154 miles north of Nashville in Bardstown, Kentucky — about two and a half hours up I-65. The route, the time-zone change, where to stay, and how to plan the trip.",
    keywords: [
      "bourbon distillery near Nashville",
      "Nashville to Bardstown",
      "Kentucky Bourbon Trail from Nashville",
      "bourbon trip from Nashville",
      "Nashville to Kentucky bourbon country",
      "day trip from Nashville to Kentucky",
      "bourbon tasting near Nashville",
      "I-65 north from Nashville distilleries",
      "Tennessee whiskey versus Kentucky bourbon",
    ],
    heroImage: "/blog-btac.webp",
    heroAlt:
      "Allocated Kentucky bourbon bottles lined up at the Bourbon & Oak distillery, two and a half hours north of Nashville",
    intro: [
      'Bourbon & Oak has no Nashville location and no Tennessee location. There is one distillery, in Bardstown, Kentucky, 154 miles north of you. We say that plainly because the results for "bourbon distillery near Nashville" are full of pages that imply otherwise.',
      "The good news is that the drive is about as simple as American road trips get: I-65 north, until Tennessee runs out and then some. Two and a half hours later you are in the town that calls itself the Bourbon Capital of the World, with more working distilleries inside fifteen minutes than Nashville has inside two hours.",
    ],
    sections: [
      {
        heading: "The Drive From Nashville",
        paragraphs: [
          "154 miles and about two and a half hours. I-65 north the whole way, through Bowling Green and on past Elizabethtown, and there are two sensible ways to finish it.",
          "The quicker one: leave I-65 at Exit 93 in Elizabethtown for the Bluegrass Parkway east, then come off at Exit 21 for US-150 into Bardstown. The prettier one: stay on I-65 to Exit 112 and take KY-245 east through Clermont, past Bernheim Forest, and into town through open bourbon country. The second costs a handful of minutes and is worth them.",
          "Reset your watch. Somewhere between Cave City and Elizabethtown you cross from Central into Eastern time and lose an hour. Every season we have Nashville visitors arrive an hour late for a booking because of it, so build the change into your departure time rather than your arrival time.",
        ],
        list: [
          "154 miles, about 2 hours 30 minutes on a clear run",
          "Fastest: I-65 north to Exit 93, Bluegrass Parkway east, off at Exit 21 (US-150)",
          "Prettier: I-65 north to Exit 112, then KY-245 east via Clermont",
          "You lose an hour crossing into Eastern time in south-central Kentucky",
          "Louisville Muhammad Ali International (SDF) is the nearest airport to us if you would rather fly",
        ],
      },
      {
        heading: "Worth Stopping For On I-65",
        paragraphs: [
          "The middle two hours of this drive have more to them than the interstate signage suggests, and if you are making a weekend of it there is no reason to do the whole thing in one push.",
        ],
        list: [
          "Mammoth Cave National Park, the longest cave system known anywhere, signposted from Exit 53 at Cave City",
          "Bowling Green, roughly an hour in, for the National Corvette Museum",
          "Jim Beam's home site at Clermont, if you take the KY-245 finish",
          "Bernheim Arboretum and Research Forest, on the same road",
        ],
      },
      {
        heading: "Tennessee Whiskey Is Not Kentucky Bourbon",
        paragraphs: [
          "If you have already done the Tennessee Whiskey Trail you arrive with a head start, but the two spirits are genuinely different and it is worth knowing how before you taste.",
          "Both are corn-heavy and both go into new charred oak. The difference is the Lincoln County Process — the sugar-maple charcoal mellowing that Tennessee whiskey passes through before it is barrelled, and bourbon does not. It strips a particular set of sharper notes and leaves a rounder, sweeter spirit. Kentucky bourbon goes into the barrel unfiltered, which is a large part of why a high-rye Kentucky pour arrives with more edge on it.",
          "Our post on bourbon versus whiskey works through the legal definitions properly if you want the full version before your flight, and the wheated versus high-rye piece explains what to expect from either side of our line-up.",
        ],
      },
      {
        heading: "Planning the Trip",
        paragraphs: [
          "Five hours of driving makes a same-day round trip a real commitment. Plenty of people do it, but it means an early start and no more than two tours.",
          "The standard Nashville version of this trip is two nights. Drive up Friday, spend Saturday on the trail from a Bardstown base, and drive home Sunday morning before the traffic builds on I-65.",
        ],
        list: [
          "Book tours before you set off — rickhouse walks are small-group and go weeks in advance",
          "Two distilleries a day, not four. The flights compound and the drives between stops are slower than they look",
          "Bardstown rooms are scarce during Kentucky Bourbon Festival week in September; Louisville at 45 minutes and Elizabethtown at 25 are the fallbacks",
          "Kentucky's drink-drive limit is 0.08 and the roads around Bardstown are rural and unlit — nominate a driver at the start of the day, not the end of it",
          "Tell us when you book if you are the designated driver and we will plan your tasting around it",
        ],
      },
      {
        heading: "If You Cannot Make the Drive",
        paragraphs: [
          "We ship, but the rules for sending spirits across state lines are set state by state and they change, so check the shipping page for the current position before you order.",
          "Allocated releases are the part worth planning around. They arrive in fixed quantities that cannot be increased, they move quickly, and no page can promise them — the online collection shows what is genuinely in stock at any given moment.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Nashville?",
        answer:
          "About 154 miles, or two and a half hours on a clear run. It is I-65 north almost the entire way, leaving the interstate at Exit 93 for the Bluegrass Parkway or at Exit 112 for KY-245.",
      },
      {
        question: "Is there a bourbon distillery near Nashville?",
        answer:
          "Tennessee has a strong whiskey trail of its own, but Bourbon & Oak is not part of it. Our distillery is in Bardstown, Kentucky, 154 miles north — the closest point where several working bourbon distilleries sit within minutes of each other.",
      },
      {
        question: "Is Bardstown in a different time zone from Nashville?",
        answer:
          "Yes. Nashville is on Central time and Bardstown is on Eastern, and the boundary crosses I-65 in south-central Kentucky between Cave City and Elizabethtown. Driving north you lose an hour, so set off earlier than the map suggests.",
      },
      {
        question:
          "Can I do the Kentucky Bourbon Trail as a day trip from Nashville?",
        answer:
          "Technically, with a very early start and two tours at most, but that is five hours of driving in a day. Two nights based in or near Bardstown is the trip most Nashville visitors are happier with.",
      },
      {
        question:
          "What is the difference between Tennessee whiskey and Kentucky bourbon?",
        answer:
          "Tennessee whiskey is filtered through sugar-maple charcoal before it goes into the barrel — the Lincoln County Process. Bourbon is not, which leaves more of the raw distillate character in the barrel to develop. Everything else, from the corn-dominant mash bill to the new charred oak, is broadly the same.",
      },
      {
        question: "What is the best route from Nashville to Bardstown?",
        answer:
          "I-65 north to Exit 93 in Elizabethtown, then the Bluegrass Parkway east and off at Exit 21 for US-150, is the quickest. Staying on I-65 to Exit 112 and taking KY-245 east through Clermont adds a few minutes and is much the better drive.",
      },
    ],
  },
  {
    slug: "frankfort",
    updatedAt: "2026-12-13",
    city: "Frankfort",
    isPrimarySite: false,
    cardSummary:
      "The state capital sits an hour north-east of us, close enough that Frankfort and Bardstown make one comfortable day together.",
    driveNote: "56 miles · about 1 hr via US-127 and the Bluegrass Parkway",
    title: "Visiting From Frankfort",
    h1: "A Bourbon Distillery an Hour From Frankfort, Kentucky",
    subtitle:
      "Fifty-six miles of Kentucky between the state capital and the Bourbon Capital of the World — the shortest run to us from any city on this list.",
    metaTitle: "Bourbon Distillery Near Frankfort, KY | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 56 miles from Frankfort, Kentucky — about an hour via US-127 and the Bluegrass Parkway. Directions, what to see on site, and how to pair it with a capital day.",
    keywords: [
      "bourbon distillery near Frankfort KY",
      "Frankfort to Bardstown",
      "Kentucky Bourbon Trail from Frankfort",
      "distillery day trip Frankfort Kentucky",
      "bourbon tasting near Frankfort",
      "things to do near Frankfort Kentucky",
      "Bluegrass Parkway distilleries",
      "Kentucky capital bourbon trip",
      "Frankfort Kentucky whiskey tour",
    ],
    heroImage: "/visit-shop.webp",
    heroAlt:
      "Backlit shelves in the Bourbon & Oak tasting room, an hour from Frankfort, Kentucky",
    intro: [
      'Bourbon & Oak has no Frankfort location. There is one distillery, in Bardstown, 56 miles south-west of the capital — a little over an hour on a clear run. We state that plainly because plenty of results for "bourbon distillery near Frankfort" imply a branch that does not exist.',
      "Of every city on this page, Frankfort is the easiest. It is close enough that you can see us and be back for dinner, and close enough that the two towns genuinely make one day rather than two.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "Take US-127 south out of Frankfort toward Lawrenceburg, then pick up the Bluegrass Parkway west and come off at Exit 21 for US-150 into Bardstown. It is 56 miles and about an hour, almost all of it on open road.",
          "The alternative is prettier and barely longer: stay on US-127 through Lawrenceburg, then cut across on KY-55 through Bloomfield. Two-lane road through horse country, perhaps ten minutes more, and considerably better to look at than a parkway.",
        ],
        list: [
          "1876 Oak Barrel Lane, Bardstown, KY 40004",
          "56 miles · roughly 1 hour",
          "Free on-site parking, including coach and RV spaces",
          "No public transport reaches us — plan on a car or a booked tour",
        ],
      },
      {
        heading: "Making a Day of Both Towns",
        paragraphs: [
          "Frankfort has its own claim on this story, and the sensible version of this trip treats the two towns as one itinerary rather than choosing between them. Start in the capital in the morning, drive down after lunch, and take an afternoon tour with us.",
          "That ordering matters for a practical reason: tasting first and driving second is a bad plan, and an afternoon slot with us leaves the drive home for someone who has not been pouring.",
        ],
      },
      {
        heading: "What Is On Site",
        paragraphs: [
          "This is a working distillery rather than a visitor centre. Depending on the day you may walk past an active fermenter, a running column still, or a crew dumping barrels.",
        ],
        list: [
          "The mash floor and still house, in operation on production days",
          "Rickhouse No. 7, our newest warehouse, holding 20,000 barrels",
          "The tasting room, where flights are poured at cask strength and proofed side by side",
          "The bottling line and single-barrel selection room",
        ],
      },
      {
        heading: "Booking",
        paragraphs: [
          "Everything runs by advance reservation rather than walk-up, because the rickhouse walks are capped at small numbers and the private barrel pick takes most of a day. Tour options and current pricing are listed in full on the tours page.",
          "For a Frankfort visitor the afternoon Heritage Tour is usually the right choice: it leaves the morning free at home and gets you back before evening.",
        ],
      },
      {
        heading: "Designated Drivers",
        paragraphs: [
          "An hour each way is short enough that people talk themselves into driving after a tasting. Do not. A tasting flight is several pours of cask-strength whiskey, and Kentucky's limit arrives well before you feel it.",
          "Nominate a driver before you leave Frankfort, or book a car for the return. Every flight can be poured as samples to take away instead, and we would far rather send you home with them than have you rush the room.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown from Frankfort?",
        answer:
          "56 miles, about an hour by road. Take US-127 south to the Bluegrass Parkway west and exit at 21 for US-150, or stay on US-127 and cut across on KY-55 through Bloomfield for the scenic version.",
      },
      {
        question: "Is there a Bourbon & Oak in Frankfort?",
        answer:
          "No. The distillery is at 1876 Oak Barrel Lane in Bardstown, an hour away by car, and our only shop is in Lexington. There is no branch, shop or tasting room in the capital.",
      },
      {
        question: "Can I visit Frankfort and Bardstown in one day?",
        answer:
          "Comfortably. Spend the morning in the capital, drive down after lunch and take an afternoon tour. Doing it in that order also keeps the driving away from the tasting.",
      },
      {
        question: "Do I need to book a tour in advance?",
        answer:
          "Yes. Rickhouse walks are capped at small group sizes and the private barrel pick takes most of a day, so everything runs by advance reservation rather than walk-up.",
      },
      {
        question: "Can you ship to a Frankfort address instead?",
        answer:
          "Yes. Kentucky permits direct-to-consumer shipping, so Frankfort addresses are straightforward, and the shipping page carries the current terms.",
      },
      {
        question: "What else is worth seeing in Bardstown?",
        answer:
          "My Old Kentucky Home State Park, the Oscar Getz Museum of Whiskey History, and the town square, which is worth an hour on foot. Several other Kentucky Bourbon Trail stops sit within a fifteen minute drive.",
      },
    ],
  },
  {
    slug: "indianapolis",
    updatedAt: "2026-12-13",
    city: "Indianapolis",
    isPrimarySite: false,
    cardSummary:
      "A straight run south on I-65 — 154 miles, about two and a half hours, and one time-zone change to watch for.",
    driveNote: "154 miles · about 2 hr 30 min via I-65 south",
    title: "Visiting From Indianapolis",
    h1: "A Kentucky Bourbon Distillery Two and a Half Hours From Indianapolis",
    subtitle:
      "One interstate, one state line and one time zone separate Indianapolis from Bardstown — and Indiana's own distilling history makes the drive better company than most.",
    metaTitle:
      "Bourbon Distillery Near Indianapolis | Bourbon & Oak, Bardstown KY",
    metaDescription:
      "Bourbon & Oak is 154 miles south of Indianapolis in Bardstown, Kentucky — about two and a half hours down I-65. The route, the time-zone change, where to stay, and how to plan the trip.",
    keywords: [
      "bourbon distillery near Indianapolis",
      "Indianapolis to Bardstown",
      "Kentucky Bourbon Trail from Indianapolis",
      "bourbon trip from Indiana",
      "day trip Indianapolis to Kentucky bourbon",
      "I-65 south distilleries",
      "bourbon tasting near Indianapolis",
      "Indiana to Kentucky whiskey tour",
      "weekend trip from Indianapolis",
    ],
    heroImage: "/bar-cabinet.webp",
    heroAlt:
      "Warm backlit bourbon shelving at the Bourbon & Oak distillery, a drive south of Indianapolis",
    intro: [
      "Bourbon & Oak has no Indianapolis location and no Indiana location. There is one distillery, in Bardstown, Kentucky, 154 miles south of you — about two and a half hours down I-65.",
      "It is one of the simplest drives on this page: a single interstate almost the whole way, with one thing to watch that catches people out.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "I-65 south out of Indianapolis, past Columbus and Seymour, across the Ohio River at Louisville, and stay on it to Exit 112 for KY-245 east through Clermont into Bardstown. 154 miles, about two and a half hours without traffic.",
          "Louisville is the pinch point. I-65 through downtown backs up badly at rush hour in both directions, so leaving Indianapolis before seven or after nine in the morning is worth the effort.",
        ],
        list: [
          "1876 Oak Barrel Lane, Bardstown, KY 40004",
          "154 miles · roughly 2 hours 30 minutes",
          "Free on-site parking, including coach and RV spaces",
          "Nearest airport to us is Louisville (SDF), about 45 minutes out",
        ],
      },
      {
        heading: "The Time Zone",
        paragraphs: [
          "Indianapolis and Bardstown are both on Eastern time, so unlike the drive up from Nashville there is no hour to lose. That surprises people who assume crossing into Kentucky means changing clocks — it does in the west of the state, but not on this route.",
          "It matters because tour slots are booked in Eastern time. If you are coming from somewhere in Indiana that observes Central, check your own clock rather than assuming.",
        ],
      },
      {
        heading: "Two Days Is Better Than One",
        paragraphs: [
          "Five hours of driving in a day, with a tasting in the middle, is a poor plan. Most people who try the round trip in one go end up rushing the part they came for.",
          "Stay a night in Bardstown or Louisville instead. Bardstown puts you inside walking distance of the town square and within fifteen minutes of several other trail stops; Louisville gives you restaurants and hotels and leaves a 45 minute run down in the morning.",
        ],
        list: [
          "Day one: drive down, afternoon tour with us, dinner and a night in Bardstown",
          "Day two: two or three more trail stops within fifteen minutes, then home",
          "Or base in Louisville and drive out each morning",
        ],
      },
      {
        heading: "What Is On Site",
        paragraphs: [
          "This is a working distillery rather than a visitor centre with a still parked outside for photographs.",
        ],
        list: [
          "The mash floor and still house, in operation on production days",
          "Rickhouse No. 7, our newest warehouse, holding 20,000 barrels",
          "The tasting room, where flights are poured at cask strength and proofed side by side",
          "The bottling line and single-barrel selection room",
        ],
      },
      {
        heading: "Designated Drivers",
        paragraphs: [
          "Two and a half hours home is a long way to drive having tasted, and Kentucky's limit arrives well before most people expect. Nominate a driver before you leave Indianapolis, or book the night.",
          "Every flight can be poured as take-away samples instead. We would much rather you carry it home than hurry through the room.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown from Indianapolis?",
        answer:
          "154 miles, about two and a half hours. Take I-65 south through Louisville to Exit 112, then KY-245 east through Clermont into Bardstown.",
      },
      {
        question: "Is there a Bourbon & Oak in Indianapolis?",
        answer:
          "No. There is one distillery, at 1876 Oak Barrel Lane in Bardstown, Kentucky, and one shop, in Lexington. Nothing in Indiana — this page exists to help you get here, not to imply a branch.",
      },
      {
        question: "Do I lose an hour driving from Indianapolis to Bardstown?",
        answer:
          "No. Both are on Eastern time and this route stays in it the whole way. The Central time zone begins further west in Kentucky, not on I-65 between Louisville and Bardstown.",
      },
      {
        question: "Can I do Indianapolis to Bardstown as a day trip?",
        answer:
          "You can, but five hours of driving around a tasting makes for a rushed day. Staying a night in Bardstown or Louisville is a much better trip and lets you add other trail stops.",
      },
      {
        question: "When is the best time to leave to avoid traffic?",
        answer:
          "Before seven or after nine in the morning. I-65 through downtown Louisville is the pinch point on this route and it backs up in both directions at rush hour.",
      },
      {
        question: "Can you ship to an Indiana address instead?",
        answer:
          "Rules for shipping spirits across state lines vary by state and change often. The shipping page carries the current position.",
      },
    ],
  },
  {
    slug: "chicago",
    updatedAt: "2026-12-13",
    city: "Chicago",
    isPrimarySite: false,
    cardSummary:
      "337 miles straight down I-65, or a short flight into Louisville — the longest run on this page, and worth a weekend rather than a day.",
    driveNote: "337 miles · about 5 hr 30 min via I-65, or fly to Louisville",
    title: "Visiting From Chicago",
    h1: "Getting to Kentucky Bourbon Country From Chicago",
    subtitle:
      "Five and a half hours down a single interstate, or a ninety-minute flight and a short drive — two honest ways to reach Bardstown from Chicago.",
    metaTitle: "Kentucky Bourbon Distillery From Chicago | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 337 miles from Chicago in Bardstown, Kentucky — about five and a half hours on I-65, or a short flight into Louisville. Routes, timings and how to plan the weekend.",
    keywords: [
      "Kentucky bourbon distillery from Chicago",
      "Chicago to Bardstown Kentucky",
      "Kentucky Bourbon Trail from Chicago",
      "bourbon weekend from Chicago",
      "Chicago to Kentucky bourbon country",
      "fly Chicago to Louisville bourbon",
      "I-65 Chicago to Kentucky",
      "bourbon trip planning Chicago",
      "Midwest bourbon trail trip",
    ],
    heroImage: "/blog-collecting.webp",
    heroAlt:
      "A collection of Kentucky bourbon at the Bourbon & Oak distillery, a weekend trip from Chicago",
    intro: [
      "Bourbon & Oak has no Chicago location and no Illinois location. There is one distillery, in Bardstown, Kentucky, 337 miles south of the city. This page is about getting here, not about a branch that does not exist.",
      "This is the longest journey on this page, and the one where flying genuinely competes with driving. Both are reasonable; they suit different trips.",
    ],
    sections: [
      {
        heading: "Driving: One Interstate, Most of the Way",
        paragraphs: [
          "I-65 begins at Gary, Indiana and runs south through Indianapolis and Louisville. From Chicago you pick it up via I-90/I-94 east around the bottom of the lake, then stay on I-65 for roughly 300 miles, coming off at Exit 112 for KY-245 east into Bardstown.",
          "337 miles, about five and a half hours in clear conditions. Realistically it is a seven hour day with stops, and Chicago's own traffic getting out of the city is the least predictable part of the whole run.",
        ],
        list: [
          "1876 Oak Barrel Lane, Bardstown, KY 40004",
          "337 miles · about 5 hours 30 minutes driving",
          "Free on-site parking, including coach and RV spaces",
          "Chicago is on Central time and Bardstown on Eastern — you lose an hour on the way down",
        ],
      },
      {
        heading: "Flying: The Faster Option",
        paragraphs: [
          "Louisville Muhammad Ali International (SDF) is roughly a ninety minute flight from either Chicago airport, and Bardstown is about 45 minutes further by car. Door to door that is usually half the driving time even allowing for the airport.",
          "You will need a car at the other end — there is no public transport that reaches us, and no practical way to work the Bourbon Trail without one. Factor that into the comparison, because a rental for two days closes much of the cost gap with driving.",
        ],
      },
      {
        heading: "Make It a Weekend",
        paragraphs: [
          "At this distance a day trip is not a serious proposition. Three distilleries across two days is the version people describe accurately afterwards; four in a day is the version they endure.",
          "Bardstown puts you inside walking distance of the town square and within fifteen minutes of several other trail stops. Louisville has more hotels and restaurants and a 45 minute run out each morning. Either works — Bardstown suits distillery-first trips, Louisville suits people who want the evenings.",
        ],
        list: [
          "Friday: drive or fly down, evening in Bardstown or Louisville",
          "Saturday: afternoon tour with us, one or two other stops nearby",
          "Sunday: a third stop, then home",
        ],
      },
      {
        heading: "What Is On Site",
        paragraphs: [
          "This is a working distillery rather than a visitor centre. Depending on the day and season you may walk past an active fermenter, a running column still, or a crew dumping barrels.",
        ],
        list: [
          "The mash floor and still house, in operation on production days",
          "Rickhouse No. 7, our newest warehouse, holding 20,000 barrels",
          "The tasting room, where flights are poured at cask strength and proofed side by side",
          "The bottling line and single-barrel selection room",
        ],
      },
      {
        heading: "Carrying Bottles Home",
        paragraphs: [
          "If you are flying, bottles must go in checked baggage — anything above 100ml is out of the cabin, and spirits above 70 percent alcohol (140 proof) cannot fly at all. Some barrel proof releases have gone over that line, so check the proof on the bottle before you plan to carry it home.",
          "Shipping is usually the simpler answer. Rules vary by state and change often, so the shipping page carries the current position.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Chicago?",
        answer:
          "337 miles, about five and a half hours by road. I-65 runs almost the whole way, from Gary, Indiana south through Indianapolis and Louisville to Exit 112.",
      },
      {
        question: "Is there a Bourbon & Oak in Chicago?",
        answer:
          "No. We have one distillery, in Bardstown, Kentucky, and one shop, in Lexington. There is nothing in Chicago or anywhere in Illinois — this page is about reaching us, not a local branch.",
      },
      {
        question: "Is it better to fly or drive from Chicago?",
        answer:
          "Flying into Louisville is roughly ninety minutes plus a 45 minute drive, usually about half the door-to-door time of driving. You will still need a car at the other end, which closes much of the cost difference.",
      },
      {
        question: "Can I do this as a day trip from Chicago?",
        answer:
          "Not sensibly. Eleven hours of driving around a tasting is not a day out. Two nights makes it a genuinely good trip and lets you fit three distilleries in without rushing.",
      },
      {
        question: "Can I fly home with bottles?",
        answer:
          "In checked baggage only, and nothing above 70 percent alcohol — 140 proof — may fly at all. Some barrel proof releases have gone over that line, so check the proof first. Shipping is often simpler.",
      },
      {
        question: "Do I lose time driving from Chicago?",
        answer:
          "Yes. Chicago is on Central time and Bardstown is on Eastern, so you lose an hour heading south-east. Tour slots are booked in Eastern time, which catches people out on arrival day.",
      },
    ],
  },
  {
    slug: "columbus",
    updatedAt: "2026-12-13",
    city: "Columbus",
    isPrimarySite: false,
    cardSummary:
      "Straight down I-71 through Cincinnati — four hours, and the easiest of the Ohio runs to do in a single weekend.",
    driveNote: "247 miles · about 4 hr via I-71 south",
    title: "Visiting From Columbus",
    h1: "A Kentucky Bourbon Distillery Four Hours From Columbus",
    subtitle:
      "One interstate most of the way, two states, and no time change — Columbus is close enough that a weekend covers the trail properly.",
    metaTitle: "Bourbon Distillery Near Columbus, OH | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 247 miles from Columbus, Ohio — about four hours down I-71 through Cincinnati. The route, where to stay, and how to plan the trip.",
    keywords: [
      "bourbon distillery near Columbus Ohio",
      "Columbus to Bardstown Kentucky",
      "Kentucky Bourbon Trail from Columbus",
      "bourbon weekend from Columbus",
      "Ohio to Kentucky bourbon trip",
      "I-71 south distilleries",
      "bourbon tasting near Columbus",
      "Columbus Ohio whiskey trip",
      "weekend trip from Columbus Ohio",
    ],
    heroImage: "/image1.webp",
    heroAlt:
      "Kentucky bourbon at the Bourbon & Oak distillery, four hours from Columbus, Ohio",
    intro: [
      "Bourbon & Oak has no Columbus location and none anywhere in Ohio. There is one distillery, in Bardstown, Kentucky, 247 miles south of you — about four hours on a clear run.",
      "Of the Ohio cities this is the straightforward one: I-71 does almost all of the work, and there is no time change to catch you out on arrival.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "I-71 south out of Columbus, through Cincinnati, across the river into Kentucky and on toward Louisville. Come off at Exit 112 for KY-245 east through Clermont into Bardstown. 247 miles, about four hours without traffic.",
          "Cincinnati is the pinch point. The stretch through downtown and over the Brent Spence Bridge backs up hard at rush hour, so leaving Columbus before seven or after nine in the morning is worth the effort.",
        ],
        list: [
          "1876 Oak Barrel Lane, Bardstown, KY 40004",
          "247 miles · roughly 4 hours",
          "Free on-site parking, including coach and RV spaces",
          "Columbus and Bardstown are both on Eastern time — no clock change",
        ],
      },
      {
        heading: "Make It a Weekend",
        paragraphs: [
          "Eight hours of driving around a tasting is a poor day out. Two nights turns the same trip into a proper one and lets you fit three distilleries in without rushing any of them.",
          "Bardstown puts you within walking distance of the town square and fifteen minutes from several other trail stops. Louisville has more hotels and restaurants and leaves a 45 minute run out each morning — better if you want the evenings.",
        ],
        list: [
          "Friday: drive down after work, night in Bardstown or Louisville",
          "Saturday: afternoon tour with us, one or two other stops nearby",
          "Sunday: a third stop, then the four hours home",
        ],
      },
      {
        heading: "What Is On Site",
        paragraphs: [
          "This is a working distillery rather than a visitor centre. Depending on the day you may walk past an active fermenter, a running column still, or a crew dumping barrels.",
        ],
        list: [
          "The mash floor and still house, in operation on production days",
          "Rickhouse No. 7, our newest warehouse, holding 20,000 barrels",
          "The tasting room, where flights are poured at cask strength and proofed side by side",
          "The bottling line and single-barrel selection room",
        ],
      },
      {
        heading: "Designated Drivers",
        paragraphs: [
          "Four hours home after a tasting is not a drive to talk yourself into, and Kentucky's limit arrives well before most people expect it to.",
          "Nominate a driver before you leave Columbus, or book the night. Every flight can be poured as take-away samples instead — we would rather you carried it home than hurried through the room.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown from Columbus, Ohio?",
        answer:
          "247 miles, about four hours by road. I-71 south through Cincinnati to Louisville, then Exit 112 and KY-245 east into Bardstown.",
      },
      {
        question: "Is there a Bourbon & Oak in Columbus?",
        answer:
          "No. There is one distillery, at 1876 Oak Barrel Lane in Bardstown, Kentucky, and one shop, in Lexington. Nothing in Ohio — this page exists to help you get here.",
      },
      {
        question: "Do I lose an hour driving from Columbus?",
        answer:
          "No. Columbus and Bardstown are both on Eastern time and this route stays in it the whole way, so a tour slot booked in Eastern time is the time on your own clock.",
      },
      {
        question: "Can I do Columbus to Bardstown as a day trip?",
        answer:
          "You can, but eight hours of driving around a tasting makes for a rushed day. A single night turns it into a much better trip and lets you add other trail stops.",
      },
      {
        question: "When should I leave to avoid traffic?",
        answer:
          "Before seven or after nine in the morning. Cincinnati is the pinch point on this route — the stretch through downtown and over the Brent Spence Bridge backs up at rush hour.",
      },
      {
        question: "Can you ship to an Ohio address instead?",
        answer:
          "Rules for shipping spirits across state lines vary by state and change often. The shipping page carries the current position.",
      },
    ],
  },
  {
    slug: "st-louis",
    updatedAt: "2026-12-13",
    city: "St. Louis",
    isPrimarySite: false,
    cardSummary:
      "I-64 east the whole way, through southern Indiana into Louisville — under five hours, and you lose an hour at the state line.",
    driveNote: "302 miles · about 4 hr 45 min via I-64 east",
    title: "Visiting From St. Louis",
    h1: "Getting to Kentucky Bourbon Country From St. Louis",
    subtitle:
      "One interstate east, 302 miles, and a time zone to remember — St. Louis is a comfortable weekend away from the Bourbon Capital of the World.",
    metaTitle: "Kentucky Bourbon Distillery From St. Louis | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 302 miles from St. Louis — about four and three quarter hours east on I-64. The route, the time-zone change, where to stay, and how to plan it.",
    keywords: [
      "bourbon distillery near St Louis",
      "St Louis to Bardstown Kentucky",
      "Kentucky Bourbon Trail from St Louis",
      "bourbon trip from Missouri",
      "I-64 east distilleries",
      "St Louis bourbon weekend",
      "Missouri to Kentucky whiskey trip",
      "bourbon tasting near St Louis",
      "weekend trip from St Louis",
    ],
    heroImage: "/image3.webp",
    heroAlt:
      "Bourbon poured at the Bourbon & Oak distillery, a drive east of St. Louis",
    intro: [
      "Bourbon & Oak has no St. Louis location and none in Missouri. There is one distillery, in Bardstown, Kentucky, 302 miles east of you — a little under five hours.",
      "It is one interstate almost the whole way, with one thing to plan around: you lose an hour crossing into Eastern time.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "I-64 east out of St. Louis, across Illinois and the length of southern Indiana, into Louisville. Stay on it to the KY-245 exit and run east through Clermont into Bardstown. 302 miles, about four hours and forty-five minutes.",
          "It is an easy road — long, flat and quiet for most of its length — but it is genuinely long. Break it once around Evansville rather than pushing straight through.",
        ],
        list: [
          "1876 Oak Barrel Lane, Bardstown, KY 40004",
          "302 miles · roughly 4 hours 45 minutes",
          "Free on-site parking, including coach and RV spaces",
          "Nearest airport to us is Louisville (SDF), about 45 minutes out",
        ],
      },
      {
        heading: "The Hour You Lose",
        paragraphs: [
          "St. Louis is on Central time and Bardstown is on Eastern, so you arrive an hour later than the clock in your car suggests. Leave at nine and a five-hour drive puts you here at three, not two.",
          "This catches people out on arrival day more than any other detail on this page, because tour slots are booked in Eastern time. Set your phone to the destination before you leave and the problem disappears.",
        ],
      },
      {
        heading: "What Is On Site",
        paragraphs: [
          "This is a working distillery rather than a visitor centre with a still parked outside for photographs.",
        ],
        list: [
          "The mash floor and still house, in operation on production days",
          "Rickhouse No. 7, our newest warehouse, holding 20,000 barrels",
          "The tasting room, where flights are poured at cask strength and proofed side by side",
          "The bottling line and single-barrel selection room",
        ],
      },
      {
        heading: "Where to Stay",
        paragraphs: [
          "At this distance a night is not optional if you want to enjoy the day you drove for. Bardstown keeps you close to the trail; Louisville gives you somewhere to eat afterwards and a 45 minute run out in the morning.",
        ],
        list: [
          "Bardstown — walking distance to the town square, minutes from several trail stops",
          "Louisville — more hotels and restaurants, 45 minutes from our gate",
          "Either works; Bardstown suits distillery-first trips, Louisville suits the evenings",
        ],
      },
      {
        heading: "Designated Drivers",
        paragraphs: [
          "Nearly five hours home after a tasting is not a plan. Nominate a driver before you leave St. Louis, or book the night — Kentucky's limit arrives sooner than most people think.",
          "Every flight can be poured as take-away samples instead, and we would far rather send you home with them.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown from St. Louis?",
        answer:
          "302 miles, about four hours and forty-five minutes. I-64 east across Illinois and southern Indiana into Louisville, then KY-245 east into Bardstown.",
      },
      {
        question: "Is there a Bourbon & Oak in St. Louis?",
        answer:
          "No. We have one distillery, in Bardstown, Kentucky, and one shop, in Lexington. There is nothing in Missouri — this page is about reaching us, not a local branch.",
      },
      {
        question: "Do I lose time driving from St. Louis to Bardstown?",
        answer:
          "Yes, an hour. St. Louis is on Central time and Bardstown on Eastern. Tour slots are booked in Eastern time, so set your phone to the destination before you leave.",
      },
      {
        question: "Can I drive from St. Louis and back in a day?",
        answer:
          "Not sensibly. Nearly ten hours of driving around a tasting is not a day out, and the drive home would fall exactly where you should not be driving.",
      },
      {
        question: "Where is a good place to break the drive?",
        answer:
          "Evansville sits roughly two-thirds of the way and is the natural stop. The road is easy but long, and one break makes a real difference to how the day ends.",
      },
      {
        question: "Can you ship to a Missouri address instead?",
        answer:
          "Rules for shipping spirits across state lines vary by state and change often. The shipping page carries the current position.",
      },
    ],
  },
  {
    slug: "atlanta",
    updatedAt: "2026-12-13",
    city: "Atlanta",
    isPrimarySite: false,
    cardSummary:
      "400 miles up I-24 through Chattanooga and Nashville, or a short flight into Louisville — a proper long weekend either way.",
    driveNote: "400 miles · about 6 hr 15 min via I-24, or fly to Louisville",
    title: "Visiting From Atlanta",
    h1: "Getting to Kentucky Bourbon Country From Atlanta",
    subtitle:
      "Six hours north through Tennessee, or ninety minutes in the air — two honest ways to reach Bardstown from Atlanta.",
    metaTitle: "Kentucky Bourbon Distillery From Atlanta | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 400 miles from Atlanta — about six and a quarter hours north on I-24, or a short flight into Louisville. Routes, timings and how to plan the weekend.",
    keywords: [
      "Kentucky bourbon distillery from Atlanta",
      "Atlanta to Bardstown Kentucky",
      "Kentucky Bourbon Trail from Atlanta",
      "bourbon weekend from Atlanta",
      "Georgia to Kentucky bourbon trip",
      "fly Atlanta to Louisville bourbon",
      "I-24 north bourbon trail",
      "bourbon tasting trip from Atlanta",
      "long weekend from Atlanta",
    ],
    heroImage: "/blog-process.webp",
    heroAlt:
      "The Bourbon & Oak distillery in Kentucky, a long weekend from Atlanta",
    intro: [
      "Bourbon & Oak has no Atlanta location and none in Georgia. There is one distillery, in Bardstown, Kentucky, 400 miles north of you.",
      "At this range flying genuinely competes with driving. Both are reasonable; they suit different trips, and the drive itself is one of the better ones on this page.",
    ],
    sections: [
      {
        heading: "Driving: Up Through Tennessee",
        paragraphs: [
          "I-75 north out of Atlanta to Chattanooga, then I-24 west through Nashville, then I-65 north across the Kentucky line and off at Exit 112 for KY-245 into Bardstown. 400 miles, about six and a quarter hours in clear conditions.",
          "Realistically it is a full day with stops, and it crosses two time zones — Central through Tennessee, back to Eastern in Kentucky — which nets out to losing an hour by the time you arrive.",
        ],
        list: [
          "1876 Oak Barrel Lane, Bardstown, KY 40004",
          "400 miles · about 6 hours 15 minutes driving",
          "Free on-site parking, including coach and RV spaces",
          "Atlanta is Eastern, Nashville is Central, Bardstown is Eastern again",
        ],
      },
      {
        heading: "Flying: The Faster Option",
        paragraphs: [
          "Louisville Muhammad Ali International (SDF) is roughly a ninety minute flight from Hartsfield-Jackson, and Bardstown is 45 minutes further by car. Door to door that is usually less than half the driving time.",
          "You will need a car at the other end. There is no public transport that reaches us and no practical way to work the Bourbon Trail without one, so factor a two-day rental into the comparison before deciding.",
        ],
      },
      {
        heading: "Make It a Long Weekend",
        paragraphs: [
          "A day trip is not a serious proposition at 400 miles. Three distilleries across two or three days is the version people describe fondly afterwards.",
          "If you are driving, Nashville is almost exactly halfway and makes an obvious overnight in each direction — which also turns the journey into part of the trip rather than a cost of it.",
        ],
        list: [
          "Friday: drive to Nashville, night there",
          "Saturday: on to Bardstown, afternoon tour with us, night in town",
          "Sunday: one or two more trail stops, then home",
        ],
      },
      {
        heading: "What Is On Site",
        paragraphs: [
          "This is a working distillery rather than a visitor centre. Depending on the day and season you may walk past an active fermenter, a running column still, or a crew dumping barrels.",
        ],
        list: [
          "The mash floor and still house, in operation on production days",
          "Rickhouse No. 7, our newest warehouse, holding 20,000 barrels",
          "The tasting room, where flights are poured at cask strength and proofed side by side",
          "The bottling line and single-barrel selection room",
        ],
      },
      {
        heading: "Carrying Bottles Home",
        paragraphs: [
          "If you are flying, bottles go in checked baggage only — anything above 100ml is out of the cabin, and spirits above 70 percent alcohol (140 proof) cannot fly at all. Some barrel proof releases have gone over that line, so check the proof before you plan to carry one.",
          "Shipping is often simpler. Rules vary by state and change often, so the shipping page carries the current position.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Atlanta?",
        answer:
          "400 miles, about six and a quarter hours by road — I-75 north to Chattanooga, I-24 west through Nashville, then I-65 north to Exit 112 and KY-245 east.",
      },
      {
        question: "Is there a Bourbon & Oak in Atlanta?",
        answer:
          "No. We have one distillery, in Bardstown, Kentucky, and one shop, in Lexington. There is nothing in Georgia — this page is about reaching us, not a local branch.",
      },
      {
        question: "Is it better to fly or drive from Atlanta?",
        answer:
          "Flying into Louisville is about ninety minutes plus a 45 minute drive, usually less than half the door-to-door time. You will still need a car at the other end, which closes some of the cost gap.",
      },
      {
        question: "Where should I stop on the drive up?",
        answer:
          "Nashville is almost exactly halfway and makes an obvious overnight in each direction, which turns the journey into part of the trip rather than a cost of it.",
      },
      {
        question: "How many time zones does the drive cross?",
        answer:
          "Two changes that mostly cancel out. Atlanta is Eastern, middle Tennessee is Central, and Kentucky's Bardstown is Eastern again — you net out an hour later than your car clock suggests.",
      },
      {
        question: "Can I fly home with bottles?",
        answer:
          "In checked baggage only, and nothing above 70 percent alcohol may fly at all. Some barrel proof releases have gone over that line, so check the proof first — shipping is often simpler.",
      },
    ],
  },
  {
    slug: "detroit",
    updatedAt: "2026-12-13",
    city: "Detroit",
    isPrimarySite: false,
    cardSummary:
      "I-75 almost the whole way down through Ohio — 393 miles, about six and a half hours, and no time change at all.",
    driveNote: "393 miles · about 6 hr 30 min via I-75 south",
    title: "Visiting From Detroit",
    h1: "Getting to Kentucky Bourbon Country From Detroit",
    subtitle:
      "One interstate for most of 393 miles, no clock change, and a stretch of Ohio you will not have to think about — Detroit to the Bourbon Capital of the World.",
    metaTitle: "Kentucky Bourbon Distillery From Detroit | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 393 miles from Detroit — about six and a half hours down I-75 through Ohio. The route, where to break it, and how to plan the weekend.",
    keywords: [
      "Kentucky bourbon distillery from Detroit",
      "Detroit to Bardstown Kentucky",
      "Kentucky Bourbon Trail from Detroit",
      "bourbon weekend from Detroit",
      "Michigan to Kentucky bourbon trip",
      "I-75 south bourbon trail",
      "bourbon tasting trip from Detroit",
      "Detroit whiskey road trip",
      "long weekend from Detroit",
    ],
    heroImage: "/process-distillery.webp",
    heroAlt:
      "The still house at Bourbon & Oak in Kentucky, a road trip south of Detroit",
    intro: [
      "Bourbon & Oak has no Detroit location and none in Michigan. There is one distillery, in Bardstown, Kentucky, 393 miles south of you — about six and a half hours.",
      "It is the simplest long drive on this page: I-75 does nearly all of it, and unlike the runs from Chicago or St. Louis there is no time change to plan around.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "I-75 south out of Detroit, down the length of Ohio past Toledo, Dayton and Cincinnati, across the river into Kentucky. Pick up I-71 south toward Louisville, then Exit 112 for KY-245 east into Bardstown. 393 miles, about six and a half hours in clear conditions.",
          "Two places will decide how the day feels: Toledo early on, and Cincinnati near the end. Both back up at rush hour, and the Cincinnati stretch is the one worth timing your departure around.",
        ],
        list: [
          "1876 Oak Barrel Lane, Bardstown, KY 40004",
          "393 miles · about 6 hours 30 minutes",
          "Free on-site parking, including coach and RV spaces",
          "Detroit and Bardstown are both on Eastern time — no clock change",
        ],
      },
      {
        heading: "Where to Break It",
        paragraphs: [
          "Six and a half hours is enough that arriving fresh matters more than arriving early. Cincinnati sits about two-thirds of the way and is the obvious overnight if you want to split the drive.",
          "It is also a genuinely good stop rather than a functional one — and we have a whole page for people coming the last leg from there, since Cincinnati is only about an hour and a half out.",
        ],
        list: [
          "Friday: drive to Cincinnati, night there",
          "Saturday: the last ninety minutes down, afternoon tour with us",
          "Sunday: one or two more trail stops, then home",
        ],
      },
      {
        heading: "What Is On Site",
        paragraphs: [
          "This is a working distillery rather than a visitor centre with a still parked outside for photographs.",
        ],
        list: [
          "The mash floor and still house, in operation on production days",
          "Rickhouse No. 7, our newest warehouse, holding 20,000 barrels",
          "The tasting room, where flights are poured at cask strength and proofed side by side",
          "The bottling line and single-barrel selection room",
        ],
      },
      {
        heading: "Flying Instead",
        paragraphs: [
          "Louisville Muhammad Ali International (SDF) is a short hop from Detroit Metro, and Bardstown is about 45 minutes further by car. Door to door it usually beats the drive comfortably.",
          "You will need a car at the other end either way — there is no public transport that reaches us, and no practical way to work the Bourbon Trail without one.",
        ],
      },
      {
        heading: "Designated Drivers",
        paragraphs: [
          "Six and a half hours home after a tasting is not a drive anyone should be planning, and Kentucky's limit arrives well before most people expect it to.",
          "Nominate a driver before you leave Michigan, or book the night. Every flight can be poured as take-away samples instead, and we would rather you carried it home than rushed the room.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Detroit?",
        answer:
          "393 miles, about six and a half hours. I-75 south through Ohio to Cincinnati, then I-71 toward Louisville and off at Exit 112 for KY-245 east.",
      },
      {
        question: "Is there a Bourbon & Oak in Detroit?",
        answer:
          "No. There is one distillery, at 1876 Oak Barrel Lane in Bardstown, Kentucky, and one shop, in Lexington. Nothing in Michigan — this page exists to help you get here.",
      },
      {
        question: "Do I lose an hour driving from Detroit?",
        answer:
          "No. Detroit and Bardstown are both on Eastern time and this route stays in it the whole way, unlike the drives from Chicago or St. Louis.",
      },
      {
        question: "Where is the best place to break the drive?",
        answer:
          "Cincinnati, about two-thirds of the way down, leaving roughly ninety minutes for the morning. It is a good overnight in its own right rather than just a convenient one.",
      },
      {
        question: "Is flying worth it from Detroit?",
        answer:
          "Usually. Louisville is a short hop from Detroit Metro and Bardstown is 45 minutes further by car, which beats six and a half hours of driving. You will still need a car at the other end.",
      },
      {
        question: "Can you ship to a Michigan address instead?",
        answer:
          "Rules for shipping spirits across state lines vary by state and change often. The shipping page carries the current position.",
      },
    ],
  },

  {
    slug: "bowling-green",
    updatedAt: "2026-08-30",
    city: "Bowling Green",
    isPrimarySite: false,
    cardSummary:
      "Straight up the Bluegrass Parkway, and the easiest bourbon day trip in southern Kentucky.",
    driveNote: "76 miles · about 1 hr 20 min via the Bluegrass Parkway",
    title: "Bourbon Distillery Near Bowling Green",
    h1: "A Kentucky Distillery 80 Minutes From Bowling Green",
    subtitle:
      "We are in Bardstown, north-east of you — an easy morning drive through the middle of bourbon country.",
    metaTitle: "Bourbon Distillery Near Bowling Green, KY | Bourbon & Oak",
    metaDescription:
      "Looking for a bourbon distillery near Bowling Green? Bourbon & Oak is 76 miles north-east in Bardstown — routes, drive time and how to plan the day.",
    keywords: [
      "bourbon distillery near Bowling Green",
      "Bowling Green bourbon tour",
      "day trip from Bowling Green Kentucky",
      "Bardstown from Bowling Green",
      "southern Kentucky bourbon trail",
      "distillery tour near Bowling Green KY",
    ],
    heroImage: "/process-rickhouse.webp",
    heroAlt:
      "Barrels resting in a Kentucky rickhouse at a distillery within driving distance of Bowling Green",
    intro: [
      "Bourbon & Oak is not in Bowling Green. Our distillery is in Bardstown, 76 miles north-east, and the drive takes about an hour and twenty minutes.",
      "Bowling Green sits in an awkward spot for bourbon: close enough to Kentucky's distilling heartland to feel like it should be part of it, far enough south that almost nothing is on your doorstep. The good news is that the run north is genuinely simple — one parkway, very little traffic, and you arrive in the middle of the densest concentration of working distilleries anywhere.",
    ],
    sections: [
      {
        heading: "The Drive From Bowling Green",
        paragraphs: [
          "The straightforward route is the William H. Natcher Parkway north to Elizabethtown, then the Bluegrass Parkway east and down into Bardstown. Around 76 miles, about an hour and twenty minutes, and almost all of it is open road.",
          "The slower alternative runs north on US-31E through Glasgow and Hodgenville. It adds roughly half an hour and passes Abraham Lincoln's birthplace, which makes it a better choice if the distillery is one stop in a longer day rather than the whole point of it.",
        ],
      },
      {
        heading: "Making a Day of It",
        paragraphs: [
          "Bowling Green is far enough away that a rushed afternoon does not work well. Treat it as a full day and the trip becomes considerably more enjoyable.",
        ],
        list: [
          "Leave by nine. Morning tours are quieter and the parkway is empty before the Louisville commute reaches it",
          "Book two distillery tours at most — three hours on rickhouse floors is more tiring than it sounds",
          "Eat in Bardstown before driving back rather than starting a 90 minute drive hungry",
          "Settle the designated driver question before the first pour, not after it",
          "If you would rather not drive at all, several Louisville tour operators will collect from a hotel and handle the day end to end",
        ],
      },
      {
        heading: "Why the Trip Is Worth Making",
        paragraphs: [
          "Bowling Green has a good bar scene and a growing number of places pouring serious Kentucky whiskey, so the argument for driving 76 miles is not really about the pour at the end. It is about standing inside a working rickhouse.",
          "A nine-storey warehouse in August is not a visitor attraction pretending to be industry — it is the industry. The heat on the upper floors is genuinely uncomfortable, the air is thick with evaporating whiskey, and the barrels creak as they expand. Nothing in a tasting room communicates what aging actually is in the way that ten minutes on the top floor does.",
        ],
      },
      {
        heading: "Shipping to Bowling Green",
        paragraphs: [
          "If the drive is not happening this month, we ship. Kentucky permits direct-to-consumer spirits shipping, so Bowling Green addresses are straightforward. Rules outside Kentucky vary considerably and a handful of states prohibit it altogether.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown from Bowling Green?",
        answer:
          "About 76 miles, or an hour and twenty minutes, via the Natcher Parkway north to Elizabethtown and then the Bluegrass Parkway east.",
      },
      {
        question: "Is there a bourbon distillery in Bowling Green?",
        answer:
          "Bowling Green has bars and retailers with strong Kentucky whiskey selections, but the large working distilleries sit north in the Bardstown, Loretto and Frankfort corridor. Bourbon & Oak is in Bardstown, 76 miles away.",
      },
      {
        question:
          "Can I do a bourbon day trip from Bowling Green without driving?",
        answer:
          "Not directly. There is no train or public bus to Bardstown. The practical options are a hire car, a private driver, or joining a coach tour that departs from Louisville about an hour north of you.",
      },
      {
        question: "What is the most scenic route from Bowling Green?",
        answer:
          "US-31E north through Glasgow and Hodgenville. It adds roughly thirty minutes over the parkway route and passes the Abraham Lincoln Birthplace National Historical Park.",
      },
      {
        question: "Do you ship bourbon to Bowling Green?",
        answer:
          "Yes. Kentucky allows direct-to-consumer shipping, so Bowling Green deliveries are routine. An adult aged 21 or over must sign with photo ID at the door.",
      },
    ],
  },
  {
    slug: "owensboro",
    updatedAt: "2026-08-30",
    city: "Owensboro",
    isPrimarySite: false,
    cardSummary:
      "Kentucky's fourth city, two hours west of us, with a bourbon history of its own worth knowing.",
    driveNote:
      "92 miles · about 1 hr 45 min via the Bluegrass and Natcher parkways",
    title: "Bourbon Distillery Near Owensboro",
    h1: "A Kentucky Distillery Under Two Hours From Owensboro",
    subtitle:
      "We are in Bardstown, east along the parkways — and Owensboro has more claim to bourbon history than most visitors realise.",
    metaTitle: "Bourbon Distillery Near Owensboro, KY | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 92 miles east of Owensboro in Bardstown. Drive times, routes, and how Owensboro's own distilling history fits the Kentucky bourbon story.",
    keywords: [
      "bourbon distillery near Owensboro",
      "Owensboro Kentucky bourbon",
      "day trip from Owensboro",
      "Bardstown from Owensboro",
      "western Kentucky whiskey",
      "distillery tour near Owensboro KY",
    ],
    heroImage: "/process-cooperage.webp",
    heroAlt:
      "A cooper working on a charred oak bourbon barrel at a Kentucky distillery near Owensboro",
    intro: [
      "Bourbon & Oak is in Bardstown, 92 miles east of Owensboro — a drive of about an hour and forty-five minutes on good roads.",
      "Owensboro is one of the more interesting places to write a page like this from, because unlike most cities in our catchment it is not simply near bourbon country. It was part of it. Daviess County distilled whiskey commercially through the nineteenth century, and the Ohio River that made the city a shipping hub is the same river that carried Kentucky whiskey to market.",
    ],
    sections: [
      {
        heading: "The Drive From Owensboro",
        paragraphs: [
          "Take the Natcher Parkway south-east toward Bowling Green, then pick up the Bluegrass Parkway heading east at Elizabethtown and follow it into Bardstown. Roughly 92 miles and an hour and forty-five minutes, almost entirely on parkway.",
          "The alternative is US-60 east to Hardinsburg and then south, which is slower and more winding but takes you along the river country for part of the way. In poor weather the parkway route is the more sensible of the two by a wide margin.",
        ],
      },
      {
        heading: "Owensboro's Own Whiskey History",
        paragraphs: [
          "Before Prohibition, Daviess County was a serious distilling district — enough that the county name still appears on whiskey labels today. Prohibition closed the industry there as thoroughly as everywhere else, and unlike Nelson and Franklin counties it never fully returned at the same scale. Distilling has come back to the area in recent decades, and the Ohio River corridor is once again producing whiskey.",
          "This is worth knowing before you visit us, because it changes the frame. Bardstown is not where bourbon happens and Owensboro is not where it does not. Both are pieces of a Kentucky industry that concentrated in a few counties after Prohibition largely for reasons of capital and surviving licences.",
        ],
      },
      {
        heading: "Planning the Day",
        paragraphs: [
          "At just under two hours each way, this is a full day out rather than an afternoon. It works well as an overnight if you would rather not drive home after tasting.",
        ],
        list: [
          "Aim to leave by half past eight for a late-morning tour slot",
          "Two distilleries is the honest maximum with a drive of this length at both ends",
          "Bardstown has enough places to stay that an overnight is easy to arrange and removes the driver problem entirely",
          "If you are combining with Louisville, that adds only 40 miles and makes an overnight considerably more worthwhile",
        ],
      },
      {
        heading: "Shipping to Owensboro",
        paragraphs: [
          "Kentucky permits direct-to-consumer spirits shipping, so Owensboro orders arrive without complication. If you are sending a bottle to someone in another state, check the rules first — several states prohibit inbound spirits shipments entirely.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown from Owensboro?",
        answer:
          "About 92 miles, or an hour and forty-five minutes, using the Natcher Parkway south-east and then the Bluegrass Parkway east from Elizabethtown.",
      },
      {
        question: "Was bourbon ever made in Owensboro?",
        answer:
          "Yes. Daviess County was a significant commercial distilling district in the nineteenth century, and the county name still appears on whiskey labels. Prohibition ended the industry locally, and unlike Nelson County it did not return at the same scale, though distilling has come back to the Ohio River corridor in recent decades.",
      },
      {
        question: "Is the drive from Owensboro worth it for one distillery?",
        answer:
          "For a single tasting room, probably not. For a working rickhouse and two tours in Bardstown, where several distilleries sit close together, it is a straightforward day out — and an overnight removes the question of who drives home.",
      },
      {
        question: "Do you ship bourbon to Owensboro?",
        answer:
          "Yes. Kentucky allows direct-to-consumer shipping, so Owensboro addresses are routine. Someone aged 21 or over must sign with photo ID at delivery.",
      },
    ],
  },
  {
    slug: "evansville",
    updatedAt: "2026-08-30",
    city: "Evansville",
    isPrimarySite: false,
    cardSummary:
      "Cross the Ohio and you are in bourbon country — about two hours from the rickhouse door.",
    driveNote: "118 miles · about 2 hr via US-231 and the parkways",
    title: "Bourbon Distillery Near Evansville",
    h1: "A Kentucky Distillery Two Hours From Evansville",
    subtitle:
      "We are in Bardstown, across the river and east — the closest real bourbon country to southern Indiana.",
    metaTitle: "Bourbon Distillery Near Evansville, IN | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 118 miles from Evansville in Bardstown, Kentucky. Routes across the Ohio, drive time, and what Indiana visitors should know about shipping.",
    keywords: [
      "bourbon distillery near Evansville",
      "Evansville Indiana bourbon trail",
      "day trip from Evansville",
      "Kentucky distillery from southern Indiana",
      "Bardstown from Evansville",
      "bourbon tour near Evansville IN",
    ],
    heroImage: "/image4.webp",
    heroAlt:
      "Kentucky bourbon bottles on a distillery shelf within driving distance of Evansville, Indiana",
    intro: [
      "Bourbon & Oak is in Bardstown, Kentucky — 118 miles from Evansville, or about two hours once you are across the Ohio River.",
      "Southern Indiana has an unusual relationship with bourbon. Indiana distils a great deal of American whiskey, much of it in Lawrenceburg on the other side of the state, and a good deal of what is sold as bourbon nationally was made there. What Indiana does not have is Kentucky's density of visitable working distilleries, which is why the drive south-east is the one worth making.",
    ],
    sections: [
      {
        heading: "The Drive From Evansville",
        paragraphs: [
          "Cross at Henderson and take US-60 east, or run the Audubon and Natcher parkways to Bowling Green and cut back north-east on the Bluegrass Parkway. Both come in around 118 to 130 miles and roughly two hours; the parkway route is longer in distance and usually quicker in practice.",
          "Bear in mind the time zone. Evansville sits in Central Time and Bardstown is in Eastern, so you lose an hour heading east. A ten o'clock departure puts you at a distillery door at one in the afternoon, not noon — the single most common planning mistake visitors from this direction make.",
        ],
      },
      {
        heading: "What Indiana Visitors Should Know About Shipping",
        paragraphs: [
          "This is the practical difference between an Indiana address and a Kentucky one, and it is worth stating plainly. Kentucky permits direct-to-consumer spirits shipping. Rules elsewhere vary by state, and a handful prohibit inbound spirits shipments outright, so check your own state's position before ordering rather than after.",
          "Where shipping is permitted, an adult aged 21 or over must sign with photo ID at delivery. Carriers will not leave spirits on a doorstep, and they will not release a package to anyone who cannot produce identification.",
        ],
      },
      {
        heading: "Making the Day Work",
        paragraphs: [
          "Two hours each way plus the time change makes this a committed day. It rewards a little planning.",
        ],
        list: [
          "Set out early and remember you lose an hour crossing into Eastern Time",
          "Book tour slots in advance — arriving unannounced at two in the afternoon usually means the last tour has gone",
          "Two distilleries, not four. Bardstown's cluster means you can walk between some of them",
          "Consider staying over. A two hour drive after a tasting flight is a poor end to a good day",
        ],
      },
      {
        heading: "Why Bardstown Rather Than a Closer Stop",
        paragraphs: [
          "There are perfectly good places to drink whiskey much closer to Evansville, and if the goal is a nice pour you should use them. The reason to drive is the rickhouse — a working nine-storey warehouse holding tens of thousands of barrels, with the heat and the smell and the sound of the wood moving.",
          "That is the part of bourbon that cannot be shipped, photographed or explained. It is why the drive exists.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Evansville, Indiana?",
        answer:
          "About 118 miles by the direct route and roughly two hours' driving. Remember that Evansville is on Central Time and Bardstown is on Eastern, so you lose an hour travelling east.",
      },
      {
        question: "Can bourbon be shipped to an Indiana address?",
        answer:
          "Shipping rules for distilled spirits are set state by state and change periodically, so check the current position for your address before ordering. Where shipping is permitted, an adult aged 21 or over must sign with photo ID at delivery and carriers will not leave the package unattended.",
      },
      {
        question: "What is the best route from Evansville to bourbon country?",
        answer:
          "Either US-60 east after crossing at Henderson, or the Audubon and Natcher parkways to Bowling Green then the Bluegrass Parkway north-east. The parkway option is farther on the map and usually faster in practice.",
      },
      {
        question: "Is there a distillery closer to Evansville than Bardstown?",
        answer:
          "There is whiskey production nearer, including along the Ohio River corridor in western Kentucky, but the concentration of visitable working distilleries is in the Bardstown, Loretto and Frankfort area, roughly two hours east.",
      },
    ],
  },
  {
    slug: "knoxville",
    updatedAt: "2026-08-30",
    city: "Knoxville",
    isPrimarySite: false,
    cardSummary:
      "A morning north through the Cumberland Gap and you are in Kentucky bourbon country by lunch.",
    driveNote: "235 miles · about 3 hr 45 min via I-75 north",
    title: "Bourbon Distillery Near Knoxville",
    h1: "Kentucky Bourbon Country, Under Four Hours From Knoxville",
    subtitle:
      "We are in Bardstown — straight up I-75 and west, and a very different proposition from Tennessee whiskey.",
    metaTitle: "Kentucky Bourbon Distillery Near Knoxville, TN | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak is 235 miles north of Knoxville in Bardstown, Kentucky. Drive time, the I-75 route, and how Kentucky bourbon differs from Tennessee whiskey.",
    keywords: [
      "bourbon distillery near Knoxville",
      "Kentucky bourbon trail from Knoxville",
      "road trip from Knoxville to Kentucky",
      "Bardstown from Knoxville",
      "Tennessee whiskey vs Kentucky bourbon",
      "weekend bourbon trip from Knoxville",
    ],
    heroImage: "/image2.webp",
    heroAlt:
      "A Kentucky distillery tasting room set for a bourbon flight, a weekend drive from Knoxville",
    intro: [
      "Bourbon & Oak is in Bardstown, Kentucky, 235 miles north of Knoxville — a shade under four hours up I-75.",
      "That is a weekend, not a day trip, and it is worth being honest about that up front. What makes the drive worthwhile for Knoxville visitors is not that Kentucky has whiskey and Tennessee does not. It is that the two states make it differently, and tasting them a few hours apart is the clearest way to understand what separates them.",
    ],
    sections: [
      {
        heading: "The Drive From Knoxville",
        paragraphs: [
          "I-75 north through the Cumberland Gap country to Lexington, then west on the Bluegrass Parkway to Bardstown. Around 235 miles and three hours forty-five without stops. The northern half through the Kentucky bluegrass is genuinely handsome driving.",
          "If you have the time, breaking the trip at Lexington is the better plan. It puts you in horse country for an afternoon, and it means arriving at a distillery rested rather than four hours into a windscreen.",
        ],
      },
      {
        heading:
          "Kentucky Bourbon and Tennessee Whiskey Are Not the Same Thing",
        paragraphs: [
          "Both are made from a mash of at least 51% corn and aged in new charred oak. The legal difference that matters is a step Tennessee producers apply and Kentucky ones generally do not: filtering the new spirit through sugar maple charcoal before barrelling, known as the Lincoln County Process.",
          "That step strips some of the heavier congeners and produces a softer, sweeter, slightly sootier spirit. It is not a lesser process, and Tennessee whiskey that has been through it is still, by federal definition, capable of meeting the bourbon standard. It simply tastes different, and the difference is easiest to hear when you try them close together rather than months apart.",
        ],
      },
      {
        heading: "Building a Weekend",
        paragraphs: [
          "Four hours each way means an overnight at minimum, and two nights makes the trip considerably better value for the driving.",
        ],
        list: [
          "Drive up Friday afternoon and stay in Bardstown or Lexington rather than starting at dawn on Saturday",
          "Saturday: two distillery tours, spaced with lunch, in the Bardstown cluster",
          "Sunday morning: one more stop or the Bardstown square, then home by mid-afternoon",
          "Book tours before you leave Tennessee. Weekend slots at the better-known distilleries go early",
          "Check what you can legally carry home across state lines before buying more than a bottle or two",
        ],
      },
      {
        heading: "Shipping to Tennessee",
        paragraphs: [
          "If the drive is not happening this season, shipping may be. Rules for inbound spirits shipments are set state by state and change from time to time, so check the current position for your address before ordering. Where it is permitted, an adult aged 21 or over must sign with photo identification at delivery.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Kentucky bourbon country from Knoxville?",
        answer:
          "Bardstown is about 235 miles north of Knoxville, roughly three hours forty-five minutes via I-75 to Lexington and then the Bluegrass Parkway west. It is a weekend trip rather than a day trip.",
      },
      {
        question:
          "What is the difference between Tennessee whiskey and Kentucky bourbon?",
        answer:
          "Both use a mash of at least 51% corn aged in new charred oak. Tennessee producers additionally filter the new spirit through sugar maple charcoal before barrelling — the Lincoln County Process — which removes some heavier congeners and gives a softer, sweeter, slightly sootier character.",
      },
      {
        question: "Should I break the drive from Knoxville?",
        answer:
          "Lexington is the natural stop, roughly three hours in and about an hour from Bardstown. Staying there puts you in horse country for an afternoon and means arriving at a distillery rested rather than straight off four hours of interstate.",
      },
      {
        question: "Can I bring bourbon home to Tennessee from Kentucky?",
        answer:
          "Personal transport of alcohol across state lines is governed by state law and quantity limits vary, so check Tennessee's current allowance before buying in volume. For anything beyond a bottle or two it is worth confirming in advance.",
      },
    ],
  },
  {
    slug: "cleveland",
    updatedAt: "2026-10-18",
    city: "Cleveland",
    isPrimarySite: false,
    cardSummary:
      "One interstate for five hundred minutes. I-71 runs from downtown Cleveland to downtown Louisville without asking anything of you but patience.",
    driveNote: "about 380 miles · roughly 6 hr 30 min via I-71 south",
    title: "Visiting From Cleveland",
    h1: "A Kentucky Bourbon Distillery About Six and a Half Hours From Cleveland",
    subtitle:
      "I-71 south, almost the whole way — Columbus, Cincinnati, Louisville, and then fifteen slow miles of two-lane road into Bardstown.",
    metaTitle:
      "Bourbon Distillery Near Cleveland | Bourbon & Oak, Bardstown KY",
    metaDescription:
      "Bourbon & Oak is about 380 miles south of Cleveland in Bardstown, Kentucky — roughly six and a half hours down I-71. The route, the two chokepoints, why you should not fly, and why Cleveland already owns a piece of this story.",
    keywords: [
      "bourbon distillery near Cleveland",
      "Cleveland to Bardstown",
      "Cleveland to Kentucky bourbon trail",
      "I-71 south road trip",
      "bourbon trip from Cleveland Ohio",
      "Cleveland to Louisville drive",
      "Kentucky bourbon weekend from Ohio",
      "distillery tour from Cleveland",
    ],
    heroImage: "/blog-age.webp",
    heroAlt:
      "Aged Kentucky bourbon at the Bourbon & Oak distillery in Bardstown, about six and a half hours south of Cleveland",
    intro: [
      'Bourbon & Oak has no Cleveland location and no Ohio location. There is one distillery, in Bardstown, Kentucky, roughly 380 miles south of you. We say that plainly because a search for "bourbon distillery near Cleveland" returns a great deal of writing that implies otherwise.',
      "What Cleveland does have is a genuine claim on this story — not a marketing one, an actual documented one, involving a set of copper stills that spent twenty years in a Bardstown garage before an Ohio distiller bought them. More on that below. First, the drive.",
    ],
    sections: [
      {
        heading: "The Drive From Cleveland",
        paragraphs: [
          "About 380 miles and roughly six and a half hours. The remarkable thing is how little navigation it asks for: I-71 begins at the I-90 interchange in downtown Cleveland and ends in downtown Louisville, and you are on it for something like eighty-five per cent of the trip.",
          "There is exactly one fork that matters. I-71 and I-75 run combined from Cincinnati across the Ohio River, and they separate near Walton, Kentucky. Stay on I-71 for Louisville. I-75 goes to Lexington, and taking it by accident costs you about an hour.",
          "At Louisville, leave I-71 at Exit 9A for I-265 — the Gene Snyder Freeway — and run south. That is the signed route for traffic heading to I-65 south, and it keeps you clear of the Kennedy Interchange downtown. Then I-65 south to Exit 112, and KY-245 east for the last fifteen miles.",
        ],
        list: [
          "About 380 miles, roughly 6 hours 30 minutes on a clear run",
          "I-71 south from downtown Cleveland through Columbus and Cincinnati",
          "Bear right onto I-71 at the I-75 split near Walton, KY — this is the one costly wrong turn",
          "Louisville: I-71 Exit 9A onto I-265 (Gene Snyder) south, avoiding downtown",
          "I-65 south to Exit 112, then KY-245 east 15 miles into Bardstown",
          "No time-zone change — Cleveland and Bardstown are both on Eastern time",
        ],
      },
      {
        heading: "Two Chokepoints and One Hill",
        paragraphs: [
          "The route has no mountains and no passes. What it has are two construction zones and one notorious grade, and all three are worth knowing before you set off rather than from the middle of a queue.",
          "Cincinnati is the serious one. The Brent Spence Bridge Corridor Project broke ground in May 2026 on precisely the stretch of I-71 you need, and the existing 1963 bridge has been restriped from four lanes each way to three. Ramp closures are live and the corridor is not due to finish until around 2031. It is toll-free — both states took federal money specifically so it would not have to be tolled — but check conditions before you leave.",
          "Immediately south of that bridge comes the Cut-in-the-Hill, the grade through Covington and Fort Wright. It has a local nickname we will not repeat approvingly and a crash record that earned it a concrete median wall. Southbound you are climbing it, which is the better direction to take it in, but it closes often enough to be the single likeliest place on this trip to lose an hour.",
          "Columbus is the quieter problem: the I-70/I-71 downtown rebuild is a multi-year programme now expected to run past 2030, about 150 miles into your drive.",
        ],
      },
      {
        heading: "Do Not Fly This One",
        paragraphs: [
          "There is no nonstop flight from Cleveland Hopkins to Louisville. Google Flights, Kayak and the route databases all agree, and a Southwest page claiming dozens of weekly Cleveland-to-Louisville flights is counting connections rather than nonstops.",
          "Which means flying is four to five hours gate to gate through Chicago, Detroit, Atlanta or Washington, plus getting to the airport, plus security, plus collecting a rental car at the far end, plus the forty-five-minute drive from Louisville down to us. Driving is genuinely the faster door-to-door option from Cleveland, and you arrive with your own car and somewhere to put the bottles.",
        ],
        list: [
          "No nonstop CLE to SDF exists — every itinerary connects",
          "Louisville Muhammad Ali International (SDF) is the nearest airport to us",
          "SDF to Bardstown is about 40 miles and roughly 45 minutes",
          "Bardstown's own Samuels Field is general aviation only, with no scheduled service",
        ],
      },
      {
        heading: "Worth Stopping For On I-71",
        paragraphs: [
          "Six and a half hours is a lot of interstate, and the Ohio stretch has more going on just off the ramps than the signage suggests.",
        ],
        list: [
          "Grandpa's Cheesebarn at Ashland, around an hour in, off Exit 186",
          "The Ohio State Reformatory at Mansfield, where The Shawshank Redemption was filmed, off Exit 169",
          "Columbus, roughly the halfway mark, for COSI and the Short North",
          "Kings Island at Mason, off Exit 25 for southbound traffic",
          "Bernheim Arboretum and Research Forest at Clermont, directly off Exit 112 on your final approach",
          "Jim Beam's home site, also at Clermont, a mile and a half east on KY-245",
        ],
      },
      {
        heading: "Cleveland Already Owns a Piece of This",
        paragraphs: [
          "Here is the story. In 1976, Vendome Copper & Brass Works of Louisville built a set of pot stills for the original Michter's distillery at Schaefferstown, Pennsylvania. That distillery closed around 1990 and the stills were auctioned off. They ended up with David Beam, and they sat in a garage next to his motel — in Bardstown, a few minutes from where we are — for roughly twenty years.",
          "In 2011 they were bought by Tom Herbruck of Tom's Foolery Distillery in Chagrin Falls, just east of Cleveland. When Michter's came looking for them, they were told the equipment had been sold to Tom's Foolery the day before. In 2015 Herbruck sold them on to Michter's, and in January 2018 they were installed at Fort Nelson in Louisville, where the first Kentucky run through them was made by Ben Beam — David Beam's grandson.",
          "So a set of Louisville-built stills went from Pennsylvania to a Bardstown garage to an Ohio distillery twenty minutes from Cleveland, and then back to Kentucky. If you have visited Tom's Foolery, you have stood where they stood.",
        ],
      },
      {
        heading: "And Cleveland's Own Whiskey History",
        paragraphs: [
          "It is older than most Clevelanders realise. The first distillery in the settlement dates to 1800 — a secondhand still brought from Virginia, set up on the Cuyahoga at the foot of Superior Street, producing about two quarts of raw spirits a day. By 1831 there was a distillery on the strip of land cut off by the river's old bed and new channel, and that is how the district got the name it still carries: Whiskey Island.",
          "We will be honest about the rest, because the Encyclopedia of Cleveland History is: distilling never came close to brewing in Cleveland's economy, and it faded as a factor after 1860. Cleveland is a beer town with a whiskey footnote, not a whiskey town. But the footnote has a place name attached to it, which is more than most cities manage.",
          "The modern scene is small and genuinely distinctive. Cleveland Whiskey on Stones Levee pressure-ages its spirit and finishes it with woods you could never build a barrel from. Western Reserve Distillers in Lakewood works organically with grain from a farm seventy-odd miles away. And Tom's Foolery is still out at Chagrin Falls, making applejack, bourbon and rye — having replaced those Michter's stills with a new one built in Cleveland.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Cleveland?",
        answer:
          "About 380 miles, or roughly six and a half hours of driving. It is almost all one road: I-71 south from downtown Cleveland to Louisville, then I-65 south to Exit 112 and KY-245 east into Bardstown.",
      },
      {
        question: "Is there a nonstop flight from Cleveland to Louisville?",
        answer:
          "No. Every itinerary connects, typically through Chicago, Detroit, Atlanta or Washington, which puts flying at four to five hours gate to gate before you add airports and a rental car. Driving is the faster door-to-door option from Cleveland.",
      },
      {
        question: "Do I change time zones driving from Cleveland to Bardstown?",
        answer:
          "No. Cleveland and Bardstown are both on Eastern time, and the whole route stays in it. Kentucky is a split-zone state, but the Central line sits west and south of Bardstown, so you never reach it.",
      },
      {
        question:
          "What is the worst stretch of the Cleveland to Kentucky drive?",
        answer:
          "Cincinnati. The Brent Spence Bridge corridor has been under construction since May 2026 and the bridge is restriped from four lanes to three each way. Immediately south of it is the Cut-in-the-Hill grade through Covington, which has a bad crash record and closes often.",
      },
      {
        question: "Can I do Cleveland to Bardstown as a day trip?",
        answer:
          "No. Thirteen hours of driving round trip before you have seen anything, and you cannot sensibly taste bourbon and then drive six and a half hours home. Stay overnight in Bardstown, or break the journey in Louisville.",
      },
      {
        question: "Does Cleveland have any connection to Kentucky bourbon?",
        answer:
          "A real one. The pot stills now running at Michter's Fort Nelson in Louisville spent twenty years in a Bardstown garage before Tom's Foolery Distillery in Chagrin Falls, just outside Cleveland, bought them in 2011 and sold them on to Michter's in 2015.",
      },
    ],
  },
  {
    slug: "pittsburgh",
    updatedAt: "2026-10-18",
    city: "Pittsburgh",
    isPrimarySite: false,
    cardSummary:
      "Seven hours west and south, ending at the exit ramp where Pittsburgh's own whiskey has been made since 1987.",
    driveNote: "about 420 miles · roughly 7 hr via I-79, I-70 and I-71",
    title: "Visiting From Pittsburgh",
    h1: "A Kentucky Bourbon Distillery About Seven Hours From Pittsburgh",
    subtitle:
      "You are coming from the place that made American whiskey first — and the last exit of your drive is where Old Overholt ended up.",
    metaTitle:
      "Bourbon Distillery Near Pittsburgh | Bourbon & Oak, Bardstown KY",
    metaDescription:
      "Bourbon & Oak is about 420 miles from Pittsburgh in Bardstown, Kentucky — roughly seven hours via Wheeling, Columbus and Cincinnati. The route, the tolls you will not pay, and why Pittsburgh outproduced Kentucky in 1810.",
    keywords: [
      "bourbon distillery near Pittsburgh",
      "Pittsburgh to Bardstown",
      "Pittsburgh to Kentucky bourbon trail",
      "Monongahela rye",
      "Whiskey Rebellion",
      "Old Overholt Pennsylvania",
      "bourbon trip from Pittsburgh",
      "Pittsburgh to Louisville drive",
    ],
    heroImage: "/process-cooperage.webp",
    heroAlt:
      "Charred oak barrels at Bourbon & Oak in Bardstown, Kentucky, about seven hours from Pittsburgh",
    intro: [
      "Bourbon & Oak has no Pittsburgh location and no Pennsylvania location. There is one distillery, in Bardstown, Kentucky, about 420 miles away. We are saying so plainly, as we do on every one of these pages.",
      "What makes Pittsburgh different from the other cities we write these for is that you are not visiting whiskey country. You are leaving it. Western Pennsylvania made American whiskey before Kentucky did, at greater volume, and the story of how that ended is the most interesting thing on this page.",
    ],
    sections: [
      {
        heading: "The Drive From Pittsburgh",
        paragraphs: [
          "About 420 miles and roughly seven hours. Three interstates do almost all of it: I-79 south for the first half-hour, I-70 west across the top of West Virginia and the width of Ohio, then I-71 south from Columbus to Louisville.",
          "The first turn comes quickly. I-79 and I-70 run together for a couple of miles through Washington, Pennsylvania, and you take I-70 west toward Wheeling. Twenty minutes later you cross the Ohio River at Wheeling, pass through the Wheeling Tunnel — the only tunnel on the whole route — and climb Two-Mile Hill out of the valley.",
          "After Columbus you join I-71 south. The one fork that matters is at Walton, Kentucky, where I-71 and I-75 separate: bear right for I-71 and Louisville. Take I-75 by mistake and you are going to Lexington. I-71 ends at the Kennedy Interchange in downtown Louisville, where you pick up I-65 south, come off at Exit 112, and run KY-245 east for the last fifteen miles.",
        ],
        list: [
          "About 420 miles, roughly 7 hours with one stop",
          "I-79 south to Washington, PA, then I-70 west toward Wheeling",
          "I-70 across the Ohio River at Wheeling and on through Cambridge and Zanesville to Columbus",
          "I-71 south from Columbus through Cincinnati and the Brent Spence Bridge",
          "Bear right for I-71 at the I-75 split near Walton, KY",
          "I-65 south from Louisville to Exit 112, then KY-245 east 15 miles into Bardstown",
          "No time-zone change — Pittsburgh and Bardstown are both Eastern",
        ],
      },
      {
        heading: "No Mountains, and No Tolls",
        paragraphs: [
          "People expect to cross the Appalachians going from Pittsburgh to Kentucky. You do not. The Allegheny Front — the escarpment that actually divides the mountains from the plateau — lies east of Pittsburgh, and Pittsburgh is already on the far side of it. Heading for Kentucky you follow the water downhill across the dissected plateau. The mountains are behind you before you start.",
          "The real climbs are modest: Two-Mile Hill out of Wheeling, and the rolling country across eastern Ohio. If you want hills, the alternate route south through West Virginia on I-79 to Charleston and then west on I-64 is genuinely hillier, about thirty-five miles longer, and skips Columbus and Cincinnati entirely.",
          "On tolls, the main route is free. It does not touch the Pennsylvania Turnpike — I-70 only shares road with the Turnpike well east of Pittsburgh — and the Blue Grass Parkway has been toll-free since 1991.",
        ],
        list: [
          "No mountain pass and no summit on the main route",
          "One tunnel: the Wheeling Tunnel, about a quarter of a mile",
          "No tolls on the main route; the Turnpike section of I-70 is east of Pittsburgh and not used",
          "Louisville's RiverLink tolls apply to the I-65 river bridges going north — you turn south, so you pay nothing",
          "Wheeling is a chronic work zone; I-470 and US 40 are the signed ways round it",
        ],
      },
      {
        heading: "Pittsburgh Made American Whiskey First",
        paragraphs: [
          "In 1810, Pennsylvania shipped somewhere around six and a half million gallons of distilled spirits, most of it Monongahela rye. Kentucky in the same year produced roughly two and a quarter million, most of it corn whiskey. Pennsylvania was outproducing Kentucky by about three to one, and the Monongahela valley was the centre of American distilling.",
          "Monongahela rye was its own thing, not a regional variation on bourbon. Corn was not plentiful in the valley, so the mash was rye and barley malt in a ratio of roughly four to one — the exact inverse of a bourbon mash bill. Pennsylvania distillers sweet-mashed rather than sour-mashed, almost universally. Many used a three-chamber still, a pot-and-column hybrid, and aged in heated multi-storey warehouses with no ricks at all.",
          "The scale was serious. John Gibson's distillery on the east bank of the Monongahela, built in 1856, was at one point the largest rye distillery in the world. It ran until 1919, when the property was sold to Pittsburgh Steel. The biggest rye distillery on earth became a steel mill, which is about as concise a summary of what happened to the valley as you could want.",
        ],
      },
      {
        heading: "The Whiskey Rebellion, and a Myth to Retire",
        paragraphs: [
          "The 1791 excise on distilled spirits was the first federal tax on a domestic product, and it landed hardest on exactly the wrong people. Small western stills paid about nine cents a gallon while large eastern distillers could elect a flat per-still rate that worked out nearer six. Worse, it had to be paid in coin, and coin barely existed on the frontier — where whiskey itself served as currency. Farmers were asked to pay a higher rate, in money they did not have, on the thing they were using as money.",
          "It escalated at Bower Hill in July 1794 and again at Braddock's Field that August, where something like seven thousand people assembled. Washington federalised nearly thirteen thousand militiamen and rode at their head — the only sitting president ever to lead troops in the field. Ten men were tried for treason, two were convicted, and Washington pardoned both. One was Philip Wigle, whose name is on a distillery in the Strip District today.",
          "Now the myth. You will read that the rebels fled to Kentucky and founded the bourbon industry. They did not. Kentucky had something like five hundred distilleries already operating, federal marshals had exactly the same jurisdiction there, and Kentucky had its own anti-tax violence. David Bradford, the rebellion's own spokesman, fled to Spanish territory — not Kentucky.",
          "The true migration story is better anyway, and it happened a century and a half later: the whiskey did not walk to Kentucky, the brands were sold there.",
        ],
      },
      {
        heading: "Old Overholt Is Waiting at Your Exit",
        paragraphs: [
          "Henry Overholt settled at West Overton, south-east of Pittsburgh, in 1800. His son Abraham took over the distillery in 1810 and a second site opened at Broad Ford in 1853. In 1881 the business passed to Abraham's grandson — Henry Clay Frick — who brought in Andrew Mellon as a partner.",
          "That partnership is why the brand still exists. Mellon's government connections secured a permit to sell existing stock as medicinal whiskey through Prohibition, so Old Overholt survived the dry years that killed almost everything else in the valley. Distilling at Broad Ford stopped in 1951, and in 1987 the James B. Beam Distilling Company bought the brand and moved production to Kentucky.",
          "Where it is made now is the part worth knowing. Old Overholt comes out of the Jim Beam distillery at Clermont, Kentucky — which sits at I-65 Exit 112. That is your exit. The last turn of a Pittsburgh driver's seven-hour journey is the ramp serving the place where Pennsylvania's oldest whiskey brand ended up.",
          "Frick, incidentally, was born on the Overholt farm in 1849 and worked at his grandfather's Broad Ford distillery as a young man. The site is preserved as West Overton Village, near Scottdale — but it is south-east of the city, the wrong way entirely for this trip. Make it a separate day.",
        ],
      },
      {
        heading: "Worth Stopping For",
        paragraphs: [
          "The first stop is barely a detour at all, and for a Pittsburgh driver it is the right way to start this particular journey.",
        ],
        list: [
          "Washington, PA — right at the I-70/I-79 split, 27 miles out. The David Bradford House is a National Historic Landmark, and Liberty Pole Spirits makes a Monongahela-style rye at 61% rye in the same town",
          "Wheeling, WV — the 1849 Wheeling Suspension Bridge, now permanently pedestrian-only, is a few minutes off I-70",
          "Cambridge, OH — I-70 Exit 180, the natural first-third fuel stop",
          "Columbus, OH — roughly the halfway mark and the sensible overnight if you split the drive",
          "Bernheim Forest and Jim Beam at Clermont, both directly off your final exit",
        ],
      },
      {
        heading: "Flying, and Whether to Bother",
        paragraphs: [
          "There is a nonstop, which puts Pittsburgh ahead of most cities we write these pages for. Breeze Airways flies Pittsburgh to Louisville in about an hour and a half, but only a couple of days a week, so the schedule rather than the flight time decides whether it works for you. Everything else connects, typically around three and a half hours.",
          "From Louisville Muhammad Ali International it is about forty minutes south to us. If the Breeze schedule lines up with your weekend it is comfortably the faster option; if it does not, seven hours of driving beats a connection through Detroit.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Pittsburgh?",
        answer:
          "About 420 miles, or roughly seven hours with one stop. The route is I-79 south briefly, I-70 west through Wheeling and Columbus, I-71 south through Cincinnati to Louisville, then I-65 south to Exit 112 and KY-245 into Bardstown.",
      },
      {
        question:
          "Does the drive from Pittsburgh to Kentucky cross the Appalachians?",
        answer:
          "No. The Allegheny Front lies east of Pittsburgh, and the city already sits on the plateau side of it, so you travel downhill across dissected plateau rather than over mountains. The only notable climb is Two-Mile Hill out of Wheeling.",
      },
      {
        question: "Are there tolls between Pittsburgh and Bardstown?",
        answer:
          "Not on the main route. It never uses the Pennsylvania Turnpike, and the Blue Grass Parkway has been toll-free since 1991. Louisville's RiverLink tolls only apply to the I-65 bridges heading north over the Ohio River, and you turn south.",
      },
      {
        question: "Is there a direct flight from Pittsburgh to Louisville?",
        answer:
          "Yes, but a thin one. Breeze Airways flies it nonstop in about an hour and a half, only a couple of days a week, so check the schedule before planning around it. Louisville airport is roughly forty minutes from Bardstown.",
      },
      {
        question:
          "Did Whiskey Rebellion distillers flee to Kentucky and start bourbon?",
        answer:
          "No, despite how often it is repeated. Kentucky already had hundreds of distilleries, federal marshals held the same jurisdiction there, and the rebellion's own spokesman David Bradford fled to Spanish territory instead. Historians consistently reject the migration story.",
      },
      {
        question: "What happened to Pennsylvania rye whiskey?",
        answer:
          "Prohibition and steel. Rye was already slipping before 1919, and the valley's distilleries were sold off or converted — the world's largest rye distillery became a Pittsburgh Steel property. The surviving brands left: Old Overholt went to Kentucky in 1987, and others became Canadian.",
      },
    ],
  },
  {
    slug: "memphis",
    updatedAt: "2026-10-18",
    city: "Memphis",
    isPrimarySite: false,
    cardSummary:
      "I-40 east to Nashville, I-65 north into Kentucky, and an hour that disappears in the last forty-five miles.",
    driveNote: "about 355 miles · roughly 5 hr 30 min via I-40 and I-65",
    title: "Visiting From Memphis",
    h1: "A Kentucky Bourbon Distillery About Five and a Half Hours From Memphis",
    subtitle:
      "Two interstates, one parkway, and a time-zone line that waits until the very end of the drive to take an hour off you.",
    metaTitle: "Bourbon Distillery Near Memphis | Bourbon & Oak, Bardstown KY",
    metaDescription:
      "Bourbon & Oak is about 355 miles from Memphis in Bardstown, Kentucky — roughly five and a half hours via Nashville. The route, where you lose an hour, and what actually separates Tennessee whiskey from bourbon.",
    keywords: [
      "bourbon distillery near Memphis",
      "Memphis to Bardstown",
      "Memphis to Kentucky bourbon trail",
      "Tennessee whiskey versus bourbon",
      "bourbon trip from Memphis",
      "Memphis to Louisville drive",
      "Kentucky bourbon weekend from Tennessee",
      "Lincoln County Process",
    ],
    heroImage: "/shop-shelves.webp",
    heroAlt:
      "Kentucky bourbon on the shelves at Bourbon & Oak in Bardstown, about five and a half hours north-east of Memphis",
    intro: [
      "Bourbon & Oak has no Memphis location and no Tennessee location. There is one distillery, in Bardstown, Kentucky, about 355 miles from you. We mention it because Memphis sits in whiskey country already, and the question of what separates what we make from what Tennessee makes has a genuinely interesting answer.",
      "The drive is straightforward and the arithmetic is not, because you lose an hour on the way — and not where you would expect to lose it.",
    ],
    sections: [
      {
        heading: "The Drive From Memphis",
        paragraphs: [
          "About 355 miles, and roughly five and a half hours of actual driving. Bardstown's own visitor directions take you this way, and it is the fastest option: I-40 east across Tennessee to Nashville, then I-65 north into Kentucky.",
          "Leave I-65 at Exit 93, just past Elizabethtown, for the Bluegrass Parkway east. Come off at Exit 21 onto US-31E and you are two miles from the middle of Bardstown.",
          "There is a second finish worth knowing. Stay on I-65 past Exit 93 to Exit 112 at Clermont, then take KY-245 south-east for fifteen miles. It costs you about twenty minutes, and it is the signed start of the Kentucky Bourbon Trail — Bernheim Forest and Jim Beam's home site are both on it, so the extra time buys you something.",
        ],
        list: [
          "About 355 miles, roughly 5 hours 30 minutes of driving on a clear run",
          "I-40 east to Nashville — 212 miles, and the only big city en route",
          "I-65 north from downtown Nashville into Kentucky",
          "I-65 Exit 93 to the Bluegrass Parkway east, then Exit 21 onto US-31E",
          "Or stay to I-65 Exit 112 and take KY-245 in past Bernheim and Jim Beam — about 20 minutes longer",
          "Elizabethtown, around I-65 Exits 91 to 94, is the last real cluster of fuel and food",
        ],
      },
      {
        heading: "The Hour You Lose, and Where",
        paragraphs: [
          "Memphis is on Central time. Bardstown is on Eastern. You lose an hour going, and get it back coming home — but the geography of it catches people out every season.",
          "You might assume the change happens at the Kentucky state line. It does not. The whole Tennessee leg is Central, and so is most of Kentucky's I-65 corridor: Bowling Green is Central, Mammoth Cave is Central, Cave City is Central. The line falls between I-65 Exit 71 and Exit 76, somewhere around twenty miles south of Elizabethtown.",
          "Put plainly: you stay on Memphis time for roughly the first three hundred miles and lose the hour in the last forty-five. A seven o'clock departure from Memphis does not get you here at half past twelve. It gets you here at half past one, and every year somebody misses a booking because of it.",
        ],
        list: [
          "Memphis is Central, Bardstown is Eastern — one hour lost eastbound",
          "The line sits between I-65 Exits 71 and 76, about twenty miles south of Elizabethtown",
          "Bowling Green, Mammoth Cave and Cave City are all still on Central time",
          "Build the change into your departure time, not your arrival time",
        ],
      },
      {
        heading: "Why Not Cut Across Western Kentucky",
        paragraphs: [
          "People look at a map and reasonably wonder why they should drive east to Nashville before turning north. The western route — US-51 up to Fulton, the Purchase Parkway, I-24, then the Western Kentucky Parkway east — does exist, and it is a few miles shorter.",
          "It is also consistently slower, by somewhere between fifteen and thirty-five minutes, and the reason is structural: there is no interstate from Memphis into western Kentucky. The first hundred and twenty-five miles are US-51, an at-grade highway with signals, and the Western Kentucky Parkway is a two-lane-each-way parkway rather than an interstate.",
          "It has one other catch. The parkway's western forty miles are signed as I-69 while the eastern stretch keeps the parkway name, which confuses navigation apps and printed directions alike. And between Eddyville and Elizabethtown there is no town of any size for about a hundred and forty miles, so fuel at I-24 whether you think you need to or not.",
        ],
      },
      {
        heading: "Worth Stopping For",
        paragraphs: [
          "The Tennessee half is flat and fast. The Kentucky half has most of the reasons to get off the road.",
        ],
        list: [
          "Casey Jones Village at Jackson, Tennessee, off I-40 Exit 80A, about an hour and a half in",
          "The National Corvette Museum at Bowling Green, off I-65 Exit 28, beside the assembly plant",
          "Mammoth Cave National Park, the longest known cave system anywhere, off I-65 Exit 48 or 53",
          "Abraham Lincoln's birthplace at Hodgenville, about thirteen miles off I-65 Exit 81",
          "Bernheim Arboretum and Jim Beam at Clermont, if you take the Exit 112 finish",
        ],
      },
      {
        heading: "Tennessee Whiskey and Bourbon: The Actual Difference",
        paragraphs: [
          "This is the question we get from Memphis visitors more than any other, and most of the answers in circulation are wrong in an interesting way.",
          "Federal law defines bourbon in 27 CFR 5.143: at least 51% corn, distilled at no more than 160 proof, into the barrel at no more than 125, new charred oak, nothing added for colour or flavour, bottled at 80 proof or above. There is no state requirement anywhere in it. Bourbon does not have to come from Kentucky.",
          "Tennessee passed its own law in 2013. To be sold as Tennessee Whiskey a spirit must meet every one of those federal bourbon conditions — and then two more: it must be made and aged in Tennessee, and it must be filtered through maple charcoal before ageing. That filtration is the Lincoln County Process, and Tennessee is the only place that has written it into statute.",
          "So the honest answer is that almost all Tennessee whiskey would legally qualify as bourbon. Its makers simply choose not to use the word. Tennessee whiskey is bourbon, plus a filtration step, plus a state line — and the difference you taste comes from the charcoal, not from the label.",
        ],
        list: [
          "Bourbon is federal: 27 CFR 5.143, with no state-of-origin requirement at all",
          "Tennessee Whiskey is state law: the federal bourbon standard, plus Tennessee production, plus maple-charcoal filtering before ageing",
          "The Lincoln County Process is required in Tennessee and neither required nor forbidden for bourbon",
          "Most Tennessee whiskey could be labelled bourbon. The producers decline the term rather than fail the test",
        ],
      },
      {
        heading: "What Memphis Has of Its Own",
        paragraphs: [
          "Worth saying first: Memphis is not near the famous Tennessee distilleries. Jack Daniel's at Lynchburg is about 240 miles from you — further than Nashville, and in the opposite direction from us. George Dickel near Tullahoma is further still. Whatever the state's reputation, a Memphian is not local to any of it.",
          "What Memphis does have is its own small scene. Old Dominick opened on South Front Street in 2017, reviving a family brand that traces back to 1866, and makes a high-rye straight bourbon alongside its vodkas. B.R. Distilling, just north of downtown, has been making Blue Note since 2014.",
          "Blue Note comes with a detail we rather enjoy: the whiskey is distilled in Kentucky and then blended and aged in Memphis. The best-known bourbon to carry the city's name starts out as Kentucky distillate. The two places are more entangled than the rivalry suggests.",
          "One last contrast. Memphis and Louisville are two of the largest air-freight hubs on the planet, and there is no passenger flight between them. You can send a parcel overnight; you cannot fly yourself. Which is a long way of saying: drive.",
        ],
      },
    ],
    faq: [
      {
        question: "How far is Bardstown, Kentucky from Memphis?",
        answer:
          "About 355 miles, and roughly five and a half hours of driving via I-40 east to Nashville and I-65 north. Allow six and a half hours of clock time, because you lose an hour crossing into Eastern time.",
      },
      {
        question:
          "Where do you change time zones driving from Memphis to Kentucky?",
        answer:
          "Later than almost everyone expects. The line falls between I-65 Exits 71 and 76, about twenty miles south of Elizabethtown — so Bowling Green, Mammoth Cave and Cave City are all still Central. You keep Memphis time for roughly three hundred miles and lose the hour in the last forty-five.",
      },
      {
        question:
          "Is it faster to drive through western Kentucky instead of Nashville?",
        answer:
          "No. The western route via US-51 and the Western Kentucky Parkway is a few miles shorter but consistently fifteen to thirty-five minutes slower, because there is no interstate from Memphis into western Kentucky. The first 125 miles are an at-grade highway with traffic signals.",
      },
      {
        question:
          "What is the difference between Tennessee whiskey and bourbon?",
        answer:
          "Tennessee whiskey must meet every federal requirement for bourbon and then two more: it must be made and aged in Tennessee, and filtered through maple charcoal before ageing — the Lincoln County Process. Almost all of it would legally qualify as bourbon; its makers simply choose not to use the word.",
      },
      {
        question: "Is there a direct flight from Memphis to Louisville?",
        answer:
          "Not for passengers. Both airports' schedules list the other only under cargo. Memphis and Louisville are two of the biggest air-freight hubs in the world with no passenger service between them, so driving is the practical option.",
      },
      {
        question: "Is Jack Daniel's near Memphis?",
        answer:
          "No. Lynchburg is about 240 miles from Memphis — further away than Nashville, and in the opposite direction from Kentucky. Tennessee's famous distilleries are all in the middle of the state.",
      },
    ],
  },
];

export function getLocationBySlug(slug: string): Location | undefined {
  return LOCATIONS.find((l) => l.slug === slug);
}
