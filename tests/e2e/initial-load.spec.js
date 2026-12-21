import { test, expect } from '@playwright/test';

test('初回の保存領域の読み込みが終わるまで下書きを編集できない', async ({ page }) => {
  let resume;
  const held = new Promise((resolve) => {
    resume = resolve;
  });
  await page.route('**/_next/static/**/*.js', async (route) => {
    await held;
    await route.continue();
  });
  const hypothesis = page.getByLabel('面談前の仮説', { exact: true });
  try {
    await page.goto('/', { waitUntil: 'commit' });
    await expect(hypothesis).toBeDisabled();
    await expect(page.locator('.app-shell')).toHaveAttribute('inert', '');
  } finally {
    resume();
  }
  await expect(hypothesis).toBeEnabled({ timeout: 15000 });
  await hypothesis.fill('読み込み直後の仮説');
  await page.reload();
  await expect(hypothesis).toHaveValue('読み込み直後の仮説');
});
