import { test, expect } from '@playwright/test';

const route = '/demo/8terrace';
const title = '電話の道案内を、同じ地図で確かめる（試作）';

const isMobile = (page) => page.viewportSize().width <= 680;

async function pick(page, name) {
  const staffTab = page.getByRole('tab', { name: '受付の画面' });
  if (await staffTab.isVisible()) await staffTab.click();
  await page.getByRole('button', { name }).click();
}

async function chooseAbility(page, label) {
  const button = page.getByRole('button', { name: label, exact: true });
  if (!(await button.isVisible()))
    await page.getByText('電話の相手は、どんな状態ですか？', { exact: true }).click();
  await button.click();
}

function currentStep(page) {
  return page.getByRole('region', { name: '使い方' }).locator('li[aria-current="step"]');
}

test('共同道案内：最初は未選択、目印を押すと来館者の画面に同じ場所が出て、ステップが進む', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(route);
  await expect(page).toHaveTitle(title);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.getByText(/CONCEPT DEMO|Mock/)).toHaveCount(0);
  const usage = page.getByRole('region', { name: '使い方' });
  await expect(usage.getByText(/来館者のスマホにも同じ場所が出ます/)).toBeVisible();
  await expect(usage.getByRole('listitem')).toHaveText([
    '下の目印を1つ押す',
    '来館者の画面に、同じ場所が出るのを見る',
    '「これがあったら助かるか」を一言教えてください',
  ]);
  await expect(currentStep(page)).toHaveText('下の目印を1つ押す');

  const staff = page.getByRole('region', { name: '受付の画面' });
  await expect(staff.getByText('まず、目印を1つ押してください')).toBeVisible();
  await expect(staff.locator('button[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByText('閲覧専用プレビュー')).toHaveCount(0);

  const staffMap = page.getByRole('figure', { name: '受付側の地図', includeHidden: true });
  const visitorMap = page.getByRole('figure', { name: '来館者側の地図', includeHidden: true });
  const visitor = page.getByRole('region', { name: '来館者の画面' });
  await expect(visitorMap.getByText('受付が場所を選ぶと、ここに表示されます')).toHaveCount(1);

  for (const [label, short] of [
    ['道の駅 石神の丘付近', '道の駅 石神の丘'],
    ['国道4号線付近', '国道4号線'],
    ['沼宮内方面', '沼宮内方面'],
  ]) {
    await pick(page, label);
    await expect(page.getByRole('button', { name: label, includeHidden: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText('来館者の画面にも表示されました')).toBeVisible();
    await expect(currentStep(page)).toHaveText('来館者の画面に、同じ場所が出るのを見る');
    await expect(visitor.getByRole('heading', { name: label })).toBeVisible();
    await expect(visitor.getByText('受付が指している場所')).toBeVisible();
    if (isMobile(page)) {
      await expect(page.getByRole('tab', { name: '来館者の画面' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(staff).toBeHidden();
    } else {
      await expect(staff).toBeVisible();
      await expect(page.getByRole('tablist')).toBeHidden();
    }
    await expect(visitorMap.getByText('受付が場所を選ぶと、ここに表示されます')).toHaveCount(0);
    for (const map of [staffMap, visitorMap]) {
      await expect(map.locator('[data-selected="true"]')).toHaveCount(1);
      await expect(map.locator('[data-selected="true"]')).toContainText(short);
    }
    await expect(
      page.getByText(`「今お話ししている場所は、${label}で合っていますか？」`),
    ).toBeAttached();
  }

  await expect(visitorMap.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible();
  await expect(visitorMap.getByText('8テラス', { exact: true })).toBeVisible();
  await expect
    .poll(() =>
      visitorMap
        .locator('img')
        .evaluateAll((imgs) => imgs.length > 0 && imgs.every((img) => img.naturalWidth > 0)),
    )
    .toBe(true);

  await pick(page, '現在地が分からない');
  await expect(visitor.getByRole('heading', { name: '現在地が分からない' })).toBeVisible();
  for (const map of [staffMap, visitorMap])
    await expect(map.locator('[data-selected="true"]')).toHaveCount(0);
  await expect(visitorMap.getByText('受付が場所を選ぶと、ここに表示されます')).toBeVisible();
  await expect(
    page.getByText('「安全な場所に停車されていますか？ 近くに見える建物や案内標識はありますか？」'),
  ).toBeAttached();
  await expect(visitor.getByRole('button')).toHaveCount(0);
  await expect(visitor.getByText('運転中は画面を見ないでください。')).toBeVisible();

  await page.getByRole('button', { name: '感想を伝える' }).click();
  await expect(currentStep(page)).toHaveText('「これがあったら助かるか」を一言教えてください');

  const about = page.getByText(/実際の別端末とはまだつながっていません/);
  await expect(about).toBeHidden();
  await page.getByText('このデモについて', { exact: true }).click();
  await expect(about).toBeVisible();
  await expect(page.getByText(/実際の道路案内には使わないでください/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('共同道案内：相手の状態を下の折りたたみで切り替え、電話案内に切り替えても目印を保つ', async ({
  page,
}) => {
  await page.goto(route);
  await expect(page.getByRole('button', { name: 'URLを開くことが難しい' })).toBeHidden();
  await pick(page, '道の駅 石神の丘付近');
  for (const label of ['URLを開くことが難しい', '操作できるか分からない']) {
    await chooseAbility(page, label);
    await expect(page.getByText('来館者の画面が電話案内モードになりました。')).toBeVisible();
    await expect(page.getByRole('region', { name: '来館者の画面', exact: true })).toHaveCount(0);
    const phone = page.getByRole('region', { name: '受付職員の電話案内補助' });
    await expect(phone.getByText('道の駅 石神の丘付近', { exact: true })).toBeVisible();
    await expect(phone.getByText('安全な場所に停車しているか確認する。')).toBeVisible();
  }
  await pick(page, '現在地が分からない');
  await expect(
    page
      .getByRole('region', { name: '受付職員の電話案内補助' })
      .getByText('現在地が分からない', { exact: true }),
  ).toBeVisible();
  await pick(page, '国道4号線付近');
  await chooseAbility(page, '地図を見ることはできる');
  await expect(page.getByText('来館者の画面が電話案内モードになりました。')).toHaveCount(0);
  await expect(
    page
      .getByRole('region', { name: '来館者の画面' })
      .getByRole('heading', { name: '国道4号線付近' }),
  ).toBeVisible();
});

test('共同道案内：質問は過去の事実が先、メモ欄は最初から開き、保存・外部通信・別タブ同期しない', async ({
  page,
  context,
  baseURL,
}) => {
  const external = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL).origin) external.push(request.url());
  });
  await page.goto('/');
  await page.getByLabel('面談前の仮説', { exact: true }).fill('Mockに影響されない既存の下書き');
  const before = await page.evaluate(() => ({
    local: { ...localStorage },
    session: { ...sessionStorage },
  }));
  await page.goto(route);
  await page.waitForLoadState('networkidle');
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));

  const feedback = page.getByRole('region', { name: '一言教えてください' });
  await expect(feedback.getByRole('listitem')).toHaveText([
    '最近、電話で道を聞かれたのはいつですか？ その方はどこで迷っていましたか？',
    'この画面では足りない情報は何ですか？',
  ]);
  const field = page.getByLabel('回答メモ', { exact: true });
  await expect(field).toBeVisible();
  await expect(feedback.getByRole('textbox')).toHaveCount(1);
  await expect(feedback.getByText('保存されません。')).toBeVisible();
  await expect(field).not.toHaveAttribute('required');

  await pick(page, '道の駅 石神の丘付近');
  const memo =
    '相手：先週、道の駅の近くで迷った方から電話\nこちらの解釈：目印の追加が必要かもしれない（未確認）';
  await field.fill(memo);
  await expect(field).toHaveValue(memo);
  await expect(currentStep(page)).toHaveText('「これがあったら助かるか」を一言教えてください');
  await chooseAbility(page, '操作できるか分からない');
  await expect(field).toHaveValue(memo);
  expect(
    await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } })),
  ).toEqual(before);
  expect(requests).toEqual([]);
  expect(external).toEqual([]);

  const other = await context.newPage();
  await other.goto(route);
  await expect(other.locator('#visitor-panel h3')).toHaveText('まだ選ばれていません');
  await other.close();
  await page.reload();
  await expect(page.locator('#visitor-panel h3')).toHaveText('まだ選ばれていません');
  await expect(page.getByLabel('回答メモ')).toHaveValue('');
  await page.goto('/');
  await expect(page.getByLabel('面談前の仮説', { exact: true })).toHaveValue(
    'Mockに影響されない既存の下書き',
  );
});

test('共同道案内：PCは左右並び、スマートフォンはタブ切り替えで、はみ出さず44px以上', async ({
  page,
}, testInfo) => {
  await page.goto(route);
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await pick(page, '道の駅 石神の丘付近');
    const staff = page.getByRole('region', { name: '受付の画面', exact: true });
    const visitor = page.getByRole('region', { name: '来館者の画面', exact: true });
    if (width <= 680) {
      await expect(page.getByRole('tablist')).toBeVisible();
      await expect(visitor).toBeVisible();
      await expect(staff).toBeHidden();
      await page.getByRole('tab', { name: '受付の画面' }).click();
      await expect(staff).toBeVisible();
      await expect(visitor).toBeHidden();
      await page.getByRole('tab', { name: '来館者の画面' }).click();
      await expect(visitor).toBeVisible();
    } else {
      await expect(page.getByRole('tablist')).toBeHidden();
      const left = await staff.boundingBox();
      const right = await visitor.boundingBox();
      expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
    }
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    for (const control of [
      ...(await page.getByRole('button').all()),
      ...(await page.getByRole('tab').all()),
    ]) {
      // Firefox can report a 44px CSS box as 43.99998474121094px.
      const height = (await control.boundingBox()).height;
      expect(Math.round(height * 100) / 100).toBeGreaterThanOrEqual(44);
    }
    if (width === 1280 || width === 390)
      await page.screenshot({ path: testInfo.outputPath(`8terrace-${width}.png`), fullPage: true });
    await chooseAbility(page, 'URLを開くことが難しい');
    await page
      .getByLabel('回答メモ')
      .fill('長い日本語でも読みやすく入力できるかを確認します。'.repeat(10));
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    await chooseAbility(page, '地図を見ることはできる');
  }
});

test('共同道案内：キーボードだけで目印の選択と電話案内への切り替えができる', async ({ page }) => {
  await page.goto(route + '/');
  const landmark = page.getByRole('button', { name: '国道4号線付近', includeHidden: true });
  await landmark.focus();
  await page.keyboard.press('Space');
  await expect(landmark).toHaveAttribute('aria-pressed', 'true');
  if (isMobile(page)) {
    const visitorTab = page.getByRole('tab', { name: '来館者の画面' });
    await expect(visitorTab).toBeFocused();
    await expect(visitorTab).toHaveAttribute('aria-selected', 'true');
  } else {
    await expect(landmark).toBeFocused();
  }
  const summary = page.getByText('電話の相手は、どんな状態ですか？', { exact: true });
  await summary.focus();
  await page.keyboard.press('Enter');
  const phone = page.getByRole('button', { name: 'URLを開くことが難しい' });
  await phone.focus();
  await page.keyboard.press('Enter');
  await expect(phone).toBeFocused();
  await expect(page.getByText('来館者の画面が電話案内モードになりました。')).toBeVisible();
});
