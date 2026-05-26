import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry"
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 }
      }
    },
    {
      name: "blocked-mobile",
      use: {
        ...devices["Pixel 5"]
      }
    }
  ],
  webServer: [
    {
      command: "pnpm --filter @wordychainid/realtime start",
      url: "http://127.0.0.1:3001/healthz",
      reuseExistingServer: !process.env.CI,
      cwd: "../..",
      timeout: 120_000,
      name: "realtime"
    },
    {
      command:
        "VITE_REALTIME_URL=ws://127.0.0.1:3001 pnpm build && VITE_REALTIME_URL=ws://127.0.0.1:3001 pnpm preview -- --host 127.0.0.1 --port 4173",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: !process.env.CI,
      cwd: ".",
      timeout: 300_000,
      name: "web"
    }
  ]
});
