// Location / visitor landing pages.
//
// Bourbon & Oak has ONE physical address: the shop at 1999 Harrodsburg Rd,
// Lexington KY. Visitors come there, online orders ship from there, and it is
// the only address on the site, in schema, on invoices and in emails. There
// are no distillery tours and no other site to visit. A page for any other
// city is a *catchment* page ("the shop is 80 miles from you, here is how to
// get here, and here is how we ship to you"), never another storefront:
// inventing branch locations misleads customers and is exactly the pattern
// Google's local spam policy targets.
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
  /** True for the city the shop is in. Only that page claims a local business. */
  isPrimarySite: boolean;
  /** One-line summary for the /visit index card. Falls back to metaDescription. */
  cardSummary?: string;
  /** Short distance/drive line for the /visit index card, e.g.
      "59 miles · about 1 hr 5 min". For the primary site this is the address
      instead: there is no drive. */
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

// Who we are and how to reach us. No address here on purpose: the shop below
// is the only one, so nothing can pick up a second by accident. Used for NAP
// consistency across every location page, the Organization schema in
// layout.tsx, invoices and emails. These must never disagree.
export const BUSINESS = {
  name: "Bourbon & Oak",
  telephone: "+1-270-681-2429",
  email: "support@bourbonoaklover.com",
} as const;

// The shop, and the only address we publish. Visitors come here, online
// orders are packed and shipped from here, and post reaches us here, so it is
// the seller address on invoices and the postal address in email footers.
// No coordinates: none are on record, and a guessed map pin is worse than
// none.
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
    slug: "lexington",
    updatedAt: "2026-12-14",
    city: "Lexington",
    isPrimarySite: true,
    cardSummary:
      "Our shop and only address, on Harrodsburg Road in southwest Lexington. The bottles are on the shelf here, and every online order ships from here.",
    driveNote: "1999 Harrodsburg Rd, Lexington, KY 40503",
    title: "Our Shop in Lexington",
    h1: "Bourbon & Oak, 1999 Harrodsburg Rd, Lexington",
    subtitle:
      "One shop, one address. Come in and see the bottles, or order online: every package we send is packed in the same room.",
    metaTitle: "Bourbon Shop in Lexington, KY | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's shop is at 1999 Harrodsburg Rd, Lexington, KY 40503. Our only address: allocated and everyday Kentucky bourbon on the shelf, and every online order ships from here.",
    keywords: [
      "bourbon shop Lexington KY",
      "Bourbon & Oak Lexington",
      "Harrodsburg Road bourbon",
      "allocated bourbon Lexington",
      "bourbon store near me Lexington",
      "Kentucky bourbon shop",
      "where to buy bourbon in Lexington",
      "bourbon gifts Lexington Kentucky",
    ],
    heroImage: "/shop-shelves.webp",
    heroAlt: "Backlit shelves of Kentucky bourbon at the Bourbon & Oak shop in Lexington",
    intro: [
      "Bourbon & Oak has one address: our shop at 1999 Harrodsburg Rd, Lexington, KY 40503. It is where the bottles are, where post reaches us, and where every online order is packed and shipped from. There is no branch, no second store and no other site to visit.",
      "Lexington is the middle of bourbon country, so the shop is an easy stop on any trip through central Kentucky. This page covers how to find us and what else is worth your time nearby.",
    ],
    sections: [
      {
        heading: "Finding the Shop",
        paragraphs: [
          "We are on Harrodsburg Road (US-68) on the southwest side of town. New Circle Road (KY-4), the ring road, crosses Harrodsburg Road, which makes it the easy way round from I-64, I-75 or the airport without crossing downtown.",
          "If you are coming for a particular allocated bottle, call or email first. Allocations move quickly and we would rather tell you before you drive than after.",
        ],
        list: [
          "1999 Harrodsburg Rd, Lexington, KY 40503",
          "Phone: (270) 681-2429",
          "Email: support@bourbonoaklover.com",
          "Blue Grass Airport (LEX) is on the west side of town, a short drive away",
        ],
      },
      {
        heading: "What You Will Find",
        paragraphs: [
          "The shelves carry the same range as the online shop: everyday bottles, the harder-to-find allocated releases when we have them, and gift ideas. Staff can talk you through mash bills, proofs and age statements if you are buying for someone else.",
          "We do not run distillery tours. If you want the rickhouse and the still house, the distilleries below welcome visitors, and the shop is a good last stop on the way home.",
        ],
      },
      {
        heading: "While You Are in Lexington",
        paragraphs: [
          "Few cities have more of the Kentucky Bourbon Trail within an hour. These are other businesses, not ours, and most run tours by advance booking.",
        ],
        list: [
          "Town Branch Distillery, downtown Lexington",
          "Woodford Reserve, near Versailles, about 25 minutes west",
          "Buffalo Trace and Castle & Key, around Frankfort, about 40 minutes",
          "Four Roses and Wild Turkey, around Lawrenceburg, about 40 minutes",
          "Keeneland and the Kentucky Horse Park, if the trip is also about horses",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "If you cannot get here, the online shop lists what is genuinely in stock and ships from this address. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Where is Bourbon & Oak located?",
        answer:
          "At our shop, 1999 Harrodsburg Rd, Lexington, KY 40503, on Harrodsburg Road (US-68) in southwest Lexington. It is our only address.",
      },
      {
        question: "Do you offer distillery tours?",
        answer:
          "No. We do not run tours. Several Kentucky Bourbon Trail distilleries within an hour of Lexington do, including Town Branch, Woodford Reserve and Buffalo Trace.",
      },
      {
        question: "Can I buy allocated bottles in the shop?",
        answer:
          "When we have them, yes. Allocations change constantly, so call (270) 681-2429 or email support@bourbonoaklover.com before you make a trip for a specific bottle.",
      },
      {
        question: "Do online orders ship from the Lexington shop?",
        answer:
          "Yes. Every online order is packed and shipped from 1999 Harrodsburg Rd. Checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "bardstown",
    updatedAt: "2026-12-14",
    city: "Bardstown",
    isPrimarySite: false,
    cardSummary:
      "Bardstown is an hour from our shop, straight along the Bluegrass Parkway. Make us the last stop on a Bourbon Capital weekend.",
    driveNote: "59 miles · about 1 hr 5 min via the Bluegrass Parkway and US-60",
    title: "Visiting From Bardstown",
    h1: "From Bardstown to Our Lexington Shop",
    subtitle:
      "We are not in Bardstown. Our shop is 59 miles north-east in Lexington, an easy hour along the Bluegrass Parkway.",
    metaTitle: "Bourbon Shop Near Bardstown, KY | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak is not in Bardstown: our only address is the shop at 1999 Harrodsburg Rd, Lexington, about an hour away on the Bluegrass Parkway. Route, timings and how we ship.",
    keywords: [
      "Bardstown to Lexington",
      "bourbon shop near Bardstown",
      "Bluegrass Parkway",
      "Bourbon Capital of the World",
      "Kentucky bourbon weekend",
      "Bardstown bourbon trip",
    ],
    heroImage: "/visit-shop.webp",
    heroAlt: "Backlit shelves of Kentucky bourbon at the Bourbon & Oak shop",
    intro: [
      "Bardstown calls itself the Bourbon Capital of the World, and it earns the name: more working distilleries sit around its square than anywhere else in Kentucky. Bourbon & Oak is not one of them. Our only address is the shop at 1999 Harrodsburg Rd in Lexington.",
      "The two towns sit at opposite ends of the Bluegrass Parkway, so a Bardstown weekend and a stop at the shop fit together naturally. This page covers the drive.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "Fifty-nine miles and about an hour and five minutes. Take the Bluegrass Parkway east from Bardstown to its end near Versailles, then US-60 east into Lexington. New Circle Road (KY-4) takes you round to Harrodsburg Road without crossing downtown.",
          "The parkway is quiet, fast and almost entirely rural, with very little on it in the way of food or fuel. Fill up in Bardstown or Lexington, not in between.",
        ],
        list: [
          "59 miles, roughly 1 hour 5 minutes",
          "Bluegrass Parkway east, then US-60 into Lexington",
          "Both towns are on Eastern time",
        ],
      },
      {
        heading: "Fitting It Into a Bourbon Weekend",
        paragraphs: [
          "Most people spend their Bardstown days at the distilleries and drive home through Lexington. The shop makes a good last stop: bottles you tasted on the trail, allocated releases when we have them, and gifts for the people who stayed home.",
          "If somebody has been tasting, they are not driving. Kentucky's limit is 0.08, the parkway is a fast rural road, and a designated driver or a booked bourbon coach is the only plan that works.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Everything in the online shop ships from our Lexington address, so you do not need to make the drive to buy from us. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is Bourbon & Oak in Bardstown?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 59 miles north-east of Bardstown.",
      },
      {
        question: "How far is Lexington from Bardstown?",
        answer:
          "About 59 miles, or an hour and five minutes, via the Bluegrass Parkway east and US-60 into Lexington.",
      },
      {
        question: "Do you offer tours in Bardstown?",
        answer:
          "No. We do not run tours anywhere. Bardstown's own distilleries, including Heaven Hill, Willett and Barton 1792, welcome visitors by booking.",
      },
      {
        question: "Can I order online instead of driving?",
        answer:
          "Yes. Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "louisville",
    updatedAt: "2026-12-14",
    city: "Louisville",
    isPrimarySite: false,
    cardSummary:
      "An hour and a quarter east on I-64. Our only shop is in Lexington, an easy half-day from Whiskey Row.",
    driveNote: "77 miles · about 1 hr 15 min via I-64 east",
    title: "Visiting From Louisville",
    h1: "From Louisville to Our Lexington Shop",
    subtitle:
      "We are not in Louisville. Our shop is 77 miles east at 1999 Harrodsburg Rd, Lexington, about an hour and a quarter on I-64.",
    metaTitle: "Bourbon Shop Near Louisville, KY | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, about 77 miles and an hour and a quarter east of Louisville on I-64. Route, what is on the way, and how we ship.",
    keywords: [
      "bourbon shop near Louisville",
      "Louisville to Lexington",
      "I-64 bourbon",
      "allocated bourbon Kentucky",
      "Kentucky bourbon day trip from Louisville",
      "Bourbon & Oak Louisville",
    ],
    heroImage: "/blog-btac.webp",
    heroAlt: "Kentucky bourbon poured at a bar",
    intro: [
      "Louisville has Whiskey Row and more bourbon bars than any city in the world. It does not have us. Bourbon & Oak's only address is our shop at 1999 Harrodsburg Rd in Lexington, 77 miles east along I-64.",
      "That makes us a straightforward half-day trip, or a stop on the way to the distilleries clustered around Frankfort, Versailles and Lexington itself.",
    ],
    sections: [
      {
        heading: "The Drive From Louisville",
        paragraphs: [
          "I-64 east all the way, about an hour and a quarter without traffic. In Lexington, New Circle Road (KY-4) takes you round to Harrodsburg Road (US-68) and the shop without crossing downtown.",
          "Leave Louisville before seven or after nine on a weekday morning: the Snyder Freeway and the I-64 approach both back up at rush hour.",
        ],
        list: [
          "77 miles, roughly 1 hour 15 minutes",
          "I-64 east, then New Circle Road to Harrodsburg Road",
          "Both cities are on Eastern time",
        ],
      },
      {
        heading: "What Is on the Way",
        paragraphs: [
          "I-64 runs past Frankfort, the state capital, halfway along. Buffalo Trace and Castle & Key are a short detour north of the interstate there, and Woodford Reserve sits between Frankfort and Lexington near Versailles. These are other businesses, not ours, and they run tours by booking.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Every online order ships from the Lexington shop, so a Louisville address does not need a trip. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Louisville?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 77 miles east of Louisville.",
      },
      {
        question: "How long is the drive from Louisville to the shop?",
        answer:
          "About an hour and a quarter on I-64 east, then New Circle Road round to Harrodsburg Road in Lexington.",
      },
      {
        question: "Do you run distillery tours?",
        answer:
          "No. We do not run tours. Distilleries along I-64, including Buffalo Trace near Frankfort and Woodford Reserve near Versailles, do.",
      },
      {
        question: "Do you ship to Louisville?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "cincinnati",
    updatedAt: "2026-12-14",
    city: "Cincinnati",
    isPrimarySite: false,
    cardSummary:
      "Eighty-odd miles straight down I-75. Our Lexington shop is the closest real Bourbon & Oak to Cincinnati, and the only one.",
    driveNote: "83 miles · about 1 hr 20 min via I-71/I-75 south",
    title: "Visiting From Cincinnati",
    h1: "From Cincinnati to Our Lexington Shop",
    subtitle:
      "We are not in Cincinnati, or anywhere in Ohio. Our shop is 83 miles south at 1999 Harrodsburg Rd, Lexington, about an hour and twenty minutes down I-75.",
    metaTitle: "Bourbon Shop Near Cincinnati | Bourbon & Oak, Lexington KY",
    metaDescription:
      "There is no Bourbon & Oak in Cincinnati. Our only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 83 miles and an hour and twenty minutes south on I-75. Route and timings.",
    keywords: [
      "bourbon shop near Cincinnati",
      "Cincinnati to Lexington",
      "Kentucky bourbon from Cincinnati",
      "I-75 bourbon trip",
      "allocated bourbon near Cincinnati",
      "Bourbon & Oak Cincinnati",
    ],
    heroImage: "/bar-cabinet.webp",
    heroAlt: "A dark wood bar cabinet stocked with Kentucky bourbon",
    intro: [
      "There is no Bourbon & Oak in Cincinnati, or anywhere in Ohio. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, which is a straight run of about 83 miles down I-75.",
      "That puts us well within a morning's drive, and close to the Kentucky Bourbon Trail distilleries around Lexington if you want to make a day of it.",
    ],
    sections: [
      {
        heading: "The Drive From Cincinnati",
        paragraphs: [
          "Cross the Ohio River on the Brent Spence Bridge, where I-71 and I-75 run together, and stay on I-75 south when they split in northern Kentucky. In Lexington, take New Circle Road (KY-4) round to Harrodsburg Road (US-68).",
          "The bridge is the one real bottleneck. At weekday rush hour it can add half an hour on its own, so time the crossing for mid-morning or mid-afternoon.",
        ],
        list: [
          "83 miles, roughly 1 hour 20 minutes",
          "I-71/I-75 south across the river, then I-75 to Lexington",
          "No time change: Cincinnati and Lexington are both on Eastern time",
        ],
      },
      {
        heading: "Making a Day of It",
        paragraphs: [
          "An hour and twenty minutes each way leaves plenty of day. Town Branch is in downtown Lexington, and Woodford Reserve, Buffalo Trace and the Lawrenceburg distilleries are all within forty minutes of the shop. They are other businesses and book their own tours. If anyone in the car is tasting, someone else is driving home over that bridge.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Cincinnati?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 83 miles south of Cincinnati.",
      },
      {
        question: "How far is Lexington, Kentucky from Cincinnati?",
        answer:
          "About 83 miles, or an hour and twenty minutes, on I-71/I-75 south across the Brent Spence Bridge and then I-75 into Lexington.",
      },
      {
        question: "Is there a time change between Cincinnati and Lexington?",
        answer: "No. Both are on Eastern time.",
      },
      {
        question: "Can you ship to an Ohio address?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "nashville",
    updatedAt: "2026-12-14",
    city: "Nashville",
    isPrimarySite: false,
    cardSummary:
      "About three and a quarter hours north, and an hour lost to Eastern time. Our only shop is in Lexington.",
    driveNote: "215 miles · about 3 hr 15 min via I-65 and the Bluegrass Parkway",
    title: "Visiting From Nashville",
    h1: "From Nashville to Our Lexington Shop",
    subtitle:
      "We are not in Tennessee. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 215 miles north-east of Nashville.",
    metaTitle: "Kentucky Bourbon Shop From Nashville | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 215 miles and three and a quarter hours from Nashville via I-65 and the Bluegrass Parkway. Route, time zone and more.",
    keywords: [
      "Kentucky bourbon from Nashville",
      "Nashville to Lexington",
      "bourbon shop Kentucky",
      "Tennessee whiskey vs bourbon",
      "Kentucky Bourbon Trail from Nashville",
      "Bourbon & Oak Nashville",
    ],
    heroImage: "/blog-btac.webp",
    heroAlt: "Allocated Kentucky bourbon bottles lined up on a shelf",
    intro: [
      "Bourbon & Oak is not in Tennessee. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 215 miles from Nashville.",
      "That is a long day there and back, and a comfortable part of a weekend in Kentucky bourbon country. This page covers the drive and the hour you lose on the way.",
    ],
    sections: [
      {
        heading: "The Drive From Nashville",
        paragraphs: [
          "I-65 north to Elizabethtown, then the Bluegrass Parkway east to its end near Versailles and US-60 into Lexington. New Circle Road (KY-4) takes you round to Harrodsburg Road and the shop.",
          "Nashville is on Central time and Lexington is on Eastern, so the clock jumps an hour on the way north. The line falls on I-65 about twenty miles south of Elizabethtown.",
        ],
        list: [
          "About 215 miles, roughly 3 hours 15 minutes of driving",
          "I-65 north, the Bluegrass Parkway east, then US-60",
          "You lose an hour heading north and get it back going home",
        ],
      },
      {
        heading: "Tennessee Whiskey Is Not Kentucky Bourbon",
        paragraphs: [
          "Tennessee whiskey meets every federal requirement for bourbon and then two more: it must be made in Tennessee, and it is filtered through maple charcoal before ageing, the Lincoln County Process. Almost all of it would legally qualify as bourbon; its makers choose not to use the word. If you come north, the shop is a good place to taste the difference for yourself in the bottles you take home.",
        ],
      },
      {
        heading: "If You Cannot Make the Drive",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Nashville?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 215 miles north-east of Nashville.",
      },
      {
        question: "How far is Lexington, Kentucky from Nashville?",
        answer:
          "About 215 miles, roughly three and a quarter hours of driving, via I-65 north, the Bluegrass Parkway east and US-60 into Lexington.",
      },
      {
        question: "Is Lexington in a different time zone from Nashville?",
        answer:
          "Yes. Nashville is on Central time and Lexington on Eastern, so you lose an hour driving north. The change happens on I-65 about twenty miles south of Elizabethtown.",
      },
      {
        question: "What is the difference between Tennessee whiskey and Kentucky bourbon?",
        answer:
          "Tennessee whiskey must be made in Tennessee and filtered through maple charcoal before ageing. Otherwise it meets the same federal rules as bourbon.",
      },
    ],
  },
  {
    slug: "frankfort",
    updatedAt: "2026-12-14",
    city: "Frankfort",
    isPrimarySite: false,
    cardSummary:
      "Half an hour east on I-64. Our only shop is in Lexington, the next town over.",
    driveNote: "about 30 miles · roughly 35 min via I-64 east",
    title: "Visiting From Frankfort",
    h1: "From Frankfort to Our Lexington Shop",
    subtitle:
      "We are not in Frankfort. Our shop is the next town over, at 1999 Harrodsburg Rd, Lexington, about half an hour east.",
    metaTitle: "Bourbon Shop Near Frankfort, KY | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, about 30 miles and 35 minutes east of Frankfort on I-64. Route, nearby distilleries and how we ship.",
    keywords: [
      "bourbon shop near Frankfort",
      "Frankfort to Lexington",
      "Buffalo Trace and Lexington day trip",
      "Kentucky bourbon shop",
      "Bourbon & Oak Frankfort",
    ],
    heroImage: "/visit-shop.webp",
    heroAlt: "Backlit shelves of Kentucky bourbon at the Bourbon & Oak shop",
    intro: [
      "Frankfort is the state capital and home to some of the best-known distilleries in Kentucky. Bourbon & Oak is not one of them. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, about thirty miles east.",
      "That is close enough to pair with a Frankfort distillery visit in the same afternoon.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "I-64 east to Lexington, then New Circle Road (KY-4) round to Harrodsburg Road (US-68). US-60 through Versailles is a slower, prettier alternative through horse country and comes into Lexington close to the shop.",
        ],
        list: [
          "About 30 miles, roughly 35 minutes",
          "I-64 east, or US-60 through Versailles",
          "Both towns are on Eastern time",
        ],
      },
      {
        heading: "Making a Day of Both Towns",
        paragraphs: [
          "Buffalo Trace and Castle & Key are in and around Frankfort, and Woodford Reserve is between the two towns near Versailles. They are other businesses and book their own tours. A morning distillery visit and an afternoon at the shop is an easy day, as long as the driver is not the one tasting.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Frankfort?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 30 miles east of Frankfort.",
      },
      {
        question: "How far is the shop from Frankfort?",
        answer: "About 30 miles, roughly 35 minutes, on I-64 east.",
      },
      {
        question: "Do you run tours?",
        answer:
          "No. We do not run tours. Frankfort's own distilleries, including Buffalo Trace and Castle & Key, welcome visitors by booking.",
      },
      {
        question: "Can you ship to a Frankfort address instead?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "indianapolis",
    updatedAt: "2026-12-14",
    city: "Indianapolis",
    isPrimarySite: false,
    cardSummary:
      "About three hours south-east, through Cincinnati or Louisville. Our only shop is in Lexington, and there is no time change.",
    driveNote: "about 190 miles · roughly 3 hr via I-74 and I-75",
    title: "Visiting From Indianapolis",
    h1: "From Indianapolis to Our Lexington Shop",
    subtitle:
      "We are not in Indiana. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about three hours south-east of Indianapolis.",
    metaTitle: "Kentucky Bourbon Shop From Indianapolis | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 190 miles and three hours from Indianapolis. Two equal routes, no time change, and how we ship.",
    keywords: [
      "Kentucky bourbon from Indianapolis",
      "Indianapolis to Lexington",
      "bourbon shop Kentucky",
      "bourbon weekend from Indianapolis",
      "Bourbon & Oak Indianapolis",
    ],
    heroImage: "/bar-cabinet.webp",
    heroAlt: "Warm backlit bourbon shelving",
    intro: [
      "Bourbon & Oak is not in Indiana. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 190 miles from Indianapolis.",
      "Three hours each way is a long day trip and a good weekend, with the Kentucky Bourbon Trail distilleries around Lexington to fill it.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "Two routes take almost exactly the same time. I-74 east to Cincinnati and I-75 south to Lexington, or I-65 south to Louisville and I-64 east. Pick whichever has less traffic on the day: the Cincinnati bridge and the Louisville interchanges are the slow points on each.",
          "Indianapolis and Lexington are both on Eastern time, so there is no hour to lose.",
        ],
        list: [
          "About 190 miles, roughly 3 hours",
          "I-74 and I-75 through Cincinnati, or I-65 and I-64 through Louisville",
          "No time change",
        ],
      },
      {
        heading: "Two Days Is Better Than One",
        paragraphs: [
          "With a night in Lexington you can see a distillery or two properly, stop at the shop, and drive home rested. Town Branch, Woodford Reserve and Buffalo Trace are all within forty minutes of us. They are other businesses and book their own tours.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Indianapolis?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 190 miles from Indianapolis.",
      },
      {
        question: "How far is Lexington, Kentucky from Indianapolis?",
        answer:
          "About 190 miles, roughly three hours, via I-74 and I-75 through Cincinnati or I-65 and I-64 through Louisville.",
      },
      {
        question: "Do I lose an hour driving from Indianapolis?",
        answer: "No. Indianapolis and Lexington are both on Eastern time.",
      },
      {
        question: "Can you ship to an Indiana address instead?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "chicago",
    updatedAt: "2026-12-14",
    city: "Chicago",
    isPrimarySite: false,
    cardSummary:
      "About 375 miles, or a short flight into Lexington. Our only shop is a weekend trip from Chicago, not a day trip.",
    driveNote: "about 375 miles · roughly 5 hr 45 min via I-65, or fly to Lexington",
    title: "Visiting From Chicago",
    h1: "From Chicago to Our Lexington Shop",
    subtitle:
      "We are not in Chicago. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 375 miles south-east: a weekend, not a day.",
    metaTitle: "Kentucky Bourbon Shop From Chicago | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 375 miles from Chicago. Driving versus flying, the hour you lose, and how we ship instead.",
    keywords: [
      "Kentucky bourbon from Chicago",
      "Chicago to Lexington Kentucky",
      "bourbon weekend from Chicago",
      "bourbon shop Kentucky",
      "Bourbon & Oak Chicago",
    ],
    heroImage: "/blog-collecting.webp",
    heroAlt: "A collection of Kentucky bourbon bottles",
    intro: [
      "Bourbon & Oak is not in Chicago. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 375 miles away.",
      "That is a weekend rather than a day. This page covers driving, flying, and what to do once you are here.",
    ],
    sections: [
      {
        heading: "Driving",
        paragraphs: [
          "I-65 south to Indianapolis, then either I-74 and I-75 through Cincinnati or I-65 and I-64 through Louisville. Allow about five and three-quarter hours of driving, plus the hour you lose: Chicago is on Central time and Lexington on Eastern.",
        ],
        list: [
          "About 375 miles, roughly 5 hours 45 minutes of driving",
          "I-65 to Indianapolis, then through Cincinnati or Louisville",
          "You lose an hour heading south-east",
        ],
      },
      {
        heading: "Flying",
        paragraphs: [
          "Lexington's Blue Grass Airport (LEX) is on the west side of town, a short drive from the shop. Check current schedules for direct flights from O'Hare. Louisville (SDF) is the alternative, an hour and a quarter away on I-64.",
          "Carrying bottles home: the TSA allows spirits up to 140 proof in checked luggage, five litres per person. Wrap them well.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Chicago?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 375 miles from Chicago.",
      },
      {
        question: "How far is Lexington, Kentucky from Chicago?",
        answer:
          "About 375 miles, roughly five and three-quarter hours of driving via I-65 and then I-74/I-75 or I-64.",
      },
      {
        question: "Do I lose time driving from Chicago?",
        answer:
          "Yes. Chicago is on Central time and Lexington on Eastern, so you lose an hour on the way and get it back going home.",
      },
      {
        question: "Can I fly home with bottles?",
        answer:
          "Yes, in checked luggage: the TSA allows spirits up to 140 proof, up to five litres per person.",
      },
    ],
  },
  {
    slug: "columbus",
    updatedAt: "2026-12-14",
    city: "Columbus",
    isPrimarySite: false,
    cardSummary:
      "About three hours south-west through Cincinnati. Our only shop is in Lexington, with no time change on the way.",
    driveNote: "about 190 miles · roughly 3 hr via I-71 and I-75",
    title: "Visiting From Columbus",
    h1: "From Columbus to Our Lexington Shop",
    subtitle:
      "We are not in Ohio. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about three hours from Columbus.",
    metaTitle: "Kentucky Bourbon Shop From Columbus, OH | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 190 miles and three hours from Columbus via I-71 and I-75. Route, timing and how we ship.",
    keywords: [
      "Kentucky bourbon from Columbus Ohio",
      "Columbus to Lexington",
      "bourbon shop Kentucky",
      "bourbon weekend from Columbus",
      "Bourbon & Oak Columbus",
    ],
    heroImage: "/image1.webp",
    heroAlt: "Kentucky bourbon bottles",
    intro: [
      "Bourbon & Oak is not in Ohio. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 190 miles from Columbus.",
      "Three hours each way is a long day, and an easy weekend with the distilleries around Lexington.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "I-71 south to Cincinnati, across the Ohio River on the Brent Spence Bridge, and I-75 south to Lexington. New Circle Road (KY-4) takes you round to Harrodsburg Road and the shop.",
          "Both cities are on Eastern time. The bridge is the slow point: avoid crossing it at weekday rush hour.",
        ],
        list: [
          "About 190 miles, roughly 3 hours",
          "I-71 south, then I-75 south from Cincinnati",
          "No time change",
        ],
      },
      {
        heading: "Make It a Weekend",
        paragraphs: [
          "Town Branch, Woodford Reserve, Buffalo Trace and the Lawrenceburg distilleries are all within about forty minutes of the shop. They are other businesses and book their own tours. A night in Lexington turns a tiring drive into a good trip.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Columbus?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 190 miles from Columbus.",
      },
      {
        question: "How far is Lexington, Kentucky from Columbus, Ohio?",
        answer:
          "About 190 miles, roughly three hours, via I-71 south to Cincinnati and I-75 south to Lexington.",
      },
      {
        question: "Do I lose an hour driving from Columbus?",
        answer: "No. Columbus and Lexington are both on Eastern time.",
      },
      {
        question: "Can you ship to an Ohio address instead?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "st-louis",
    updatedAt: "2026-12-14",
    city: "St. Louis",
    isPrimarySite: false,
    cardSummary:
      "About five hours east on I-64, plus an hour lost to Eastern time. Our only shop is in Lexington.",
    driveNote: "about 340 miles · roughly 5 hr via I-64 east",
    title: "Visiting From St. Louis",
    h1: "From St. Louis to Our Lexington Shop",
    subtitle:
      "We are not in Missouri. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 340 miles east on I-64.",
    metaTitle: "Kentucky Bourbon Shop From St. Louis | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 340 miles from St. Louis on I-64. The route, the hour you lose, and how we ship instead.",
    keywords: [
      "Kentucky bourbon from St. Louis",
      "St. Louis to Lexington",
      "I-64 bourbon trip",
      "bourbon shop Kentucky",
      "Bourbon & Oak St. Louis",
    ],
    heroImage: "/image3.webp",
    heroAlt: "Bourbon poured into a glass",
    intro: [
      "Bourbon & Oak is not in Missouri. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 340 miles east of St. Louis.",
      "I-64 runs almost the whole way, through southern Illinois, southern Indiana and Louisville.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "I-64 east through Louisville and on to Lexington, about five hours of driving. In Lexington, New Circle Road (KY-4) takes you round to Harrodsburg Road and the shop.",
          "St. Louis is on Central time and Lexington on Eastern, so the clock moves forward an hour in southern Indiana. A 9am start puts you in Lexington mid-afternoon local time.",
        ],
        list: [
          "About 340 miles, roughly 5 hours of driving",
          "I-64 east almost the whole way",
          "You lose an hour heading east",
        ],
      },
      {
        heading: "Where to Break the Drive",
        paragraphs: [
          "Louisville sits about three-quarters of the way along and is the natural stop: food, fuel and Whiskey Row. From there the shop is an hour and a quarter further east.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in St. Louis?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 340 miles east of St. Louis.",
      },
      {
        question: "How far is Lexington, Kentucky from St. Louis?",
        answer: "About 340 miles, roughly five hours of driving, on I-64 east.",
      },
      {
        question: "Do I lose time driving from St. Louis?",
        answer:
          "Yes. St. Louis is on Central time and Lexington on Eastern, so you lose an hour heading east.",
      },
      {
        question: "Can you ship to a Missouri address instead?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "atlanta",
    updatedAt: "2026-12-14",
    city: "Atlanta",
    isPrimarySite: false,
    cardSummary:
      "About 380 miles straight up I-75, with no time change, or a short flight into Lexington.",
    driveNote: "about 380 miles · roughly 5 hr 45 min via I-75 north, or fly to Lexington",
    title: "Visiting From Atlanta",
    h1: "From Atlanta to Our Lexington Shop",
    subtitle:
      "We are not in Georgia. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 380 miles up I-75.",
    metaTitle: "Kentucky Bourbon Shop From Atlanta | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 380 miles from Atlanta, straight up I-75. Driving versus flying, and how we ship instead.",
    keywords: [
      "Kentucky bourbon from Atlanta",
      "Atlanta to Lexington Kentucky",
      "I-75 bourbon trip",
      "bourbon long weekend from Atlanta",
      "Bourbon & Oak Atlanta",
    ],
    heroImage: "/blog-process.webp",
    heroAlt: "Kentucky bourbon in the making",
    intro: [
      "Bourbon & Oak is not in Georgia. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 380 miles from Atlanta.",
      "I-75 runs the whole way, through Chattanooga and Knoxville, which makes this one of the simplest long drives to Kentucky.",
    ],
    sections: [
      {
        heading: "Driving: One Interstate",
        paragraphs: [
          "I-75 north from Atlanta through Chattanooga and Knoxville and on into Kentucky, about five and three-quarter hours of driving. The whole route stays on Eastern time.",
          "The stretch through the Tennessee mountains north of Knoxville is the slowest and the most scenic. Knoxville, a little over halfway, is the natural place to stop.",
        ],
        list: [
          "About 380 miles, roughly 5 hours 45 minutes",
          "I-75 north the whole way",
          "No time change",
        ],
      },
      {
        heading: "Flying",
        paragraphs: [
          "Lexington's Blue Grass Airport (LEX) is on the west side of town, a short drive from the shop. Check current schedules for direct flights from Atlanta.",
          "Carrying bottles home: the TSA allows spirits up to 140 proof in checked luggage, five litres per person.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Atlanta?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 380 miles from Atlanta.",
      },
      {
        question: "How far is Lexington, Kentucky from Atlanta?",
        answer:
          "About 380 miles, roughly five and three-quarter hours, straight up I-75 through Chattanooga and Knoxville.",
      },
      {
        question: "Does the drive cross a time zone?",
        answer: "No. Atlanta, Knoxville and Lexington are all on Eastern time.",
      },
      {
        question: "Can I fly home with bottles?",
        answer:
          "Yes, in checked luggage: the TSA allows spirits up to 140 proof, up to five litres per person.",
      },
    ],
  },
  {
    slug: "detroit",
    updatedAt: "2026-12-14",
    city: "Detroit",
    isPrimarySite: false,
    cardSummary:
      "About 340 miles straight down I-75, with no time change. Our only shop is in Lexington.",
    driveNote: "about 340 miles · roughly 5 hr 15 min via I-75 south",
    title: "Visiting From Detroit",
    h1: "From Detroit to Our Lexington Shop",
    subtitle:
      "We are not in Michigan. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 340 miles down I-75.",
    metaTitle: "Kentucky Bourbon Shop From Detroit | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 340 miles from Detroit, straight down I-75. Route, where to stop, and how we ship instead.",
    keywords: [
      "Kentucky bourbon from Detroit",
      "Detroit to Lexington Kentucky",
      "I-75 bourbon road trip",
      "bourbon shop Kentucky",
      "Bourbon & Oak Detroit",
    ],
    heroImage: "/process-distillery.webp",
    heroAlt: "Copper stills, where Kentucky bourbon begins",
    intro: [
      "Bourbon & Oak is not in Michigan. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 340 miles from Detroit.",
      "I-75 runs door to door, through Toledo, Dayton and Cincinnati, all on Eastern time.",
    ],
    sections: [
      {
        heading: "The Drive",
        paragraphs: [
          "I-75 south the whole way, about five and a quarter hours of driving. Cross the Ohio River at Cincinnati on the Brent Spence Bridge, and in Lexington take New Circle Road (KY-4) round to Harrodsburg Road and the shop.",
        ],
        list: [
          "About 340 miles, roughly 5 hours 15 minutes",
          "I-75 south the whole way",
          "No time change",
        ],
      },
      {
        heading: "Where to Break It",
        paragraphs: [
          "Dayton is a little past halfway, and Cincinnati about an hour and twenty minutes short of Lexington. Time the Cincinnati bridge for outside rush hour: it is the slowest point of the trip.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Detroit?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 340 miles from Detroit.",
      },
      {
        question: "How far is Lexington, Kentucky from Detroit?",
        answer:
          "About 340 miles, roughly five and a quarter hours, straight down I-75.",
      },
      {
        question: "Do I lose an hour driving from Detroit?",
        answer: "No. Detroit and Lexington are both on Eastern time.",
      },
      {
        question: "Can you ship to a Michigan address instead?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "bowling-green",
    updatedAt: "2026-12-14",
    city: "Bowling Green",
    isPrimarySite: false,
    cardSummary:
      "About two hours and twenty minutes north-east via I-65 and the Bluegrass Parkway. Our only shop is in Lexington.",
    driveNote: "about 150 miles · roughly 2 hr 20 min via I-65 and the Bluegrass Parkway",
    title: "Visiting From Bowling Green",
    h1: "From Bowling Green to Our Lexington Shop",
    subtitle:
      "We are not in Bowling Green. Our shop is at 1999 Harrodsburg Rd, Lexington, about 150 miles north-east.",
    metaTitle: "Bourbon Shop From Bowling Green, KY | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, about 150 miles from Bowling Green via I-65 and the Bluegrass Parkway. Route, the hour you lose, and how we ship.",
    keywords: [
      "bourbon shop near Bowling Green",
      "Bowling Green to Lexington",
      "Kentucky bourbon shop",
      "Bluegrass Parkway",
      "Bourbon & Oak Bowling Green",
    ],
    heroImage: "/process-rickhouse.webp",
    heroAlt: "Barrels resting in a Kentucky rickhouse",
    intro: [
      "Bourbon & Oak is not in Bowling Green. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, about 150 miles north-east.",
      "It is a long day there and back, and an easy part of a weekend in central Kentucky.",
    ],
    sections: [
      {
        heading: "The Drive From Bowling Green",
        paragraphs: [
          "I-65 north to Elizabethtown, the Bluegrass Parkway east to its end near Versailles, then US-60 into Lexington and New Circle Road (KY-4) round to Harrodsburg Road.",
          "Bowling Green is on Central time and Lexington on Eastern. The line falls on I-65 north of Munfordville, so you lose an hour early in the drive.",
        ],
        list: [
          "About 150 miles, roughly 2 hours 20 minutes",
          "I-65 north, the Bluegrass Parkway east, then US-60",
          "You lose an hour heading north-east",
        ],
      },
      {
        heading: "Making a Day of It",
        paragraphs: [
          "The Bluegrass Parkway passes close to Bardstown's distilleries on the way, and Woodford Reserve is near its far end at Versailles. They are other businesses and book their own tours. Whoever is driving home is not tasting.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Bowling Green?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 150 miles north-east of Bowling Green.",
      },
      {
        question: "How far is Lexington from Bowling Green?",
        answer:
          "About 150 miles, roughly two hours and twenty minutes, via I-65 north, the Bluegrass Parkway east and US-60.",
      },
      {
        question: "Is there a time change between Bowling Green and Lexington?",
        answer:
          "Yes. Bowling Green is on Central time and Lexington on Eastern, so you lose an hour heading north-east.",
      },
      {
        question: "Do you ship to Bowling Green?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "owensboro",
    updatedAt: "2026-12-14",
    city: "Owensboro",
    isPrimarySite: false,
    cardSummary:
      "About two hours and forty minutes east across the parkways. Our only shop is in Lexington.",
    driveNote: "about 160 miles · roughly 2 hr 40 min via the parkways",
    title: "Visiting From Owensboro",
    h1: "From Owensboro to Our Lexington Shop",
    subtitle:
      "We are not in Owensboro. Our shop is at 1999 Harrodsburg Rd, Lexington, about 160 miles east.",
    metaTitle: "Bourbon Shop From Owensboro, KY | Bourbon & Oak, Lexington",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, about 160 miles east of Owensboro across the Kentucky parkways. Route, the hour you lose, and how we ship.",
    keywords: [
      "bourbon shop near Owensboro",
      "Owensboro to Lexington",
      "Owensboro whiskey history",
      "Kentucky bourbon shop",
      "Bourbon & Oak Owensboro",
    ],
    heroImage: "/process-cooperage.webp",
    heroAlt: "A cooper working on a charred oak bourbon barrel",
    intro: [
      "Bourbon & Oak is not in Owensboro. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, about 160 miles east.",
      "Owensboro has its own long whiskey history, and Green River Distilling has brought distilling back to the town. The shop is a long day there and back, or part of a weekend in central Kentucky.",
    ],
    sections: [
      {
        heading: "The Drive From Owensboro",
        paragraphs: [
          "The Natcher Parkway south to the Western Kentucky Parkway, east to Elizabethtown, then the Bluegrass Parkway east and US-60 into Lexington. New Circle Road (KY-4) takes you round to Harrodsburg Road and the shop.",
          "Owensboro is on Central time and Lexington on Eastern, so you lose an hour on the way.",
        ],
        list: [
          "About 160 miles, roughly 2 hours 40 minutes",
          "The Natcher, Western Kentucky and Bluegrass parkways, then US-60",
          "You lose an hour heading east",
        ],
      },
      {
        heading: "Planning the Day",
        paragraphs: [
          "Leave early, eat in Elizabethtown or Lexington rather than on the parkways, and if you are visiting a distillery on the way, the driver is not the one tasting.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Owensboro?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 160 miles east of Owensboro.",
      },
      {
        question: "How far is Lexington from Owensboro?",
        answer:
          "About 160 miles, roughly two hours and forty minutes, across the Natcher, Western Kentucky and Bluegrass parkways.",
      },
      {
        question: "Was bourbon ever made in Owensboro?",
        answer:
          "Yes. Owensboro was a busy distilling town before Prohibition, and Green River Distilling has brought whiskey-making back to it.",
      },
      {
        question: "Do you ship bourbon to Owensboro?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "evansville",
    updatedAt: "2026-12-14",
    city: "Evansville",
    isPrimarySite: false,
    cardSummary:
      "About three hours east through Louisville, plus an hour lost to Eastern time. Our only shop is in Lexington.",
    driveNote: "about 200 miles · roughly 3 hr via I-64 and Louisville",
    title: "Visiting From Evansville",
    h1: "From Evansville to Our Lexington Shop",
    subtitle:
      "We are not in Indiana. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 200 miles from Evansville.",
    metaTitle: "Kentucky Bourbon Shop From Evansville | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 200 miles from Evansville via I-64 and Louisville. Route, the hour you lose, and how we ship.",
    keywords: [
      "Kentucky bourbon from Evansville",
      "Evansville to Lexington",
      "bourbon shop Kentucky",
      "Bourbon & Oak Evansville",
    ],
    heroImage: "/image4.webp",
    heroAlt: "Kentucky bourbon bottles on a shelf",
    intro: [
      "Bourbon & Oak is not in Indiana. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 200 miles from Evansville.",
      "It is a long day there and back, and a good weekend with the distilleries around Lexington.",
    ],
    sections: [
      {
        heading: "The Drive From Evansville",
        paragraphs: [
          "I-64 east across southern Indiana to Louisville, then I-64 on to Lexington and New Circle Road (KY-4) round to Harrodsburg Road. Allow about three hours of driving.",
          "Evansville is on Central time and Lexington on Eastern, so you lose an hour on the way east.",
        ],
        list: [
          "About 200 miles, roughly 3 hours",
          "I-64 east through Louisville",
          "You lose an hour heading east",
        ],
      },
      {
        heading: "Making the Day Work",
        paragraphs: [
          "Louisville is the natural place to stop, a little over halfway. With a night in Lexington you can add a distillery or two around the city; they are other businesses and book their own tours.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Evansville?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 200 miles from Evansville.",
      },
      {
        question: "How far is Lexington, Kentucky from Evansville, Indiana?",
        answer:
          "About 200 miles, roughly three hours, on I-64 east through Louisville.",
      },
      {
        question: "Do I lose an hour driving from Evansville?",
        answer:
          "Yes. Evansville is on Central time and Lexington on Eastern.",
      },
      {
        question: "Can bourbon be shipped to an Indiana address?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "knoxville",
    updatedAt: "2026-12-14",
    city: "Knoxville",
    isPrimarySite: false,
    cardSummary:
      "About two and a half hours straight up I-75, with no time change. Our only shop is in Lexington.",
    driveNote: "about 170 miles · roughly 2 hr 35 min via I-75 north",
    title: "Visiting From Knoxville",
    h1: "From Knoxville to Our Lexington Shop",
    subtitle:
      "We are not in Tennessee. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 170 miles up I-75.",
    metaTitle: "Kentucky Bourbon Shop From Knoxville | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 170 miles and two and a half hours from Knoxville, straight up I-75. Route and how we ship.",
    keywords: [
      "Kentucky bourbon from Knoxville",
      "Knoxville to Lexington",
      "I-75 bourbon trip",
      "Tennessee whiskey vs bourbon",
      "Bourbon & Oak Knoxville",
    ],
    heroImage: "/image2.webp",
    heroAlt: "Glasses set for a bourbon flight",
    intro: [
      "Bourbon & Oak is not in Tennessee. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 170 miles from Knoxville.",
      "I-75 runs the whole way, so this is one of the easiest drives into Kentucky bourbon country.",
    ],
    sections: [
      {
        heading: "The Drive From Knoxville",
        paragraphs: [
          "I-75 north through the Cumberland mountains and into Kentucky, then New Circle Road (KY-4) round to Harrodsburg Road and the shop. Both cities are on Eastern time.",
        ],
        list: [
          "About 170 miles, roughly 2 hours 35 minutes",
          "I-75 north the whole way",
          "No time change",
        ],
      },
      {
        heading: "Building a Weekend",
        paragraphs: [
          "Two and a half hours is a fair day trip, but a night in Lexington leaves room for a distillery or two around the city as well as the shop. They are other businesses and book their own tours.",
          "Tennessee whiskey and Kentucky bourbon meet the same federal rules, except that Tennessee whiskey must be made in Tennessee and is filtered through maple charcoal before ageing.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Knoxville?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 170 miles from Knoxville.",
      },
      {
        question: "How far is Lexington, Kentucky from Knoxville?",
        answer:
          "About 170 miles, roughly two hours and thirty-five minutes, straight up I-75.",
      },
      {
        question: "What is the difference between Tennessee whiskey and Kentucky bourbon?",
        answer:
          "Tennessee whiskey must be made in Tennessee and filtered through maple charcoal before ageing. Otherwise it meets the same federal rules as bourbon.",
      },
      {
        question: "Can you ship to Tennessee?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "cleveland",
    updatedAt: "2026-12-14",
    city: "Cleveland",
    isPrimarySite: false,
    cardSummary:
      "About 330 miles down I-71 and I-75, with no time change. Our only shop is in Lexington.",
    driveNote: "about 330 miles · roughly 5 hr via I-71 and I-75",
    title: "Visiting From Cleveland",
    h1: "From Cleveland to Our Lexington Shop",
    subtitle:
      "We are not in Ohio. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 330 miles from Cleveland.",
    metaTitle: "Kentucky Bourbon Shop From Cleveland | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 330 miles from Cleveland via I-71 and I-75. Route, where to stop, and how we ship.",
    keywords: [
      "Kentucky bourbon from Cleveland",
      "Cleveland to Lexington Kentucky",
      "I-71 bourbon road trip",
      "bourbon shop Kentucky",
      "Bourbon & Oak Cleveland",
    ],
    heroImage: "/blog-age.webp",
    heroAlt: "Aged Kentucky bourbon",
    intro: [
      "Bourbon & Oak is not in Ohio. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 330 miles from Cleveland.",
      "I-71 takes you diagonally across Ohio to Cincinnati, and I-75 does the rest.",
    ],
    sections: [
      {
        heading: "The Drive From Cleveland",
        paragraphs: [
          "I-71 south through Columbus to Cincinnati, across the Ohio River on the Brent Spence Bridge, then I-75 south to Lexington and New Circle Road (KY-4) round to Harrodsburg Road. Allow about five hours of driving.",
          "Columbus and the Cincinnati bridge are the two places traffic builds. Both cities are on Eastern time.",
        ],
        list: [
          "About 330 miles, roughly 5 hours",
          "I-71 south to Cincinnati, then I-75 south",
          "No time change",
        ],
      },
      {
        heading: "Where to Stop",
        paragraphs: [
          "Columbus is a little under halfway and Cincinnati about an hour and twenty minutes short of the shop. A night in Lexington makes the trip worth the drive.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Cleveland?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 330 miles from Cleveland.",
      },
      {
        question: "How far is Lexington, Kentucky from Cleveland?",
        answer:
          "About 330 miles, roughly five hours, via I-71 south to Cincinnati and I-75 south to Lexington.",
      },
      {
        question: "Do I change time zones driving from Cleveland?",
        answer: "No. Cleveland and Lexington are both on Eastern time.",
      },
      {
        question: "Can you ship to an Ohio address instead?",
        answer:
          "Online orders ship from our Lexington shop, and checkout confirms delivery to your address before you pay.",
      },
    ],
  },
  {
    slug: "pittsburgh",
    updatedAt: "2026-12-14",
    city: "Pittsburgh",
    isPrimarySite: false,
    cardSummary:
      "About 375 miles west through Columbus and Cincinnati, with no time change. Our only shop is in Lexington.",
    driveNote: "about 375 miles · roughly 5 hr 45 min via I-79, I-70, I-71 and I-75",
    title: "Visiting From Pittsburgh",
    h1: "From Pittsburgh to Our Lexington Shop",
    subtitle:
      "We are not in Pennsylvania. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 375 miles from Pittsburgh.",
    metaTitle: "Kentucky Bourbon Shop From Pittsburgh | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 375 miles from Pittsburgh via I-70, I-71 and I-75. Route, Pittsburgh's own whiskey history, and how we ship.",
    keywords: [
      "Kentucky bourbon from Pittsburgh",
      "Pittsburgh to Lexington Kentucky",
      "Pennsylvania rye whiskey history",
      "Whiskey Rebellion",
      "Bourbon & Oak Pittsburgh",
    ],
    heroImage: "/process-cooperage.webp",
    heroAlt: "Charred oak barrels",
    intro: [
      "Bourbon & Oak is not in Pennsylvania. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 375 miles from Pittsburgh.",
      "Western Pennsylvania made American whiskey before Kentucky did, so the drive runs in the same direction the industry once did.",
    ],
    sections: [
      {
        heading: "The Drive From Pittsburgh",
        paragraphs: [
          "I-79 south to Washington, Pennsylvania, I-70 west through Wheeling to Columbus, I-71 south to Cincinnati, and I-75 south to Lexington. Allow about five and three-quarter hours of driving. The whole route is on Eastern time.",
        ],
        list: [
          "About 375 miles, roughly 5 hours 45 minutes",
          "I-79 and I-70 west, I-71 south, then I-75 south",
          "No time change",
        ],
      },
      {
        heading: "Pittsburgh Made American Whiskey First",
        paragraphs: [
          "Monongahela rye was the country's whiskey long before bourbon was, and the 1794 Whiskey Rebellion was fought over a federal tax on it in Pittsburgh's own hinterland. Pennsylvania rye faded after Prohibition while Kentucky bourbon grew; the rye shelf at the shop is the place to taste where it went.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Pittsburgh?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 375 miles from Pittsburgh.",
      },
      {
        question: "How far is Lexington, Kentucky from Pittsburgh?",
        answer:
          "About 375 miles, roughly five and three-quarter hours, via I-79, I-70, I-71 and I-75.",
      },
      {
        question: "Do I change time zones driving from Pittsburgh?",
        answer: "No. Pittsburgh and Lexington are both on Eastern time.",
      },
      {
        question: "What happened to Pennsylvania rye whiskey?",
        answer:
          "It was America's dominant whiskey before Prohibition and never recovered its scale afterwards, while Kentucky bourbon did.",
      },
    ],
  },
  {
    slug: "memphis",
    updatedAt: "2026-12-14",
    city: "Memphis",
    isPrimarySite: false,
    cardSummary:
      "About 415 miles through Nashville, plus an hour lost to Eastern time. A long weekend to our only shop, in Lexington.",
    driveNote: "about 415 miles · roughly 6 hr 15 min via I-40, I-65 and the Bluegrass Parkway",
    title: "Visiting From Memphis",
    h1: "From Memphis to Our Lexington Shop",
    subtitle:
      "We are not in Tennessee. Our shop is at 1999 Harrodsburg Rd, Lexington, Kentucky, about 415 miles from Memphis.",
    metaTitle: "Kentucky Bourbon Shop From Memphis | Bourbon & Oak",
    metaDescription:
      "Bourbon & Oak's only shop is at 1999 Harrodsburg Rd, Lexington, KY, about 415 miles from Memphis via Nashville. Route, the hour you lose, and how we ship instead.",
    keywords: [
      "Kentucky bourbon from Memphis",
      "Memphis to Lexington Kentucky",
      "Tennessee whiskey vs bourbon",
      "bourbon road trip from Memphis",
      "Bourbon & Oak Memphis",
    ],
    heroImage: "/shop-shelves.webp",
    heroAlt: "Kentucky bourbon on the shelves at the Bourbon & Oak shop in Lexington",
    intro: [
      "Bourbon & Oak is not in Tennessee. Our only address is the shop at 1999 Harrodsburg Rd in Lexington, Kentucky, about 415 miles from Memphis.",
      "That is a long weekend rather than a day: most of a day's driving each way, with an hour lost on the way north-east.",
    ],
    sections: [
      {
        heading: "The Drive From Memphis",
        paragraphs: [
          "I-40 east to Nashville, I-65 north to Elizabethtown, then the Bluegrass Parkway east and US-60 into Lexington. Allow about six and a quarter hours of driving.",
          "Memphis is on Central time and Lexington on Eastern. The line falls on I-65 about twenty miles south of Elizabethtown, so you keep Memphis time for most of the trip and lose the hour late in it.",
        ],
        list: [
          "About 415 miles, roughly 6 hours 15 minutes of driving",
          "I-40 east, I-65 north, the Bluegrass Parkway east",
          "You lose an hour heading north-east",
        ],
      },
      {
        heading: "Tennessee Whiskey and Bourbon",
        paragraphs: [
          "Tennessee whiskey must meet every federal requirement for bourbon and then two more: it must be made in Tennessee, and filtered through maple charcoal before ageing. Jack Daniel's, at Lynchburg, is about 240 miles from Memphis in the middle of the state, not on the way to Kentucky.",
        ],
      },
      {
        heading: "Ordering Instead",
        paragraphs: [
          "Online orders ship from the Lexington shop. Checkout confirms delivery to your address before you pay.",
        ],
      },
    ],
    faq: [
      {
        question: "Is there a Bourbon & Oak in Memphis?",
        answer:
          "No. Our only address is the shop at 1999 Harrodsburg Rd, Lexington, KY 40503, about 415 miles from Memphis.",
      },
      {
        question: "How far is Lexington, Kentucky from Memphis?",
        answer:
          "About 415 miles, roughly six and a quarter hours of driving, via I-40 to Nashville, I-65 north and the Bluegrass Parkway.",
      },
      {
        question: "Where do you change time zones driving from Memphis to Kentucky?",
        answer:
          "On I-65 about twenty miles south of Elizabethtown. You keep Memphis time for most of the drive and lose the hour late in it.",
      },
      {
        question: "Is Jack Daniel's near Memphis?",
        answer:
          "No. Lynchburg is about 240 miles from Memphis, in the middle of Tennessee and not on the way to Kentucky.",
      },
    ],
  },
];

export function getLocationBySlug(slug: string): Location | undefined {
  return LOCATIONS.find((l) => l.slug === slug);
}
