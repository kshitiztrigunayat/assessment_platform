import type { NextConfig } from "next";

// "standalone" emits a self-contained server (.next/standalone) for the Docker image.
const nextConfig: NextConfig = {
  output: "standalone",
};

export default nextConfig;
