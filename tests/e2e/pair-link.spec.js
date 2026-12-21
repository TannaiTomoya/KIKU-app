import { randomBytes } from 'node:crypto';
import { test, expect } from '@playwright/test';
import jsQR from 'jsqr';
import { createSession, emptyStore, STORAGE_KEY } from '../../lib/session.js';

// Only the server is mocked. Neither the pairing link nor a QR image should
// reach the reporter, artifacts, disk, or an external endpoint.
test.use({ trace: 'off', screenshot: 'off', video: 'off', serviceWorkers: 'block' });
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const panel = (page) => page.getByRole('dialog', { name: '端末間の同期' });
const canonical = (value, length) =>
  typeof value === 'string' &&
  value.length === length &&
  Buffer.from(value, 'base64url').toString('base64url') === value;

function mockAPI(baseURL) {
  const { origin } = new URL(baseURL);
  const vaults = new Map();
  const issued = new Map();
  async function install(page, hypothesis) {
    const data = emptyStore();
    data.sessions = [
      createSession({ ...data.preparation, noPitch: true, noLeading: true, hypothesis }),
    ];
    await page.addInitScript(
      ([host, name, initial]) => {
        if (location.origin === host && !localStorage.getItem(name))
          localStorage.setItem(name, JSON.stringify(initial));
      },
      [origin, STORAGE_KEY, data],
    );
    const calls = [];
    await page.route('**/*', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const method = req.method();
      if (url.origin !== origin || url.href.includes('K2.')) return route.abort();
      if (!url.pathname.startsWith('/api/'))
        return method === 'GET' ? route.continue() : route.abort();
      const known = ['/api/pair', '/api/sync'].includes(url.pathname);
      calls.push(method + ' ' + (known ? url.pathname : 'unknown'));
      const respond = (status, json = {}) => route.fulfill({ status, json });
      const token = /^Bearer ([\w-]+)$/.exec(await req.headerValue('authorization'))?.[1];
      if (!canonical(token, 43) || url.search || req.postData()?.includes('K2.'))
        return respond(401);
      const body = req.postDataJSON();
      if (url.pathname === '/api/sync') {
        if (method === 'POST' && !vaults.has(token)) {
          vaults.set(token, body.box);
          return respond(201, { etag: 'v1' });
        }
        if (method === 'GET' && vaults.has(token))
          return respond(200, { etag: 'v1', box: vaults.get(token) });
        return respond(404);
      }
      if (url.pathname !== '/api/pair') return respond(404);
      if (method === 'POST' && vaults.has(token)) {
        const { ticket, box } = body;
        if (!canonical(ticket, 43) || ticket === token || !canonical(box, 99)) return respond(400);
        const id = randomBytes(16).toString('base64url');
        const expiresAt = Date.now() + 120000;
        issued.set(id, { owner: token, ticket, box, expiresAt });
        return respond(201, { id, expiresAt });
      }
      const pair = issued.get(body.id);
      if (!pair || pair.expiresAt <= Date.now()) return respond(404);
      if (method === 'DELETE' && token === pair.owner) {
        issued.delete(body.id);
        return respond(200, { cancelled: true });
      }
      if (method !== 'PUT' || token !== pair.ticket) return respond(404);
      issued.delete(body.id);
      // The app must strip the temporary URL even before the exchange finishes.
      if (!(await page.evaluate(() => !location.hash && !location.search))) return respond(400);
      return respond(200, { box: pair.box });
    });
    return calls;
  }
  return { origin, install, pending: () => issued.size };
}

async function enroll(page) {
  await page.goto('/');
  await button(page, '端末間の同期').click();
  await panel(page).getByRole('checkbox', { name: /面談/ }).check();
  await button(page, '同期キーを作る').click();
  await panel(page).getByLabel('同期キーを安全な場所に保管しました').check();
  await button(page, 'このキーで同期を始める').click();
  await expect(panel(page).getByText(/同期対象 1件/)).toBeVisible();
}

async function issue(pc, api) {
  await pc.bringToFront();
  await api.install(pc, 'PCの面談');
  await enroll(pc);
  await button(pc, '標準カメラ用QRコードを表示').click();
  const canvas = panel(pc).locator('canvas[aria-label="標準カメラ用QRコード"]');
  await expect(canvas).toBeVisible();
  let link;
  await expect
    .poll(async () => {
      const { pixels, width, height } = await canvas.evaluate((el) => {
        const { width, height } = el;
        const pixels = el.getContext('2d').getImageData(0, 0, width, height).data;
        return { pixels, width, height };
      });
      link = jsQR(pixels, width, height)?.data;
      return !!link;
    })
    .toBe(true);
  const prefix = api.origin + '/#pair=';
  expect(link?.startsWith(prefix)).toBe(true);
  const [id, seed, extra] = link.slice(prefix.length).split('.');
  expect(canonical(id, 22) && canonical(seed, 43) && extra === undefined).toBe(true);
  return link;
}

async function openLink(phone, link) {
  // Navigate from a blank page, without logging a page.goto step containing the link.
  await phone.bringToFront();
  await phone.evaluate((href) => location.assign(href), link);
  await expect(panel(phone)).toBeVisible({ timeout: 15000 });
  expect(await phone.evaluate(() => !location.hash && !location.search)).toBe(true);
}

test('標準カメラのリンクを直接開くと1回だけ接続し、端末内の面談を送らない', async ({
  page,
  browser,
  baseURL,
}) => {
  const api = mockAPI(baseURL);
  const pc = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  const replay = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  try {
    const link = await issue(pc, api);
    const calls = await api.install(page, 'スマホだけの面談');
    await openLink(page, link);
    await expect(panel(page).getByText('QRコードで接続しました。')).toBeVisible();
    const correct = await page.evaluate((name) => {
      const { sessions, sync } = JSON.parse(localStorage.getItem(name));
      const shared = sessions.find((s) => s.originalHypothesis === 'PCの面談');
      return (
        sync?.ids.length === 1 &&
        sync.ids[0] === shared?.id &&
        sessions.some((s) => s.originalHypothesis === 'スマホだけの面談')
      );
    }, STORAGE_KEY);
    expect(correct).toBe(true);
    expect(calls).toEqual(['PUT /api/pair', 'GET /api/sync']);

    const again = await api.install(replay, '別端末の面談');
    await openLink(replay, link);
    await expect(panel(replay).getByRole('alert')).toContainText('QRコード');
    expect(again).toEqual(['PUT /api/pair']);
    expect(
      await replay.evaluate((name) => !JSON.parse(localStorage.getItem(name)).sync, STORAGE_KEY),
    ).toBe(true);
  } finally {
    await replay.close();
    await pc.close();
  }
});

test('別キーで接続済みの端末で開いても引き換えず、同期先と面談を保持する', async ({
  page,
  browser,
  baseURL,
}) => {
  const api = mockAPI(baseURL);
  const calls = await api.install(page, '接続済みスマホの面談');
  await enroll(page);
  const key = () =>
    page.evaluate((name) => JSON.parse(localStorage.getItem(name)).sync?.key, STORAGE_KEY);
  const previous = await key();
  await page.goto('about:blank');
  const pc = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  try {
    const link = await issue(pc, api);
    await openLink(page, link);
    await expect(panel(page).getByRole('alert')).toContainText('現在の接続先を維持');
    expect(!!previous && previous === (await key())).toBe(true);
    expect(calls.filter((c) => c !== 'GET /api/sync')).toEqual(['POST /api/sync']);
    await expect(panel(page).getByText(/同期対象 1件/)).toBeVisible();
    await button(panel(page), '閉じる').click();
    await page.getByRole('button', { name: /^面談の記録/ }).click();
    await expect(page.locator('.record-row')).toHaveCount(1);
    await expect(page.locator('.record-row')).toContainText('接続済みスマホの面談');
  } finally {
    await pc.close();
  }
});

test('PCで未使用のQRコードを閉じると取消を送り、あとから開いても接続できない', async ({
  page,
  browser,
  baseURL,
}) => {
  const api = mockAPI(baseURL);
  const pc = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  try {
    const link = await issue(pc, api);
    expect(api.pending()).toBe(1);
    await button(panel(pc), 'QRコードを閉じる').click();
    await expect.poll(api.pending).toBe(0);
    const calls = await api.install(page, 'スマホだけの面談');
    await openLink(page, link);
    await expect(panel(page).getByRole('alert')).toContainText('QRコード');
    expect(calls).toEqual(['PUT /api/pair']);
    expect(
      await page.evaluate((name) => !JSON.parse(localStorage.getItem(name)).sync, STORAGE_KEY),
    ).toBe(true);
  } finally {
    await pc.close();
  }
});

test('発行失敗後の再試行中は期限切れ表示や二重の発行ボタンを出さない', async ({
  page,
  baseURL,
}) => {
  const api = mockAPI(baseURL);
  await api.install(page, 'PCの面談');
  await enroll(page);
  let attempts = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/api/pair', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    if (++attempts === 1) return route.fulfill({ status: 503, json: {} });
    await gate;
    return route.fallback();
  });
  try {
    await button(page, '標準カメラ用QRコードを表示').click();
    const retry = button(page, '新しいQRコードを表示');
    await retry.click();
    await expect.poll(() => attempts).toBe(2);
    await expect(retry).toHaveCount(0, { timeout: 1500 });
    await expect(panel(page).getByRole('alert')).toHaveCount(0);
    release();
    await expect(panel(page).locator('canvas[aria-label="標準カメラ用QRコード"]')).toBeVisible();
    await button(page, 'QRコードを閉じる').click();
    await expect.poll(api.pending).toBe(0);
  } finally {
    release();
  }
});

test('起動中の画面からリンクを開いても、別の接続用に選択した面談を引き継がない', async ({
  page,
  browser,
  baseURL,
}) => {
  const api = mockAPI(baseURL);
  const pc = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  try {
    const link = await issue(pc, api);
    const calls = await api.install(page, '端末だけの面談');
    await page.bringToFront();
    await page.goto('/');
    await button(page, '端末間の同期').click();
    await panel(page)
      .getByRole('checkbox', { name: /端末だけの面談/ })
      .check();
    await page.evaluate((href) => location.assign(href), link);
    await expect(panel(page).getByText('QRコードで接続しました。')).toBeVisible();
    await expect(panel(page).getByRole('checkbox', { name: /端末だけの面談/ })).not.toBeChecked({
      timeout: 1500,
    });
    expect(calls).toEqual(['PUT /api/pair', 'GET /api/sync']);
  } finally {
    await pc.close();
  }
});
