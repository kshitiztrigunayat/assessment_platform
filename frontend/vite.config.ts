import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// Dev: the API runs separately (root project, `npm run dev` on :3000); /api is proxied to it.
// Production: serve dist/ as static files and route /api/* to the backend on the same domain.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  server: { port: 5173, proxy: { "/api": process.env.VITE_API_PROXY ?? "http://localhost:3000" } },
});
