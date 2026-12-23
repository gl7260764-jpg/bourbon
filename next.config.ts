import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  // bourbonoaklover.com is the canonical host (matches NEXT_PUBLIC_SITE_URL,
  // the canonical tags and the Search Console property). Without this, www
  // serves a full 200 duplicate of the site and splits ranking signals.
  // If you later set this redirect at the host/DNS level instead, remove it
  // here — and never let the two point in opposite directions or you'll
  // create an infinite redirect loop.
  // /shop?category=<slug> stays the public URL (it is in the sitemap and is
  // each category page's canonical), but is served by the prebuilt
  // /shop/c/<slug>. A page that reads searchParams is rendered per visit, and
  // the shop was one of the routes that used up the Hobby CPU allowance.
  // beforeFiles, because /shop is itself a page: an ordinary rewrite would
  // never get the chance to run.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/shop",
          has: [{ type: "query", key: "category", value: "(?<category>[a-z0-9-]+)" }],
          destination: "/shop/c/:category",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      // There are no distillery tours: the shop in Lexington is the one place
      // to visit. Permanent, so search engines move /tours's standing across.
      { source: "/tours", destination: "/visit", permanent: true },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.bourbonoaklover.com" }],
        destination: "https://bourbonoaklover.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
