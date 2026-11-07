import { chromium, webkit, firefox } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const url = process.env.KIKU_TEST_URL || 'http://127.0.0.1:3100';
const output = process.env.KIKU_AUDIT_OUTPUT || 'docs/compatibility/current-exploratory.json';
const results = {
  url,
  note: '隔離ブラウザ・架空データ。文字200%はCSSによる模擬拡大で、実機の文字設定やIMEの代替ではない。',
  layouts: [],
  findings: [],
};
async function start(page) {
  await page.getByLabel('面談前の仮説', { exact: true }).fill('互換性検証用の架空仮説');
  await page.getByLabel('解決策を売り込まず').check();
  await page.getByLabel('回答を誘導せず').check();
  await page.getByRole('button', { name: '面談をはじめる', exact: true }).click();
  await page.locator('.main-question').waitFor();
}
async function inspect(page, engine, size, screen, textScale = 1) {
  const measured = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const all = [...document.querySelectorAll('main *')];
    const overflow = all
      .filter((e) => {
        const b = e.getBoundingClientRect();
        return b.width && b.height && (b.right > vw + 1 || b.left < -1);
      })
      .slice(0, 15)
      .map((e) => ({
        tag: e.tagName,
        class: e.className,
        text: e.textContent.trim().slice(0, 60),
        right: e.getBoundingClientRect().right,
      }));
    return {
      viewport: { width: innerWidth, height: innerHeight },
      scrollWidth: document.documentElement.scrollWidth,
      overflow,
    };
  });
  results.layouts.push({ engine, size, screen, textScale, ...measured });
}
for (const [engine, launcher] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await launcher.launch();
  try {
    for (const [width, height] of [
      [320, 700],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1440, 900],
    ]) {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      await page.goto(url);
      await page.getByLabel('面談前の仮説', { exact: true }).waitFor();
      const size = `${width}x${height}`;
      await inspect(page, engine, size, 'preparation');
      await start(page);
      await inspect(page, engine, size, 'interview');
      await page.getByRole('button', { name: '面談を終了して振り返る' }).click();
      await page.getByLabel('分かった事実', { exact: true }).waitFor();
      await inspect(page, engine, size, 'review');
      if (width === 390) {
        await page.evaluate(() => {
          const styles = [...document.querySelectorAll('body *')].map((e) => [
            e,
            parseFloat(getComputedStyle(e).fontSize),
          ]);
          for (const [e, size] of styles) e.style.fontSize = `${size * 2}px`;
        });
        await inspect(page, engine, size, 'review', 2);
      }
      await context.close();
    }
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(url);
    await start(page);
    await page.getByText('詳しく聞く（全7問）', { exact: true }).click();
    await page.getByRole('button', { name: /^質問6 / }).click();
    const before = await page.locator('.main-question').textContent();
    await page
      .getByLabel('相手の回答メモ', { exact: true })
      .fill('相談相手は店長でした（架空データ）');
    await page.getByRole('button', { name: /^質問1 / }).click();
    await page
      .getByRole('group', { name: '聞き手による回答状態の分類' })
      .getByRole('button', { name: '特に困っていない', exact: true })
      .click();
    await page.getByRole('button', { name: /^質問6 / }).click();
    results.findings.push({
      engine,
      type: 'answered-question-rewritten',
      before,
      after: await page.locator('.main-question').textContent(),
      answer: await page.getByLabel('相手の回答メモ', { exact: true }).inputValue(),
    });
    await page.getByRole('button', { name: /^面談の記録/ }).click();
    await page.getByRole('button', { name: /の面談を削除/ }).click();
    results.findings.push({
      engine,
      type: 'dialog-name',
      snapshot: await page.getByRole('dialog').ariaSnapshot(),
      labelledBy: await page.getByRole('dialog').getAttribute('aria-labelledby'),
      label: await page.getByRole('dialog').getAttribute('aria-label'),
    });
    await context.close();
  } finally {
    await browser.close();
  }
}
await mkdir('docs/compatibility', { recursive: true });
await writeFile(output, JSON.stringify(results, null, 2) + '\n');
console.log(
  JSON.stringify(
    {
      output,
      layouts: results.layouts.length,
      overflowing: results.layouts
        .filter((r) => r.scrollWidth > r.viewport.width)
        .map(({ engine, size, screen, textScale, scrollWidth }) => ({
          engine,
          size,
          screen,
          textScale,
          scrollWidth,
        })),
      findings: results.findings,
    },
    null,
    2,
  ),
);
