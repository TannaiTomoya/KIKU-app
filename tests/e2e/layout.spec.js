import { test, expect } from '@playwright/test';
import { createSession, emptyStore, goToReview, STORAGE_KEY } from '../../lib/session.js';

function example(index, quote, facts, nextQuestion) {
  const date = '2026-12-1' + index + 'T02:00:00.000Z';
  const start = createSession(
    {
      ...emptyStore().preparation,
      topic: 'usage',
      noPitch: true,
      noLeading: true,
      hypothesis: '予約フォームの入力項目が多く、途中で電話に切り替えている。',
    },
    date,
  );
  const s = goToReview(start, date);
  s.status = 'completed';
  s.questions[0].note = quote;
  s.questions[0].noteKind = 'quote';
  s.questions[0].answerPrompt = s.questions[0].text;
  s.evidenceKeys = ['original:0'];
  s.review.facts = facts;
  s.review.nextQuestion = nextQuestion;
  s.hypothesisDecision = index === 2 ? 'newIssue' : 'pending';
  return s;
}

test('実面談の比較は最大3件で、表示幅を変えても横にあふれない', async ({ page }, info) => {
  const store = emptyStore();
  store.sessions = [
    example(
      2,
      '子ども用の椅子があるか電話で聞きました。フォームは開いていません。',
      'フォームを開く前に、設備について問い合わせた。',
      '電話をかける前に何を調べましたか？',
    ),
    example(
      1,
      '入力中に電車を降りる時間になって、あとで電話しました。',
      '移動中に予約フォームを開き、後で電話した。',
      '電話をかけたときは、どこにいましたか？',
    ),
    example(0, 'お店に連絡しました。', '', ''),
    example(3, '長い文字列の確認' + 'X'.repeat(140), '', ''),
  ];
  await page.goto('/');
  await page.evaluate(({ key, store }) => localStorage.setItem(key, JSON.stringify(store)), {
    key: STORAGE_KEY,
    store,
  });
  await page.reload();
  await expect(page.getByRole('button', { name: '架空の面談を練習する' })).toBeEnabled();
  await page.getByRole('button', { name: '面談を比較', exact: true }).click();
  const checks = page.locator('.compare-options input');
  const cards = page.locator('.compare-column');
  await expect(cards).toHaveCount(2);
  await page.getByRole('button', { name: '選んだ根拠', exact: true }).click();
  await expect(cards.first()).toContainText('子ども用の椅子');
  await page.screenshot({ path: info.outputPath('comparison.png'), fullPage: true, scale: 'css' });
  await checks.nth(3).check();
  await expect(checks.nth(2)).toBeDisabled();
  await expect(cards).toHaveCount(3);
  await page.getByRole('button', { name: 'すべての項目', exact: true }).click();
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await checks.first().uncheck();
  await expect(checks.nth(2)).toBeEnabled();
});
