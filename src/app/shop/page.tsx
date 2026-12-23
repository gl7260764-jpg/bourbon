import type { Metadata } from "next";
import ShopView from "./ShopView";
import { SHOP_METADATA, shopCards, shopCategories } from "./shop-data";

// Prebuilt and served from the CDN; see shop-data.ts. /shop?category=<slug>
// is rewritten to /shop/c/<slug> in next.config.ts.
export const revalidate = 3600;

export const metadata: Metadata = SHOP_METADATA;

export default async function ShopPage() {
  const [categories, cards] = await Promise.all([shopCategories(), shopCards(null)]);
  return <ShopView categories={categories} cards={cards} category={null} />;
}
