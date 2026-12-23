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
        hostname: "firebasestorage.googleapis.com",
      },
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
      },
    ],
  },
  async redirects() {
    // The launch page became the homepage; the campaign only ever uses trailtap.uk
    return [
      { source: "/launch", destination: "/", permanent: true },
      // The prototype's own homepage moved under /development on 1 Nov 2026
      { source: "/home", destination: "/development", permanent: true },
      // The old price list (£45 and £120) contradicts the pitch; /partners is the current page
      { source: "/sponsors", destination: "/partners", permanent: false },
      // One page for businesses: the short one. The long one it replaced stays in the repo only.
      { source: "/partners/new", destination: "/partners", permanent: false },
      { source: "/partners/businesses", destination: "/partners", permanent: false },
    ];
  },
  async rewrites() {
    // Partner pages for sponsor visits are static HTML in public/partners
    return [
      { source: "/partners", destination: "/partners/new.html" },
      { source: "/partners/:slug", destination: "/partners/:slug.html" },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(self), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
