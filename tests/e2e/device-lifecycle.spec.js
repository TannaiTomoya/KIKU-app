import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
async function practice(page) {
  await page.goto('/');
  await page.getByRole('button', { name: '架空の面談を練習する', exact: true }).click();
  await expect(page.locator('.practice-banner')).toContainText('架空');
}
test('縦横切替・キーボード相当の狭い画面・再読み込みで日本語メモを保持', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await practice(page);
  const memo = '案内の確認をしました。\n親子連れ／営業時間：10時〜18時\n日本語のテスト記録🍀';
  await page.getByLabel('相手の回答メモ', { exact: true }).fill(memo);
  await page.setViewportSize({ width: 390, height: 330 });
  await page
    .getByRole('group', { name: '聞き手による回答状態の分類' })
    .getByRole('button', { name: '内容を確認できなかった', exact: true })
    .click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByLabel('相手の回答メモ', { exact: true })).toHaveValue(memo);
  await page.reload();
  await expect(page.getByLabel('相手の回答メモ', { exact: true })).toHaveValue(memo);
  await expect(
    page.getByRole('button', { name: '内容を確認できなかった', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});
test('15分経過を模擬しても記録を保持し、面談終了後の経過時間を固定', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-07T01:00:00Z') });
  await practice(page);
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('15分経過前の保存メモ');
  await page.clock.fastForward(15 * 60 * 1000);
  await expect(page.locator('.timer')).toContainText('そろそろ締めくくりましょう');
  await expect(page.locator('.timer strong')).toHaveText('15:00');
  await page.getByRole('button', { name: '面談を終了して振り返る' }).click();
  const ended = await page.evaluate(
    () => JSON.parse(localStorage.getItem('kiku.interviews.v1')).sessions[0].endedAt,
  );
  await page.clock.fastForward(5 * 60 * 1000);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('kiku.interviews.v1')).sessions[0].endedAt,
    ),
  ).toBe(ended);
  await page.reload();
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await page.getByRole('button', { name: '面談中の回答メモを確認・補足する' }).click();
  await expect(page.locator('#saved-note-0')).toHaveValue('15分経過前の保存メモ');
});
test('実際にダウンロードしたMarkdownの日本語と練習表示を確認', async ({ page }) => {
  await practice(page);
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('出力の日本語確認🍀');
  await page.getByRole('button', { name: '面談を終了して振り返る' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Markdown を保存', exact: true }).click();
  const download = await pending;
  const file = await download.path();
  expect(file).toBeTruthy();
  const text = await readFile(file, 'utf8');
  expect(text).toContain('出力の日本語確認🍀');
  expect(text).toContain('練習記録（架空');
});
