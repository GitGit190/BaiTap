import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
const baseURL = "http://localhost:3100";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    },
  },
  webServer: {
    command:
      'npx --no-install concurrently -k "npm run dev:api" "npm run dev:web"',
    url: baseURL + "/api/v1/health",
    timeout: 150000,
    env: {
      WEB_ORIGIN: baseURL,
      API_INTERNAL_URL: "http://127.0.0.1:4100",
      COLEN_NEXT_DIST_DIR: ".next/e2e-" + randomUUID(),
      API_PORT: "4100",
      PORT: "3100",
      LOG_LEVEL: "silent",
      DATA_DIR: join(tmpdir(), "colen-" + randomUUID()),
    },
  },
});
