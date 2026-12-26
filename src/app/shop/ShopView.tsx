import Link from "next/link";
import { Suspense } from "react";
import type { Category } from "@prisma/client";
import { categoryBlurb, categoryGuide } from "@/lib/category-guides";
import { FREE_SHIPPING_THRESHOLD, MIN_ORDER_TOTAL } from "@/lib/commerce";
import { categoryPath } from "@/lib/shop-paths";
import ShopFilters, { ShopFiltersStatic } from "./ShopFilters";
import ShopGrid, { type ShopProductCard } from "./ShopGrid";
import SortedShopGrid from "./SortedShopGrid";

/** The shop page body, shared by /shop and the prebuilt category pages. */
export default function ShopView({
  categories,
  cards,
  category,
}: {
  categories: Category[];
  cards: ShopProductCard[];
  category: string | null;
}) {
  const activeCategory = category ? categories.find((c) => c.slug === category) : undefined;
  const activeCategoryName = activeCategory?.name ?? null;
  const guide = activeCategory ? categoryGuide(activeCategory.slug) : null;

  return (
    <main className="bg-bourbon-cream min-h-screen pt-24 sm:pt-32 pb-20">
      {/* Page header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8 sm:mb-12">
        <p className="text-bourbon-gold text-[10px] sm:text-xs tracking-[0.3em] uppercase mb-3">
          The Collection
        </p>
        <h1 className="font-[family-name:var(--font-playfair)] text-3xl sm:text-5xl md:text-6xl font-bold text-bourbon-deep mb-3">
          {activeCategoryName ?? "Shop All Bourbon"}
        </h1>
        <div className="w-16 sm:w-20 h-0.5 bg-bourbon-gold mb-4 sm:mb-5" />
        <p className="text-bourbon-stone text-sm sm:text-base max-w-2xl">
          {activeCategory
            ? (categoryBlurb(activeCategory) ??
              `Browse our ${activeCategory.name.toLowerCase()} selection — each bottle hand-selected for character and craft.`)
            : "From everyday bottled-in-bond to allocated single barrels, every bottle in our collection is rooted in patience and place."}
        </p>
      </div>

      {/* Mobile category chips (horizontal scroll, <lg only) */}
      <div className="lg:hidden mb-6 border-b border-bourbon-deep/10 pb-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 overflow-x-auto">
          <ul className="flex gap-2 min-w-max">
            <li>
              <Link
                href="/shop"
                className={`inline-flex items-center gap-2 whitespace-nowrap px-4 py-2 text-xs tracking-widest uppercase border transition-colors ${
                  !category
                    ? "bg-bourbon-deep text-bourbon-gold border-bourbon-deep"
                    : "bg-white text-bourbon-stone border-bourbon-deep/15 hover:border-bourbon-gold"
                }`}
              >
                <span>All</span>
              </Link>
            </li>
            {categories.map((cat) => (
              <li key={cat.id}>
                <Link
                  href={categoryPath(cat.slug)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap px-4 py-2 text-xs tracking-widest uppercase border transition-colors ${
                    category === cat.slug
                      ? "bg-bourbon-deep text-bourbon-gold border-bourbon-deep"
                      : "bg-white text-bourbon-stone border-bourbon-deep/15 hover:border-bourbon-gold"
                  }`}
                >
                  <span>{cat.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 lg:grid lg:grid-cols-[240px_1fr] gap-10">
        {/* Sidebar — desktop only */}
        <aside className="hidden lg:block">
          <div className="sticky top-28">
            <h2 className="font-[family-name:var(--font-playfair)] text-bourbon-deep text-lg font-semibold mb-4 pb-3 border-b border-bourbon-deep/10">
              Categories
            </h2>
            <ul className="space-y-1">
              <li>
                <Link
                  href="/shop"
                  className={`flex items-center py-2 text-sm transition-colors ${
                    !category
                      ? "text-bourbon-gold font-semibold"
                      : "text-bourbon-stone hover:text-bourbon-deep"
                  }`}
                >
                  <span>All</span>
                </Link>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={categoryPath(cat.slug)}
                    className={`flex items-center py-2 text-sm transition-colors ${
                      category === cat.slug
                        ? "text-bourbon-gold font-semibold"
                        : "text-bourbon-stone hover:text-bourbon-deep"
                    }`}
                  >
                    <span>{cat.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Grid */}
        <section>
          {/* Terms sit in the slot the bottle count used to occupy, so the
              row keeps its balance and the rule is stated where someone is
              actively choosing bottles. */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-bourbon-deep/10">
            <p className="text-bourbon-stone text-xs">
              <span className="text-bourbon-deep font-semibold">
                ${MIN_ORDER_TOTAL} minimum
              </span>
              <span className="mx-1.5 opacity-40">·</span>
              Free shipping over{" "}
              <span className="text-bourbon-deep font-semibold">
                ${FREE_SHIPPING_THRESHOLD}
              </span>
            </p>
            <Suspense fallback={<ShopFiltersStatic />}>
              <ShopFilters />
            </Suspense>
          </div>
          {/* Sorting reads ?sort= in the browser. Until it does, the fallback
              renders the same bottles in featured order, so the prebuilt HTML
              (what crawlers read) always carries the full grid. */}
          <Suspense fallback={<ShopGrid products={cards} />}>
            <SortedShopGrid products={cards} />
          </Suspense>

          {/* Below the bottles, not above: shoppers reach the grid first,
              and the guide is there for anyone weighing which one to buy. */}
          {guide && (
            <article className="mt-14 sm:mt-20 pt-10 sm:pt-12 border-t border-bourbon-deep/10 max-w-3xl">
              <h2 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl font-bold text-bourbon-deep mb-5">
                {guide.heading}
              </h2>
              <div className="space-y-4 text-bourbon-stone text-sm sm:text-base leading-relaxed">
                {guide.paragraphs.map((p) => (
                  <p key={p.slice(0, 40)}>{p}</p>
                ))}
              </div>
            </article>
          )}
        </section>
      </div>
    </main>
  );
}
