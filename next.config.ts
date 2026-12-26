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
  // Category pages live at /shop/<slug>. The old /shop?category=<slug> form
  // is still out there (search results, old emails). A full page load of it
  // is 308'd to /shop/<slug> by src/proxy.ts: a redirect here would carry
  // ?category= across, since Next.js passes the query through. In-app
  // navigations skip the proxy, so this rewrite serves those the same
  // prebuilt page. beforeFiles, because /shop is itself a page: an ordinary
  // rewrite would never get the chance to run.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/shop",
          has: [{ type: "query", key: "category", value: "(?<category>[a-z0-9-]+)" }],
          destination: "/shop/:category",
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
      // The category route's address before it moved to /shop/<slug>. It was
      // only ever a rewrite target, but keep anything that found it working.
      { source: "/shop/c/:category", destination: "/shop/:category", permanent: true },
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
