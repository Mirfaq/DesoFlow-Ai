/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The floating "N" badge in dev mode is Next.js's own, not part of DesoFlow.
  devIndicators: false,
  poweredByHeader: false,
  compress: true,
  // Lets a production build run in its own folder (NEXT_DIST_DIR=.next-build) without touching a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  experimental: {
    optimizePackageImports: ["@supabase/supabase-js"],
  },
};

export default nextConfig;
