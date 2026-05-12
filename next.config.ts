import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.dog.ceo" },
      { protocol: "https", hostname: "**.thecatapi.com" },
      { protocol: "https", hostname: "cdn2.thecatapi.com" },
    ],
  },
};

export default nextConfig;
