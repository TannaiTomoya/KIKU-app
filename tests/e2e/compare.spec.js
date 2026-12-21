import { test, expect } from '@playwright/test';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const memo = (page) => page.getByLabel('相手の回答メモ', { exact: true });

async function openApp(page) {
  await page.goto('/');
  await expect(button(page, '架空の面談を練習する')).toBeEnabled();
}

async function start(page) {
  await page.getByLabel('解決策を売り込まず').check();
  await page.getByLabel('回答を誘導せず').check();
  await button(page, '面談をはじめる').click();
  await expect(memo(page)).toBeVisible();
}

test('自由に設定した一問と根拠を見比べ、確認後だけ次の面談へ引き継ぐ', async ({ page }) => {
  // CIのデスクトップWebKitでは、2回の面談準備と比較を通した操作に45秒以上かかる。
  if (test.info().project.name === 'webkit-desktop') test.setTimeout(90_000);
  const opening = '前回の搬入で、最初に何をしましたか？';
  const next = '鍵を借りたとき、誰に声をかけましたか？';
  const hypothesis = page.getByLabel('面談前の仮説', { exact: true });
  await openApp(page);
  await button(page, '自由に設定').click();
  await page.getByLabel('面談相手の役割').fill('会場の設営担当者');
  await button(page, '自由入力').click();
  await page.getByLabel('調査テーマを入力').fill('備品の搬入');
  await expect(page.getByTestId('first-question')).toContainText('備品の搬入');
  await button(page, '質問を編集').click();
  await page.getByLabel('最初の質問を編集').fill(opening);
  await button(page, '編集を終える').click();
  await hypothesis.fill('搬入自体に時間がかかる');
  await start(page);
  await expect(page.locator('.main-question')).toHaveText(opening);
  await page.getByLabel('メモの種類', { exact: true }).selectOption('quote');
  await memo(page).fill('搬入はすぐでした。鍵を待ちました。');
  await button(page, '面談を終了して振り返る').click();
  await page.getByLabel('分かった事実', { exact: true }).fill('搬入前に鍵を待った');
  await page.getByLabel('次に聞く一問', { exact: true }).fill(next);
  await page.getByLabel('今回の判断').selectOption('contradict');
  await page.getByText('根拠の回答メモを選ぶ（任意）', { exact: true }).click();
  await page.getByRole('checkbox', { name: /本人の発言.*鍵を待ちました/ }).check();
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await page.getByLabel('更新後の仮説', { exact: true }).fill('鍵の受け取りに時間がかかる');
  await button(page, '振り返りを保存して完了').click();
  await expect(page.locator('.record-row')).toContainText(next);
  await button(page, '面談を準備').click();
  await hypothesis.fill('別の下書き');
  await button(page, '面談を比較').click();
  const card = page.locator('.compare-column');
  await expect(card).toContainText('仮説と矛盾');
  await expect(card).toContainText('搬入前に鍵を待った');
  const note = card.locator('.note-item');
  await expect(note).toContainText('本人の発言');
  await expect(note).toContainText('選んだ根拠');
  await expect(note).toContainText('搬入はすぐでした。鍵を待ちました。');
  await note.locator('summary').click();
  await expect(note.getByText(opening)).toBeVisible();
  await button(page, 'この質問で準備').click();
  const dialog = page.getByRole('dialog', { name: '次の面談を準備しますか？' });
  await expect(dialog).toContainText(next);
  await button(dialog, 'キャンセル').click();
  await button(page, '面談を準備').click();
  await expect(hypothesis).toHaveValue('別の下書き');
  await page.getByRole('button', { name: /^面談の記録/ }).click();
  await button(page, 'この質問で準備').click();
  await button(dialog, '下書きに反映').click();
  await expect(page.getByTestId('first-question')).toHaveText(next);
  await page.reload();
  await expect(page.getByTestId('first-question')).toHaveText(next);
  await expect(page.getByLabel('面談相手の役割')).toHaveValue('会場の設営担当者');
  await expect(page.getByLabel('調査テーマを入力')).toHaveValue('備品の搬入');
  await expect(hypothesis).toHaveValue('鍵の受け取りに時間がかかる');
  await expect(page.getByLabel('解決策を売り込まず')).not.toBeChecked();
  await expect(page.getByLabel('回答を誘導せず')).not.toBeChecked();
  await expect(button(page, '面談をはじめる')).toBeDisabled();
  await start(page);
  await expect(page.locator('.main-question')).toHaveText(next);
  await expect(memo(page)).toHaveValue('');
});

test('記録をメモと種別で検索し、比較時は練習を除いてテーマで絞れる', async ({ page }) => {
  await openApp(page);
  await start(page);
  await memo(page).fill('受付番号はＡＢＣ１２３');
  await button(page, '面談を準備').click();
  await button(page, '社内メンバー').click();
  await button(page, '困りごと').click();
  await start(page);
  await memo(page).fill('引き継ぎに時間がかかった');
  await button(page, '面談を準備').click();
  await button(page, '架空の面談を練習する').click();
  await memo(page).fill('練習用の架空のメモ');
  await page.getByRole('button', { name: /^面談の記録/ }).click();
  const search = page.getByLabel('記録を検索');
  const rows = page.locator('.record-row');
  await expect(rows).toHaveCount(3);
  await search.fill('abc123');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('顧客・ユーザー');
  await button(page, '練習').click();
  await expect(page.getByText('条件に合う面談はありません。')).toBeVisible();
  await search.clear();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('練習（架空）');
  await button(page, '実際の面談').click();
  await expect(rows).toHaveCount(2);
  await button(page, '実際の面談を比較する').click();
  const choices = page.getByRole('checkbox');
  const cards = page.locator('.compare-column');
  await expect(choices).toHaveCount(2);
  await expect(cards).toHaveCount(2);
  await expect(page.locator('.compare-grid')).not.toContainText('練習用の架空のメモ');
  await expect(page.locator('.compare-grid')).toContainText('受付番号はＡＢＣ１２３');
  await expect(page.locator('.compare-grid')).toContainText('引き継ぎに時間がかかった');
  await page.getByLabel('テーマで絞り込む').selectOption({ label: '困りごと' });
  await expect(choices).toHaveCount(1);
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('社内メンバー');
  await button(page, '元の記録を開く').click();
  await expect(memo(page)).toHaveValue('引き継ぎに時間がかかった');
});

test('比較と検索で外部通信を行わず、別ブラウザの保存領域からは記録を見られない', async ({
  page,
  browser,
  baseURL,
}) => {
  const unexpected = [];
  const marker = 'KIKU_private_sample';
  const origin = new URL(baseURL).origin;
  await page.route('**/*', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (
      url.origin !== origin ||
      req.method() !== 'GET' ||
      ['xhr', 'fetch', 'eventsource', 'ping'].includes(req.resourceType()) ||
      req.url().includes(marker)
    ) {
      unexpected.push([req.method(), req.url()]);
      return route.abort();
    }
    return route.continue();
  });
  await openApp(page);
  await start(page);
  await memo(page).fill(marker);
  await page.getByRole('button', { name: /^面談の記録/ }).click();
  await page.getByLabel('記録を検索').fill(marker);
  await expect(page.locator('.record-row')).toHaveCount(1);
  await button(page, '面談を比較').click();
  await expect(page.locator('.compare-column')).toContainText(marker);
  const isolated = await browser.newContext({ baseURL });
  try {
    const other = await isolated.newPage();
    await openApp(other);
    await button(other, '面談を比較').click();
    await expect(
      other.getByRole('heading', { name: '実際の面談をここで比べられます' }),
    ).toBeVisible();
    await expect(other.locator('.compare-column')).toHaveCount(0);
    await expect(other.locator('body')).not.toContainText(marker);
    await expect(page.locator('.compare-column')).toContainText(marker);
  } finally {
    await isolated.close();
  }
  expect(unexpected).toEqual([]);
});
