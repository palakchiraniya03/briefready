import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  use: { baseURL: "http://localhost:3100", permissions: ["clipboard-read", "clipboard-write"] },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    { command: "node e2e/mock-gemini.mjs", url: "http://localhost:4010" },
    {
      command: "npx next start -p 3100",
      url: "http://localhost:3100",
      env: { GEMINI_API_KEY: "test", GEMINI_BASE_URL: "http://localhost:4010", GEMINI_MODELS: "first,second" },
    },
  ],
});
