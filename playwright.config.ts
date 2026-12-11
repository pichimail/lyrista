import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir:"./tests/e2e",
  fullyParallel:false,
  workers:1,
  timeout:90000,
  expect:{timeout:15000},
  use:{baseURL:process.env.LYRISTA_QA_URL||"http://127.0.0.1:4381",headless:true,acceptDownloads:true,launchOptions:{args:["--no-sandbox"],executablePath:process.env.LYRISTA_CHROMIUM_PATH||undefined},screenshot:"only-on-failure",trace:"retain-on-failure"},
  reporter:"list",
});
