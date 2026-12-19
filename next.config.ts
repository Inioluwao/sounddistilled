import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Product photos are uploaded through server actions; allow several large images at once.
      bodySizeLimit: "60mb",
    },
  },
};

export default nextConfig;
