import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, /api is proxied to the local backend (npm run dev in the repo root).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": process.env.VITE_API_TARGET || "http://localhost:3000" }
  }
});
