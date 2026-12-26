import type { Metadata } from "next";
import { Availability } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { categoryBlurb } from "@/lib/category-guides";
import { ageLabel } from "@/lib/product-format";
import { categoryPath } from "@/lib/shop-paths";
import type { ShopProductCard } from "./ShopGrid";

// The shop is prebuilt: /shop and one page per category are rendered once,
// kept on the CDN, and rebuilt when an admin saves a product or category
// (revalidatePath in the admin actions) or at most hourly. Sorting happens in
// the browser (SortedShopGrid), so a ?sort= change never reaches the server.
//
// It used to read searchParams, which rendered the page on the server for
// every visit and every sort click. That was one of the routes behind the
// Hobby plan's CPU limit.

export const SHOP_REVALIDATE_SECONDS = 3600;

const AVAILABILITY_LABELS: Partial<Record<Availability, string>> = {
  LOW_STOCK: "Low Stock",
  ALLOCATED: "Allocated",
  PRE_ORDER: "Pre-order",
  SOLD_OUT: "Sold Out",
};

export function shopCategories() {
  return prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
}

/** Every bottle, or one category's, in featured order. */
export async function shopCards(categorySlug: string | null): Promise<ShopProductCard[]> {
  const products = await prisma.product.findMany({
    where: categorySlug ? { category: { slug: categorySlug } } : undefined,
    orderBy: [{ isFeatured: "desc" }, { createdAt: "asc" }],
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
  });

  return products.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    ageLabel: ageLabel(p.ageYears),
    ageYears: p.ageYears,
    price: p.bottlePrice.toNumber(),
    compareAtPrice: p.compareAtPrice?.toNumber() ?? null,
    rating: p.rating ? p.rating.toNumber() : 0,
    reviews: p.reviewCount,
    image: p.images[0]?.url ?? "",
    badge: p.badge,
    availabilityLabel: AVAILABILITY_LABELS[p.availability] ?? null,
  }));
}

export const SHOP_METADATA: Metadata = {
  title: "Buy Kentucky Bourbon Online — Single Barrel & Small Batch",
  description:
    "Shop Kentucky bourbon, rye whiskey, Pappy Van Winkle and allocated releases. Hand-selected bottles shipped from our Lexington shop.",
  alternates: { canonical: "/shop" },
  openGraph: {
    title: "Buy Kentucky Bourbon Online — Single Barrel & Small Batch",
    description:
      "Shop Kentucky bourbon, rye whiskey, Pappy Van Winkle and allocated releases.",
    url: "/shop",
    type: "website",
  },
};

/** A category page lives at /shop/<slug>; that URL is its canonical. */
export function categoryMetadata(cat: {
  slug: string;
  name: string;
  description: string | null;
}): Metadata {
  const description = (
    categoryBlurb(cat) ??
    `Shop ${cat.name} Kentucky bourbon online — hand-selected bottles, allocated releases, shipped from our Lexington shop.`
  ).slice(0, 158);
  const url = categoryPath(cat.slug);
  // "Bourbon" is added only where the name lacks it: the bourbon category
  // read "Bourbon Bourbon", and rye whiskey is not bourbon at all.
  const subject = /bourbon|whiskey/i.test(cat.name) ? cat.name : `${cat.name} Bourbon`;
  return {
    title: `${subject} — Buy Online | Bourbon & Oak`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${subject} — Buy Online`,
      description,
      url,
      type: "website",
    },
  };
}
