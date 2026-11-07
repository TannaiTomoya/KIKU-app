import { test, expect } from '@playwright/test';
async function textResize(page, restore = true) {
  return page.evaluate((restore) => {
    const original = [...document.querySelectorAll('body *')].map((el) => [
      el,
      el.style.fontSize,
      parseFloat(getComputedStyle(el).fontSize),
    ]);
    for (const [el, , size] of original) el.style.fontSize = `${size * 2}px`;
    const width = innerWidth,
      scrollWidth = document.documentElement.scrollWidth;
    const overflow = [...document.querySelectorAll('body *')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width && r.height && (r.right > width + 1 || r.left < -1);
      })
      .slice(0, 15)
      .map((el) => ({
        class: el.className,
        text: el.textContent.slice(0, 50),
        right: el.getBoundingClientRect().right,
      }));
    if (restore) for (const [el, size] of original) el.style.fontSize = size;
    return { width, scrollWidth, overflow };
  }, restore);
}
for (const width of [320, 390])
  test(`文字200%で3画面が横にはみ出さない ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await expect(page.getByLabel('面談前の仮説', { exact: true })).toBeVisible();
    let result = await textResize(page);
    expect(result.scrollWidth, JSON.stringify(result)).toBeLessThanOrEqual(width);
    await page.getByLabel('解決策を売り込まず').check();
    await page.getByLabel('回答を誘導せず').check();
    await page.getByRole('button', { name: '面談をはじめる', exact: true }).click();
    result = await textResize(page);
    expect(result.scrollWidth, JSON.stringify(result)).toBeLessThanOrEqual(width);
    await page.getByRole('button', { name: '面談を終了して振り返る' }).click();
    result = await textResize(page);
    expect(result.scrollWidth, JSON.stringify(result)).toBeLessThanOrEqual(width);
    await page.getByText('詳しく整理する（任意）', { exact: true }).click();
    result = await textResize(page);
    expect(result.scrollWidth, JSON.stringify(result)).toBeLessThanOrEqual(width);
  });
test('名前付きダイアログをキーボードで閉じ元の操作へ戻れる', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('面談前の仮説', { exact: true }).fill('テスト下書き');
  const open = page.getByRole('button', { name: '全記録を削除', exact: true });
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'KIKU の全記録を削除しますか？' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(open).toBeFocused();
  await expect(page.getByLabel('面談前の仮説', { exact: true })).toHaveValue('テスト下書き');
});

test('文字拡大後の質問移動でも見出しがヘッダーに隠れない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('解決策を売り込まず').check();
  await page.getByLabel('回答を誘導せず').check();
  await page.getByRole('button', { name: '面談をはじめる', exact: true }).click();
  await textResize(page, false);
  await page.getByRole('button', { name: '次の質問', exact: true }).click();
  const header = await page.locator('.sidebar').boundingBox();
  await expect
    .poll(async () => (await page.locator('.main-question').boundingBox()).y)
    .toBeGreaterThanOrEqual(header.y + header.height);
});
