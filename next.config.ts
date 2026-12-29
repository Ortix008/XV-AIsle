import type { NextConfig } from "next";
import { ACCOUNT_CACHE_CONTROL } from "./src/lib/account-cache";

const baseHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const productionHeaders = [
  ...baseHeaders,
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  // One Node server with a disk. The SQLite file lives at DATABASE_PATH.
  output: "standalone",
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["node:sqlite"],
  // /assay/ must return 200 on its own URL. Proxy rewrites that path and keeps
  // the previous trailing-slash 308 for every other route.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: "/:key.txt", destination: "/api/indexnow-key?key=:key" },
      { source: "/assay/", destination: "/assay" },
    ];
  },
  async redirects() {
    return [
      { source: "/contact", destination: "/shop/contact", statusCode: 301 },
      { source: "/terms", destination: "/shop/terms", statusCode: 301 },
      { source: "/privacy", destination: "/shop/privacy", statusCode: 301 },
      { source: "/signin", destination: "/sign-in", permanent: false },
      { source: "/login", destination: "/sign-in", permanent: false },
      { source: "/signup", destination: "/sign-up", permanent: false },
      { source: "/returns", destination: "/shop/returns", permanent: false },
      { source: "/reseller", destination: "/aisles", permanent: false },
      { source: "/shop/reseller/terms", destination: "/aisles", permanent: false },
      { source: "/shop/reseller", destination: "/aisles", permanent: false },
      { source: "/shop/how-we-check", destination: "/aisles", permanent: false },
      { source: "/shop/safety", destination: "/aisles", permanent: false },
      { source: "/aisles/home-gifts", destination: "/aisles/home-and-gifts", statusCode: 301 },
      { source: "/aisles/kitchen", destination: "/aisles/home-and-gifts", statusCode: 301 },
      { source: "/aisles/home-cozy", destination: "/aisles/home-and-gifts", statusCode: 301 },
      { source: "/aisles/home-and-cozy", destination: "/aisles/home-and-gifts", statusCode: 301 },
      { source: "/aisles/beauty", destination: "/aisles/home-and-gifts", statusCode: 301 },
      { source: "/aisles/beauty-and-self-care", destination: "/aisles/home-and-gifts", statusCode: 301 },
      { source: "/aisles/games", destination: "/aisles/home-and-gifts", statusCode: 301 },
      { source: "/aisles/games-and-hobbies", destination: "/aisles/home-and-gifts", statusCode: 301 },
      { source: "/aisles/tech-and-desk", destination: "/aisles/tech-desk", statusCode: 301 },
      { source: "/aisles/electronics", destination: "/aisles/tech-desk", statusCode: 301 },
      { source: "/aisles/office-desk", destination: "/aisles/tech-desk", statusCode: 301 },
      { source: "/aisles/office-and-desk", destination: "/aisles/tech-desk", statusCode: 301 },
      { source: "/aisles/rig-gear", destination: "/aisles/auto-tools-gear", statusCode: 301 },
      { source: "/aisles/car", destination: "/aisles/auto-tools-gear", statusCode: 301 },
      { source: "/aisles/tools-diy", destination: "/aisles/auto-tools-gear", statusCode: 301 },
      { source: "/aisles/tools-and-diy", destination: "/aisles/auto-tools-gear", statusCode: 301 },
      { source: "/aisles/on-the-go", destination: "/aisles/auto-tools-gear", statusCode: 301 },
      { source: "/aisles/fitness-outdoors", destination: "/aisles/auto-tools-gear", statusCode: 301 },
      { source: "/aisles/fitness-and-outdoors", destination: "/aisles/auto-tools-gear", statusCode: 301 },
      { source: "/aisles/build-your-rig", destination: "/aisles/auto-tools-gear", statusCode: 301 },
      { source: "/aisles/holiday", destination: "/aisles/events-party-crafts", statusCode: 301 },
      { source: "/aisles/tickets-events", destination: "/aisles/events-party-crafts", statusCode: 301 },
      { source: "/aisles/tickets-and-events", destination: "/aisles/events-party-crafts", statusCode: 301 },
    ];
  },
  async headers() {
    const headers = process.env.NODE_ENV === "production" ? productionHeaders : baseHeaders;
    return [
      { source: "/:path*", headers },
      { source: "/account", headers: [{ key: "Cache-Control", value: ACCOUNT_CACHE_CONTROL }] },
      {
        // Email clients load the receipt logo from another origin.
        source: "/brand/:path*",
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      },
      {
        // X fetches the share card from another origin.
        source: "/og/:path*",
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      },
      {
        source: "/t/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      {
        source: "/vendor/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/art/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
