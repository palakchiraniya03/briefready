import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: { include: [mode === "live" ? "tests/live/**/*.test.ts" : "tests/unit/**/*.test.ts"] },
}));
