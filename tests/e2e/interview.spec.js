import { test, expect } from '@playwright/test';
const hypothesis = '受付では営業情報の確認に時間がかかっている';
async function start(page, category = '受付職員') {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /面談をはじめる/ })).toBeDisabled();
  await page.getByRole('button', { name: new RegExp(category + '.*8テラス') }).click();
  await page.getByLabel('面談前の仮説', { exact: true }).fill(hypothesis);
  await page.getByLabel('解決策を売り込まず').check();
  await page.getByLabel('回答を誘導せず').check();
  await page.getByRole('button', { name: '面談をはじめる' }).click();
  await expect(page.locator('.main-question')).toBeVisible();
  await page.getByText('詳しく聞く（全7問）', { exact: true }).click();
  await page.getByText('詳しい質問支援（従来の7分岐）', { exact: true }).click();
}
async function review(page) {
  await page.getByRole('button', { name: '面談を終了して振り返る' }).click();
  await expect(page.getByRole('heading', { name: '聞けたことを、次の発見へ。' })).toBeVisible();
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
}

test('A/F/G：困っていない→反証記録、再読み込み、元の仮説を残して更新', async ({ page }) => {
  const requests = [];
  page.on('request', (req) => {
    if (req.method() !== 'GET') requests.push(req.url());
  });
  await start(page);
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('紙の案内があるので、困っていない');
  await page.getByRole('button', { name: '困っていない', exact: true }).click();
  await expect(page.getByRole('heading', { name: /普段はどうやって問題なく対応/ })).toBeVisible();
  await page.getByLabel('追加質問への回答メモ').fill('一覧をすぐに見せている');
  await page.getByRole('button', { name: '後で聞く', exact: true }).click();
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('次の質問のメモ');
  await page.reload();
  await expect(page.getByLabel('相手の回答メモ', { exact: true })).toHaveValue('次の質問のメモ');
  await page.getByRole('button', { name: '前へ', exact: true }).click();
  await expect(page.getByLabel('相手の回答メモ', { exact: true })).toHaveValue(
    '紙の案内があるので、困っていない',
  );
  await expect(page.getByLabel('追加質問への回答メモ')).toHaveValue('一覧をすぐに見せている');
  await review(page);
  await page.getByRole('button', { name: '仮説と矛盾する証拠', exact: true }).click();
  await page.getByLabel('仮説と矛盾する証拠', { exact: true }).fill('問題なく案内できている');
  await page.getByLabel('更新後の仮説').fill('受付側の課題は確認できなかった');
  await page.getByLabel('次に聞く一問').fill('保護者はどう店を探したか？');
  await page.reload();
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await expect(page.getByLabel('更新後の仮説')).toHaveValue('受付側の課題は確認できなかった');
  await expect(page.locator('.original-hypothesis p')).toHaveText(hypothesis);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Markdown を保存' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/KIKU-.*\.md$/);
  await page.getByRole('button', { name: '振り返りを保存して完了' }).click();
  await expect(page.locator('.status-pill')).toHaveText('振り返り済み');
  expect(requests).toEqual([]);
});
test('B/E：保護者の出来事と紹介の約束を未完了のまま記録', async ({ page }) => {
  await start(page, '保護者');
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('店が休みで困った');
  await page.getByText('保護者向けの質問例を開く', { exact: true }).click();
  await page.getByRole('button', { name: 'どのように店を探しましたか？', exact: true }).click();
  await page.getByLabel('追加質問への回答メモ').fill('地図で探した');
  await page.reload();
  await expect(page.getByLabel('追加質問への回答メモ')).toHaveValue('地図で探した');
  await page.getByRole('button', { name: /最後に紹介をお願いする/ }).click();
  await page.getByLabel('紹介の状態').selectOption('promised');
  await review(page);
  await page.getByLabel('過去に起きた出来事・日時').fill('先週日曜、店が休みだった');
  await page.getByLabel('実際にとった行動').fill('歩いて別のお店に行った');
  await page.getByLabel('かかった時間・支出').fill('20分、追加支出なし');
  await page.getByLabel('最終的な結果').fill('別の店で食べられた');
  await page.reload();
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await expect(page.getByLabel('紹介の状態')).toHaveValue('promised');
  await expect(page.getByLabel('かかった時間・支出')).toHaveValue('20分、追加支出なし');
  await expect(page.getByLabel('最終的な結果')).toHaveValue('別の店で食べられた');
});
test('C：飲食店の問題なしを判断保留で終了', async ({ page }) => {
  await start(page, '飲食店の方');
  await page.getByRole('button', { name: '困っていない', exact: true }).click();
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('営業時間の案内は問題ない');
  await review(page);
  await expect(page.getByRole('button', { name: '判断保留', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: '振り返りを保存して完了' }).click();
  await expect(page.locator('.status-pill')).toHaveText('振り返り済み');
});
test('D：回答辞退で質問を止め、途中のメモを保持', async ({ page }) => {
  await start(page);
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('途中までのメモ');
  await page.getByRole('button', { name: '回答したくない', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'ここで、面談を終えましょう。' })).toBeVisible();
  await expect(page.getByRole('button', { name: '具体的な出来事', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '困ったとき', exact: true })).toHaveCount(0);
  await expect(
    page.getByText('たとえば、最後にそうなったときのことを教えていただけますか。', {
      exact: false,
    }),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'ここで、面談を終えましょう。' })).toBeVisible();
  await page.getByRole('button', { name: 'メモを保存して振り返りへ' }).click();
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await page.getByRole('button', { name: '面談中の回答メモを確認・補足する' }).click();
  await expect(page.locator('#saved-note-0')).toHaveValue('途中までのメモ');
});
test('削除には確認があり、他アプリのデータと別ブラウザに影響しない', async ({ page, browser }) => {
  await start(page);
  await review(page);
  await page.getByRole('button', { name: '振り返りを保存して完了' }).click();
  const context = await browser.newContext();
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.locator('.record-row')).toHaveCount(0);
  await context.close();
  await page.getByRole('button', { name: /の面談を削除/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
  await expect(page.locator('.record-row')).toHaveCount(1);
  await page.evaluate(() => localStorage.setItem('another-app', 'keep'));
  await page.getByRole('button', { name: '全記録を削除', exact: true }).click();
  await page.getByRole('button', { name: '削除する', exact: true }).click();
  await expect(page.locator('.record-row')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('another-app'))).toBe('keep');
});
test('破損データでクラッシュせず、上書きしない', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kiku.interviews.v1', '{broken'));
  await page.goto('/');
  await expect(page.locator('.error-banner[role="alert"]')).toContainText('上書きしていません');
  expect(await page.evaluate(() => localStorage.getItem('kiku.interviews.v1'))).toBe('{broken');
});
test('入力をHTMLとして実行せず、モバイルで横にはみ出さない', async ({ page }) => {
  await start(page);
  await page
    .getByLabel('相手の回答メモ', { exact: true })
    .fill('<img src=x onerror="window.xss=1">');
  await review(page);
  await page.getByLabel('本人の発言', { exact: true }).fill('<script>window.xss=1</script>');
  expect(await page.evaluate(() => window.xss)).toBeUndefined();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});
test('3画面の表示とヘルプを確認する', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /いい対話は、\s*聞く準備から。/ })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('preparation.png'), fullPage: true });
  await start(page);
  await page.getByRole('button', { name: '困ったとき', exact: true }).click();
  await expect(
    page.locator('.help-list:visible').getByText('回答が抽象的なとき', { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('interview.png'), fullPage: true });
  await review(page);
  await page.screenshot({ path: testInfo.outputPath('review.png'), fullPage: true });
  expect(errors).toEqual([]);
});
test('準備下書きだけでも全削除できる', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('面談前の仮説', { exact: true }).fill('削除する下書き');
  await page.reload();
  await expect(page.getByLabel('面談前の仮説', { exact: true })).toHaveValue('削除する下書き');
  await page.getByRole('button', { name: '全記録を削除', exact: true }).click();
  await page.getByRole('button', { name: '削除する', exact: true }).click();
  await expect(page.getByLabel('面談前の仮説', { exact: true })).toHaveValue('');
  await page.reload();
  await expect(page.getByLabel('面談前の仮説', { exact: true })).toHaveValue('');
});
test('複数の面談があっても最後に開いた記録を復元する', async ({ page }) => {
  await start(page);
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('最初の面談');
  await page.getByRole('button', { name: '面談を準備', exact: true }).click();
  await page.getByLabel('面談前の仮説', { exact: true }).fill('2つ目の仮説');
  await page.getByLabel('解決策を売り込まず').check();
  await page.getByLabel('回答を誘導せず').check();
  await page.getByRole('button', { name: '面談をはじめる' }).click();
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('2つ目の面談');
  await page.getByRole('button', { name: /^面談の記録/ }).click();
  await page
    .locator('.record-row')
    .filter({ hasText: hypothesis })
    .getByRole('button', { name: '続きから' })
    .click();
  await page.reload();
  await expect(page.getByLabel('相手の回答メモ', { exact: true })).toHaveValue('最初の面談');
});

async function blockWrites(page) {
  await page.evaluate(() => {
    window.originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      throw new DOMException('test quota', 'QuotaExceededError');
    };
  });
}
test('削除の保存失敗をキャンセルしても記録を失わない', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: /^面談の記録/ }).click();
  await blockWrites(page);
  await page.getByRole('button', { name: /の面談を削除/ }).click();
  await page.getByRole('button', { name: '削除する', exact: true }).click();
  await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
  await expect(page.locator('.record-row')).toHaveCount(1);
  await page.evaluate(() => {
    Storage.prototype.setItem = window.originalSetItem;
  });
  await page.getByRole('button', { name: '面談を準備', exact: true }).click();
  await page.reload();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('kiku.interviews.v1')).sessions.length,
    ),
  ).toBe(1);
});
test('競合中も全未保存内容をコピーでき、読み込み前に破棄確認する', async ({ page, context }) => {
  await start(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByLabel('相手の回答メモ', { exact: true })).toBeVisible();
  await blockWrites(page);
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('未保存の重要メモ');
  await other.getByLabel('相手の回答メモ', { exact: true }).fill('別タブの正常保存');
  await expect(page.locator('.error-banner')).toContainText('別のタブ');
  await page.getByRole('button', { name: /^面談の記録/ }).click();
  await page.getByRole('button', { name: '画面に保持した全内容をコピー' }).click();
  await expect(page.getByLabel('Markdown 全文')).toContainText('未保存の重要メモ');
  await page.getByRole('dialog').getByLabel('閉じる', { exact: true }).click();
  await page.getByRole('button', { name: '最新データを読み込む', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('未保存内容');
  await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
  await page.getByRole('button', { name: '画面に保持した全内容をコピー' }).click();
  await expect(page.getByLabel('Markdown 全文')).toContainText('未保存の重要メモ');
  expect(await other.evaluate(() => localStorage.getItem('kiku.interviews.v1'))).toContain(
    '別タブの正常保存',
  );
  await other.close();
});
test('保存できない準備下書きもコピーで退避できる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('面談前の仮説', { exact: true })).toBeVisible();
  await blockWrites(page);
  await page.getByLabel('面談前の仮説', { exact: true }).fill('未保存の準備下書き');
  await page.getByRole('button', { name: '画面に保持した全内容をコピー' }).click();
  await expect(page.getByLabel('Markdown 全文')).toContainText('未保存の準備下書き');
});

test('問題なしの分岐後と再読み込み後も、普段の対応を聞く', async ({ page }) => {
  await start(page, '飲食店の方');
  await page.getByRole('button', { name: '困っていない', exact: true }).click();
  await expect(page.locator('.main-question')).toContainText('問題なく対応');
  await page.getByRole('button', { name: '次の質問', exact: true }).click();
  await expect(page.locator('.main-question')).toContainText('最近その方法');
  await page.reload();
  await expect(page.locator('.main-question')).toContainText('最近その方法');
});
test('質問移動後の見出しが見え、モバイルの主要操作を読める', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: '次の質問', exact: true }).click();
  const heading = page.locator('.main-question');
  await expect(heading).toBeFocused();
  await expect.poll(async () => (await heading.boundingBox()).y).toBeGreaterThanOrEqual(67);
  await expect.poll(async () => (await heading.boundingBox()).y).toBeLessThan(400);
  await page.setViewportSize({ width: 320, height: 700 });
  const branch = page.getByRole('button', { name: '抽象的な回答', exact: true });
  expect(
    await branch.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(14);
  expect((await branch.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});

test('回答後の分岐変更でも質問文を保持し、名前付きダイアログを開ける', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: /^質問6 / }).click();
  const prompt = await page.locator('.main-question').textContent();
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('相談相手は店長');
  await page.getByRole('button', { name: /^質問1 / }).click();
  await page.getByRole('button', { name: '困っていない', exact: true }).click();
  await page.getByRole('button', { name: /^質問6 / }).click();
  await expect(page.locator('.main-question')).toHaveText(prompt);
  await page.reload();
  await expect(page.locator('.main-question')).toHaveText(prompt);
  await expect(page.getByLabel('相手の回答メモ', { exact: true })).toHaveValue('相談相手は店長');
  await page.getByRole('button', { name: /^面談の記録/ }).click();
  await page.getByRole('button', { name: /の面談を削除/ }).click();
  await expect(page.getByRole('dialog', { name: 'この面談記録を削除しますか？' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('自由記述なしでテーマを選び、仮説未定の面談を保存・復元する', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '予約・利用方法', exact: true }).click();
  const first = await page.getByTestId('first-question').textContent();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('blocked');
        },
      },
    }),
  );
  await page.getByRole('button', { name: 'この質問をコピー', exact: true }).click();
  await expect(page.getByLabel('最初の質問のコピー用')).toHaveValue(first);
  await page.getByRole('button', { name: '仮説がまだ分からない', exact: true }).click();
  await page.getByLabel('解決策を売り込まず').check();
  await page.getByLabel('回答を誘導せず').check();
  await page.getByRole('button', { name: '面談をはじめる', exact: true }).click();
  await expect(page.locator('.main-question')).toHaveText(first);
  await page.reload();
  await expect(page.locator('.main-question')).toHaveText(first);
  await review(page);
  await expect(page.locator('.original-hypothesis')).toContainText('未定（本人の仮説入力なし）');
  await expect(page.locator('.original-hypothesis')).toContainText('予約・利用方法');
});

test('回答状態5択で分類し、発言空欄のまま復元・辞退できる', async ({ page }) => {
  await start(page);
  await page.getByText('詳しい質問支援（従来の7分岐）', { exact: true }).click();
  const choices = page.getByRole('group', { name: '聞き手による回答状態の分類' });
  await expect(choices.getByRole('button')).toHaveCount(5);
  for (const label of [
    '具体的な出来事がある',
    '特に困っていない',
    '予想と違う課題がある',
    '内容を確認できなかった',
  ]) {
    await choices.getByRole('button', { name: label, exact: true }).click();
    await expect(choices.getByRole('button', { name: label, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByLabel('相手の回答メモ', { exact: true })).toHaveValue('');
  }
  await page.reload();
  await expect(
    choices.getByRole('button', { name: '内容を確認できなかった', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await choices.getByRole('button', { name: '回答を断られた', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'ここで、面談を終えましょう。' })).toBeVisible();
  await expect(choices).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'ここで、面談を終えましょう。' })).toBeVisible();
});

test('問題なしの案内だけで長文なしに面談を完了できる', async ({ page }) => {
  await start(page);
  await page.getByText('詳しく聞く（全7問）', { exact: true }).click();
  await page
    .getByRole('group', { name: '聞き手による回答状態の分類' })
    .getByRole('button', { name: '特に困っていない', exact: true })
    .click();
  await page.getByRole('button', { name: 'おすすめの質問へ', exact: true }).click();
  await expect(page.locator('.main-question')).toContainText('問題なく対応');
  await page.reload();
  await expect(page.locator('.main-question')).toContainText('問題なく対応');
  await page.getByRole('button', { name: 'おすすめの質問へ', exact: true }).click();
  await expect(page.locator('.main-question')).toContainText('最終的に');
  await page.getByRole('button', { name: '保留・保存して振り返る', exact: true }).click();
  await expect(page.getByRole('heading', { name: '聞けたことを、次の発見へ。' })).toBeVisible();
});

test('振り返り初期3項目だけで完了し、詳細は折りたたんでも保持する', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: '面談を終了して振り返る' }).click();
  await expect(page.locator('textarea:visible')).toHaveCount(3);
  await expect(page.getByLabel('分かった事実', { exact: true })).toHaveValue('');
  await page.getByLabel('分かった事実', { exact: true }).fill('案内方法を確認した');
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await page.getByLabel('かかった時間・支出').fill('20分');
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await expect(page.locator('textarea:visible')).toHaveCount(3);
  await page.reload();
  await expect(page.getByLabel('分かった事実', { exact: true })).toHaveValue('案内方法を確認した');
  await expect(page.locator('textarea:visible')).toHaveCount(3);
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await expect(page.getByLabel('かかった時間・支出')).toHaveValue('20分');
  await page.getByText('詳しく整理する（任意）', { exact: true }).click();
  await page.getByRole('button', { name: '振り返りを保存して完了' }).click();
  await expect(page.locator('.status-pill')).toHaveText('振り返り済み');
});

test('架空の練習をやり直し・完了しても実記録と下書きを保持する', async ({ page }) => {
  await start(page);
  await page.getByLabel('相手の回答メモ', { exact: true }).fill('保持する実際のメモ');
  await page.getByRole('button', { name: '面談を準備', exact: true }).click();
  await page.getByLabel('面談前の仮説', { exact: true }).fill('保持する準備下書き');
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('kiku.interviews.v1')));
  await page.getByRole('button', { name: '架空の面談を練習する', exact: true }).click();
  await expect(page.locator('.practice-banner')).toContainText('架空');
  await expect(page.locator('.practice-answer')).toContainText('架空の受付職員');
  await page.reload();
  await expect(page.locator('.practice-banner')).toContainText('練習');
  await page.getByRole('button', { name: '練習を最初から（新しい練習記録）', exact: true }).click();
  await page
    .getByRole('group', { name: '聞き手による回答状態の分類' })
    .getByRole('button', { name: '具体的な出来事がある', exact: true })
    .click();
  for (let i = 0; i < 3; i++)
    await page.getByRole('button', { name: 'おすすめの質問へ', exact: true }).click();
  await page.getByRole('button', { name: '保留・保存して振り返る', exact: true }).click();
  await expect(page.locator('.practice-banner')).toContainText('練習');
  await page.getByRole('button', { name: '振り返りを保存して完了', exact: true }).click();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('kiku.interviews.v1')));
  expect(after.preparation).toEqual(before.preparation);
  expect(after.sessions.find((s) => s.id === before.sessions[0].id)).toEqual(before.sessions[0]);
  expect(after.sessions.filter((s) => s.mode === 'practice')).toHaveLength(2);
  await expect(page.locator('.record-row').filter({ hasText: '練習（架空）' })).toHaveCount(2);
  await page.getByRole('button', { name: '面談を準備', exact: true }).click();
  await expect(page.getByLabel('面談前の仮説', { exact: true })).toHaveValue('保持する準備下書き');
});
