import type { NextConfig } from "next";

// BACKEND_URL is set only on the frontend host (Netlify). There, every /api/* call from the browser is proxied to
// the backend (Render), so cookies stay same-origin with the site and no CORS setup is needed.
// `beforeFiles` makes the proxy win over this project's own /api route files (which the frontend never uses).
const backend = (process.env.BACKEND_URL ?? "").replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return backend ? { beforeFiles: [{ source: "/api/:path*", destination: `${backend}/api/:path*` }], afterFiles: [], fallback: [] } : [];
  },
};

export default nextConfig;
