import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.KIKU_TEST_URL || 'http://127.0.0.1:3100';
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45000,
  fullyParallel: true,
  workers: 3,
  reporter: [['list'], ['json', { outputFile: 'test-results/compatibility.json' }]],
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'chrome-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } },
    { name: 'android-chromium', use: { ...devices['Pixel 7'] } },
    { name: 'ipad-webkit', use: { ...devices['iPad (gen 7)'] } },
  ],
  webServer: process.env.KIKU_TEST_URL
    ? undefined
    : {
        command: 'npm run preview',
        env: { PORT: '3100' },
        url: baseURL,
        reuseExistingServer: false,
        timeout: 15000,
      },
});
