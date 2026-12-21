import { test, expect } from '@playwright/test';
import { emptyStore } from '../../lib/session.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const key = 'kiku.interviews.v1';
test('復旧確認中に別タブが修復した面談データを、古い削除確認で消さない', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate((k) => localStorage.setItem(k, '{broken'), key);
  await page.reload();
  await button(page, '保存データを削除して再開').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const other = await context.newPage();
  await other.goto('/');
  const fresh = emptyStore();
  fresh.preparation.hypothesis = '別タブで復旧した仮説';
  await other.evaluate(({ key, fresh }) => localStorage.setItem(key, JSON.stringify(fresh)), {
    key,
    fresh,
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.error-banner')).toContainText('別のタブ');
  await button(page, '最新データを読み込む').click();
  await expect(page.getByLabel('面談前の仮説', { exact: true })).toHaveValue(
    fresh.preparation.hypothesis,
  );
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)).toEqual(fresh);
});
test('削除直前の保存内容が異なるときは、イベントが未着でも消さない', async ({ page }) => {
  await page.goto('/');
  await button(page, '全記録を削除').click();
  const next = emptyStore();
  next.preparation.hypothesis = '確認後の内容';
  await page.evaluate(({ key, next }) => localStorage.setItem(key, JSON.stringify(next)), {
    key,
    next,
  });
  await button(page, '削除する').click();
  await expect(page.locator('.error-banner')).toContainText('別のタブ');
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)).toEqual(next);
});
test('次の質問例は明示操作で使い、比較項目の選択で発言だけを表示できる', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await button(page, '練習から試す').click();
  await expect(page.locator('.practice-entry')).toBeInViewport();
  await button(page, '自由入力').click();
  const label = '販売  手続き';
  await page.getByLabel('調査テーマを入力').fill(label);
  if (isMobile) {
    await button(page, '最初の質問を見る').click();
    await expect(page.locator('.first-question')).toBeInViewport();
  }
  await page.getByLabel('解決策を売り込まず').check();
  await page.getByLabel('回答を誘導せず').check();
  await button(page, '面談をはじめる').click();
  const kind = page.getByLabel('メモの種類', { exact: true });
  const note = page.getByLabel('相手の回答メモ', { exact: true });
  await kind.selectOption('inference');
  await note.fill('意外だったのかもしれない');
  await button(page, '次の質問').click();
  await kind.selectOption('quote');
  await note.fill('昨日、注文しました');
  await button(page, '面談を終了して振り返る').click();
  await page.getByText('次の質問に迷ったら').click();
  await expect(page.getByLabel('次に聞く一問', { exact: true })).toHaveValue('');
  await page.getByRole('button', { name: /例外を探す/ }).click();
  await expect(page.getByLabel('次に聞く一問', { exact: true })).toHaveValue(/いつもと違う方法/);
  await button(page, '振り返りを保存して完了').click();
  await button(page, '面談を比較').click();
  await page.getByLabel('テーマで絞り込む').selectOption({ value: label });
  const card = page.locator('.compare-column');
  await expect(card).toContainText('意外だったのかもしれない');
  await button(page, '本人の発言').click();
  await expect(card).toContainText('昨日、注文しました');
  await expect(card).not.toContainText('意外だったのかもしれない');
  await button(page, '次の一問').click();
  await expect(card).toContainText('いつもと違う方法');
  await expect(card).not.toContainText('昨日、注文しました');
});
