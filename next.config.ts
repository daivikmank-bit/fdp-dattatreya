import type { NextConfig } from "next";

// cacheComponents is off: almost every screen in this app is live, per-request data.
const nextConfig: NextConfig = {
  // Dev only: let phones on the same Wi-Fi/hotspot load the app via the Mac's IP.
  allowedDevOrigins: ["172.20.10.*", "192.168.*.*", "10.*.*.*"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
};

export default nextConfig;
