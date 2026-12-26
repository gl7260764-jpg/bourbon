import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { categoryBlurb } from "@/lib/category-guides";
import { prisma } from "@/lib/prisma";
import { categoryPath } from "@/lib/shop-paths";

export const metadata: Metadata = {
  title: "Bourbon Collections — Pappy, Weller, E.H. Taylor | Bourbon & Oak",
  description:
    "Every Kentucky bourbon collection in our cellar — Pappy Van Winkle, Weller, E.H. Taylor, Eagle Rare, rye whiskey, and limited-edition releases.",
  alternates: { canonical: "/collection" },
  openGraph: {
    title: "Bourbon Collections — Pappy, Weller, E.H. Taylor",
    description:
      "Every Kentucky bourbon collection in our cellar — Pappy Van Winkle, Weller, E.H. Taylor, Eagle Rare, rye and limited editions.",
    url: "/collection",
    type: "website",
  },
};

export default async function CollectionPage() {
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: true } },
      products: {
        take: 1,
        orderBy: { isFeatured: "desc" },
        include: {
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
      },
    },
  });

  const totalProducts = await prisma.product.count();

  return (
    <main className="bg-bourbon-cream min-h-screen pt-24 sm:pt-32 pb-16 sm:pb-20">
      {/* Hero */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10 sm:mb-14">
        <p className="text-bourbon-gold text-xs tracking-[0.3em] uppercase mb-3">
          Browse The Cellar
        </p>
        <h1 className="font-[family-name:var(--font-playfair)] text-4xl sm:text-5xl md:text-6xl font-bold text-bourbon-deep leading-tight mb-3">
          Our Collections
        </h1>
        <div className="w-20 h-0.5 bg-bourbon-gold mb-5" />
        <p className="text-bourbon-stone max-w-2xl text-base sm:text-lg leading-relaxed">
          {categories.length} collections · {totalProducts} bottles. From everyday Kentucky straight bourbon to the most allocated bottle in American whiskey, every collection here has its own story.
        </p>
      </header>

      {/* Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map((cat) => {
          const heroImage = cat.imageUrl ?? cat.products[0]?.images[0]?.url ?? "";
          const blurb = categoryBlurb(cat);
          return (
            <Link
              key={cat.id}
              href={categoryPath(cat.slug)}
              className="group bg-white border border-bourbon-deep/5 overflow-hidden shadow-sm hover:shadow-xl hover:shadow-bourbon-gold/10 hover:-translate-y-1 transition-all duration-500 flex flex-col"
            >
              <div className="relative h-64 sm:h-72 overflow-hidden bg-bourbon-deep/5">
                {heroImage && (
                  <Image
                    src={heroImage}
                    alt={cat.name}
                    fill
                    className="object-cover group-hover:scale-110 transition-transform duration-700"
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  />
                )}
                <span className="absolute top-4 left-4 px-3 py-1 bg-bourbon-cream/95 text-bourbon-deep text-[10px] tracking-widest uppercase font-semibold backdrop-blur-sm">
                  {cat._count.products} {cat._count.products === 1 ? "bottle" : "bottles"}
                </span>
              </div>
              <div className="p-6 sm:p-7 flex-1 flex flex-col">
                <h2 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl font-bold text-bourbon-deep leading-tight mb-3 group-hover:text-bourbon-gold transition-colors">
                  {cat.name}
                </h2>
                {blurb && (
                  <p className="text-bourbon-stone text-sm sm:text-base mb-5 line-clamp-3 flex-1">
                    {blurb}
                  </p>
                )}
                <span className="inline-flex items-center gap-2 text-bourbon-gold text-xs tracking-widest uppercase font-semibold">
                  Shop {cat.name}
                  <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* How to choose. Three questions that sort every collection here; the
          cards above say what each one is, this says which one is for you. */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 sm:mt-20">
        <h2 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl font-bold text-bourbon-deep mb-3">
          Finding your way around the cellar
        </h2>
        <p className="text-bourbon-stone text-sm sm:text-base leading-relaxed mb-8">
          Every collection here is Kentucky bourbon or rye whiskey, but they
          taste very different. Three questions narrow the choice quickly.
        </p>
        <div className="space-y-7">
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-lg sm:text-xl font-semibold text-bourbon-deep mb-2">
              Wheat or rye?
            </h3>
            <p className="text-bourbon-stone text-sm sm:text-base leading-relaxed">
              The grain that sits alongside corn in the mash sets the
              character. Wheated bourbons, such as Weller and Pappy Van Winkle,
              are soft, sweet and round. Rye-recipe bourbons, such as Eagle Rare
              and E.H. Taylor, are drier and spicier. Rye whiskey, made with at
              least 51% rye, takes that spice furthest.
            </p>
          </div>
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-lg sm:text-xl font-semibold text-bourbon-deep mb-2">
              How strong?
            </h3>
            <p className="text-bourbon-stone text-sm sm:text-base leading-relaxed">
              Most bottles fall between 90 and 107 proof, an easy range to sip
              neat. Barrel-proof bottlings go into the bottle straight from the
              cask, with no water added, and are often over 120 proof; many of
              the limited editions are in this group. A few drops of water open
              them up.
            </p>
          </div>
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-lg sm:text-xl font-semibold text-bourbon-deep mb-2">
              How rare?
            </h3>
            <p className="text-bourbon-stone text-sm sm:text-base leading-relaxed">
              Bottles marked Allocated reach us in small numbers, and the annual
              releases, among them the Buffalo Trace Antique Collection and the
              Van Winkle bourbons, arrive once a year, usually in the fall. Each
              bottle&apos;s age and proof are on its page. Join the newsletter
              to hear when we receive a new allocation.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 sm:mt-16 text-center">
        <p className="text-bourbon-stone mb-4">
          Looking for something specific?
        </p>
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 px-8 py-4 border-2 border-bourbon-deep text-bourbon-deep font-semibold tracking-widest uppercase text-xs hover:bg-bourbon-deep hover:text-bourbon-cream transition-all"
        >
          Browse Every Bottle
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
        </Link>
      </div>
    </main>
  );
}
