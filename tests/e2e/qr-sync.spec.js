import { test, expect } from '@playwright/test';
import { createSession, emptyStore, STORAGE_KEY } from '../../lib/session.js';

// Keep the QR image, credentials and sync traffic out of Playwright artifacts.
test.use({ trace: 'off', screenshot: 'off', video: 'off', serviceWorkers: 'block' });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const panel = (page) => page.getByRole('dialog', { name: '端末間の同期' });

function mockVault(baseURL) {
  const origin = new URL(baseURL).origin;
  const methods = [];
  let owner, box;
  async function intercept(route) {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin || url.href.includes('K2.')) return route.abort();
    if (url.pathname !== '/api/sync')
      return req.method() === 'GET' && !url.pathname.startsWith('/api/')
        ? route.continue()
        : route.abort();
    methods.push(req.method());
    const auth = await req.headerValue('authorization');
    if (!auth || auth.includes('K2.') || url.search) return route.fulfill({ status: 401 });
    if (req.method() === 'POST' && !owner) {
      owner = auth;
      box = req.postDataJSON().box;
      return route.fulfill({ status: 201, json: { etag: 'v1' } });
    }
    if (req.method() === 'GET' && owner === auth)
      return route.fulfill({ json: { etag: 'v1', box } });
    return route.fulfill({ status: 404 });
  }
  return { methods, intercept };
}

async function openSync(page, vault, hypothesis) {
  await page.route('**/*', vault.intercept);
  const data = emptyStore();
  data.sessions = [
    createSession({ ...data.preparation, noPitch: true, noLeading: true, hypothesis }),
  ];
  await page.addInitScript(
    ([name, initial]) => {
      if (!localStorage.getItem(name)) localStorage.setItem(name, JSON.stringify(initial));
    },
    [STORAGE_KEY, data],
  );
  await page.goto('/');
  await button(page, '端末間の同期').click();
}

// Model only the camera hardware. The real scanner still extracts pixels and
// decodes the QR generated on the other device, including in headless WebKit.
async function camera(page, mode) {
  await page.addInitScript((mode) => {
    const state = (window.cameraTest = { opened: 0, stopped: false, frames: 0 });
    const frame = document.createElement('canvas');
    frame.width = frame.height = 480;
    const ctx = frame.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 480, 480);
    state.setFrame = async (png) => {
      const image = new Image();
      image.src = png;
      await image.decode();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, 48, 48, 384, 384);
    };
    const track = new EventTarget();
    track.stop = () => {
      state.stopped = true;
    };
    const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        async getUserMedia() {
          state.opened++;
          if (mode === 'denied') throw new DOMException('Permission denied', 'NotAllowedError');
          return stream;
        },
      },
    });
    Object.defineProperties(HTMLVideoElement.prototype, {
      srcObject: { writable: true, value: null },
      videoWidth: { value: frame.width },
      videoHeight: { value: frame.height },
      readyState: { value: 4 },
      play: { value: async () => {} },
    });
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      if (source instanceof HTMLVideoElement && source.srcObject === stream) {
        state.frames++;
        return draw.call(this, frame, ...args);
      }
      return draw.call(this, source, ...args);
    };
  }, mode);
}

test('PCのQRを読み取るだけで接続し、スマホの既存面談を送らずカメラを止める', async ({
  page,
  browser,
  baseURL,
}) => {
  const vault = mockVault(baseURL);
  const pc = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  try {
    await openSync(pc, vault, 'PCの面談');
    await panel(pc)
      .getByRole('checkbox', { name: /PCの面談/ })
      .check();
    await button(pc, '同期キーを作る').click();
    await panel(pc).getByLabel('同期キーを安全な場所に保管しました').check();
    await button(pc, 'このキーで同期を始める').click();
    const qr = panel(pc).locator('canvas[aria-label="同期用QRコード"]');
    await expect(qr).toHaveCount(0);
    await button(pc, '同期用QRコードを表示').click();
    await expect(qr).toBeVisible();
    const png = await qr.evaluate((canvas) => canvas.toDataURL());
    await button(panel(pc), 'QRコードを隠す').click();
    await expect(qr).toHaveCount(0);
    await button(panel(pc), '閉じる').click();

    await page.bringToFront();
    await camera(page, 'allowed');
    await openSync(page, vault, 'スマホだけの面談');
    expect(await page.evaluate(() => window.cameraTest.opened)).toBe(0);
    // A selection made for manual setup is not consent to upload on QR scan.
    await panel(page)
      .getByRole('checkbox', { name: /スマホだけの面談/ })
      .check();
    await button(page, 'QRコードを読み取る').click();
    await page.waitForFunction(() => window.cameraTest.frames > 0);
    expect(vault.methods).toEqual(['POST']);
    await page.evaluate((png) => window.cameraTest.setFrame(png), png);
    await page.waitForFunction((name) => {
      const { sessions, sync } = JSON.parse(localStorage.getItem(name));
      const shared = sessions.find((s) => s.originalHypothesis === 'PCの面談');
      return (
        window.cameraTest.stopped &&
        sync?.ids.length === 1 &&
        sync.ids[0] === shared?.id &&
        sessions.some((s) => s.originalHypothesis === 'スマホだけの面談')
      );
    }, STORAGE_KEY);
    expect(vault.methods).toEqual(['POST', 'GET']);
    expect(await page.evaluate(() => !location.hash && !location.search)).toBe(true);
    await expect(panel(page).getByText(/同期対象 1件/)).toBeVisible();
    await expect(page.locator('video')).toHaveCount(0);
    await expect(button(page, 'QRコードを読み取る')).toHaveCount(0);
  } finally {
    await pc.close();
  }
});

test('QR読取中に閉じるとカメラを止め、同期しない', async ({ page, baseURL }) => {
  const vault = mockVault(baseURL);
  await camera(page, 'allowed');
  await openSync(page, vault, '端末の面談');
  await button(page, 'QRコードを読み取る').click();
  await page.waitForFunction(() => window.cameraTest.frames > 0);
  await button(panel(page), '閉じる').click();
  await page.waitForFunction(() => window.cameraTest.stopped);
  expect(vault.methods).toEqual([]);
});

test('カメラ拒否後も手入力で接続できる画面に戻れる', async ({ page, baseURL }) => {
  const vault = mockVault(baseURL);
  await camera(page, 'denied');
  await openSync(page, vault, '端末の面談');
  await button(page, 'QRコードを読み取る').click();
  await page.waitForFunction(() => window.cameraTest.opened > 0);
  await expect(panel(page).getByRole('alert')).toContainText('カメラ');
  await button(page, 'キーで接続').click();
  await expect(panel(page).getByLabel('同期キーを入力')).toBeEditable();
  expect(vault.methods).toEqual([]);
});
