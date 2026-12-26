import path from "path";
import { defineConfig } from "vitest/config";

// Separate from vite.config.ts, so tests don't generate routes or build styles.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
