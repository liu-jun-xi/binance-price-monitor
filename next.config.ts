import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["ws", "undici", "https-proxy-agent"],
};

export default nextConfig;
