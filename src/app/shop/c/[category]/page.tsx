import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ShopView from "../../ShopView";
import { categoryMetadata, shopCards, shopCategories } from "../../shop-data";

// The public URL is /shop?category=<slug> (next.config.ts rewrites it here),
// and that is the canonical. This route exists so each category can be
// prebuilt: a page that reads searchParams is rendered on every visit.
export const revalidate = 3600;

interface PageProps {
  params: Promise<{ category: string }>;
}

export async function generateStaticParams() {
  const categories = await prisma.category.findMany({ select: { slug: true } });
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category } = await params;
  const cat = await prisma.category.findUnique({
    where: { slug: category },
    select: { slug: true, name: true, description: true },
  });
  return cat ? categoryMetadata(cat) : { robots: { index: false } };
}

export default async function ShopCategoryPage({ params }: PageProps) {
  const { category } = await params;
  const [categories, cards] = await Promise.all([shopCategories(), shopCards(category)]);
  if (!categories.some((c) => c.slug === category)) notFound();
  return <ShopView categories={categories} cards={cards} category={category} />;
}
