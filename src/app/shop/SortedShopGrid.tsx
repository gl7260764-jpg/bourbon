"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import ShopGrid, { type ShopProductCard } from "./ShopGrid";
import { SORT_VALUES, type ShopSort } from "./ShopFilters";

type Compare = (a: ShopProductCard, b: ShopProductCard) => number;

// Bottles with no age statement or no rating go last, not first.
const SORTS: Record<Exclude<ShopSort, "featured">, Compare> = {
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  "age-desc": (a, b) => (b.ageYears ?? -1) - (a.ageYears ?? -1),
  "rating-desc": (a, b) => b.rating - a.rating,
};

/** The grid in the order ?sort= asks for; the server sends featured order. */
export default function SortedShopGrid({ products }: { products: ShopProductCard[] }) {
  const sort = useSearchParams().get("sort");
  const sorted = useMemo(() => {
    if (!sort || sort === "featured" || !SORT_VALUES.includes(sort as ShopSort)) {
      return products;
    }
    // Array.prototype.sort is stable, so ties keep featured order.
    return [...products].sort(SORTS[sort as Exclude<ShopSort, "featured">]);
  }, [products, sort]);
  return <ShopGrid products={sorted} />;
}
