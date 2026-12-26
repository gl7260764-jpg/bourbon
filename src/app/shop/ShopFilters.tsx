"use client";

import { useSearchParams } from "next/navigation";

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "age-desc", label: "Oldest First" },
  { value: "rating-desc", label: "Top Rated" },
] as const;

export type ShopSort = (typeof SORT_OPTIONS)[number]["value"];
export const SORT_VALUES: readonly string[] = SORT_OPTIONS.map((o) => o.value);

function SortSelect({
  value,
  onChange,
}: {
  value: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <label
        htmlFor="sort"
        className="text-bourbon-stone text-xs tracking-widest uppercase"
      >
        Sort
      </label>
      <select
        id="sort"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        disabled={!onChange}
        className="bg-white border border-bourbon-deep/15 text-bourbon-deep text-sm py-2 px-3 focus:outline-none focus:border-bourbon-gold cursor-pointer"
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** What the prebuilt HTML shows until the browser takes over. */
export function ShopFiltersStatic() {
  return <SortSelect value="featured" />;
}

export default function ShopFilters() {
  const searchParams = useSearchParams();
  const current = searchParams.get("sort");
  const value = current && SORT_VALUES.includes(current) ? current : "featured";

  // The grid sorts in the browser, so only the address bar changes: no
  // request goes to the server. Next.js keeps useSearchParams in step with
  // history.pushState. The path is read from the address bar, so an in-app
  // visit to an old /shop?category=... link (rewritten, not redirected) keeps
  // the address it was opened at.
  const handleSort = (next: string) => {
    const pathname = window.location.pathname;
    const params = new URLSearchParams(searchParams.toString());
    if (next === "featured") params.delete("sort");
    else params.set("sort", next);
    const qs = params.toString();
    window.history.pushState(null, "", qs ? `${pathname}?${qs}` : pathname);
  };

  return <SortSelect value={value} onChange={handleSort} />;
}
