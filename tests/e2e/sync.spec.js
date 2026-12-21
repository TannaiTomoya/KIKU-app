import { test, expect } from '@playwright/test';
import { createSession, emptyStore, STORAGE_KEY } from '../../lib/session.js';
import { createPracticeSession } from '../../lib/practice.js';

// Keep the ephemeral key and request headers out of test artifacts.
test.use({ trace: 'off', screenshot: 'off', video: 'off', serviceWorkers: 'block' });
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const dialog = (page) => page.getByRole('dialog', { name: '端末間の同期' });
const interview = (hypothesis) =>
  createSession({ ...emptyStore().preparation, noPitch: true, noLeading: true, hypothesis });

test('選んだ実面談だけを別端末に同期し、解除しても端末固有の記録と同期先を残す', async ({
  page,
  browser,
  baseURL,
}) => {
  const origin = new URL(baseURL).origin;
  const methods = [];
  let owner, box;
  async function intercept(route) {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname !== '/api/sync')
      return req.method() === 'GET' && !url.pathname.startsWith('/api/')
        ? route.continue()
        : route.abort();
    methods.push(req.method());
    const auth = await req.headerValue('authorization');
    if (!auth || url.search) return route.fulfill({ status: 401 });
    if (req.method() === 'POST' && !owner) {
      owner = auth;
      box = req.postDataJSON().box;
      return route.fulfill({ status: 201, json: { etag: 'rev-1' } });
    }
    if (req.method() === 'GET' && owner === auth)
      return route.fulfill({ json: { box, etag: 'rev-1' } });
    return route.fulfill({ status: 404 });
  }

  async function open(device, sessions) {
    await device.route('**/*', intercept);
    await device.addInitScript(
      ({ name, store }) => {
        if (!localStorage.getItem(name)) localStorage.setItem(name, JSON.stringify(store));
      },
      { name: STORAGE_KEY, store: { ...emptyStore(), sessions } },
    );
    await device.goto('/');
    await button(device, '端末間の同期').click();
  }

  await open(page, [interview('共有する面談'), interview('端末Aのみ'), createPracticeSession()]);
  const first = dialog(page);
  await expect(first.getByRole('checkbox')).toHaveCount(2);
  await expect(first.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await first.getByRole('checkbox', { name: /共有する面談/ }).check();
  await button(first, '同期キーを作る').click();
  const key = await first.getByLabel('同期キー', { exact: true }).inputValue();
  expect(methods).toEqual([]);
  await expect(button(first, 'このキーで同期を始める')).toBeDisabled();
  await first.getByLabel('同期キーを安全な場所に保管しました').check();
  await button(first, 'このキーで同期を始める').click();
  await expect(first.getByText(/同期対象 1件/)).toBeVisible();
  expect(methods).toEqual(['POST']);

  const context = await browser.newContext({ baseURL, serviceWorkers: 'block' });
  try {
    const other = await context.newPage();
    await open(other, [interview('端末Bのみ')]);
    const second = dialog(other);
    await button(second, 'キーで接続').click();
    // Avoid logging a fill action with the value or copying it to the OS clipboard.
    await second.getByLabel('同期キーを入力').evaluate((input, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, key);
    await button(second, 'このキーで接続する').click();
    await expect(second.getByText(/同期対象 1件/)).toBeVisible();
    await button(second, '閉じる').click();
    await other.getByRole('button', { name: /^面談の記録/ }).click();
    const rows = other.locator('.record-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: '共有する面談' })).toHaveCount(1);
    await expect(rows.filter({ hasText: '端末Bのみ' })).toHaveCount(1);

    await button(other, '端末間の同期').click();
    await button(second, 'この端末の同期を解除').click();
    await button(second, '戻る').click();
    await expect(second.getByText(/同期対象 1件/)).toBeVisible();
    await button(second, 'この端末の同期を解除').click();
    await button(second, '同期を解除する').click();
    await expect(second).toHaveCount(0);
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText('端末Bのみ');
    await expect(button(other, '端末間の同期')).toHaveText('端末間で同期');
    expect(methods.filter((method) => method !== 'GET')).toEqual(['POST']);
    expect(methods.filter((method) => method === 'GET').length).toBeGreaterThanOrEqual(2);
  } finally {
    await context.close();
  }
});
