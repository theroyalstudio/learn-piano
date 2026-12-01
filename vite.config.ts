import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// BASE_PATH is set when building for GitHub Pages, where the app lives under /learn-piano/.
export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  server: { port: 5173, host: "localhost" },
  test: { environment: "node" },
} as never);
