import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { issuePair, redeemPair } from '../lib/pair.js';
import { newKey, syncToken } from '../lib/sync.js';

const origin = 'https://kiku.example';
const current = () => true;
function service(t) {
  const calls = [];
  const rows = new Map();
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const auth = init.headers.Authorization;
    const body = JSON.parse(init.body);
    calls.push({ url, auth, body, referrer: init.referrerPolicy, method: init.method });
    if (init.method === 'POST') {
      const id = randomBytes(16).toString('base64url');
      rows.set(id, { ...body, auth });
      return Response.json({ id, expiresAt: Date.now() + 120000 }, { status: 201 });
    }
    const saved = rows.get(body.id);
    if (!saved) return new Response(null, { status: 404 });
    if (init.method === 'DELETE' && saved.auth === auth) {
      rows.delete(body.id);
      return Response.json({ cancelled: true });
    }
    if (init.method === 'PUT' && auth === 'Bearer ' + saved.ticket) {
      rows.delete(body.id);
      return Response.json({ box: saved.box });
    }
    return new Response(null, { status: 404 });
  });
  return { calls, rows };
}
test('標準カメラのリンクと通信には同期キーがなく、最初の1台だけが元のキーに接続できる', async (t) => {
  const { calls } = service(t);
  const key = newKey();
  const access = await syncToken(key);
  const a = await issuePair(key, origin);
  const link = new URL(a.url);
  assert.ok(link.origin === origin && link.pathname === '/' && !link.search);
  const seed = link.hash.split('.')[1];
  assert.ok(seed.length === 43 && seed !== key.slice(3));
  assert.ok(!a.url.includes(access) && !a.url.includes(calls[0].body.ticket));
  assert.ok((await redeemPair(link.hash, current)) === key);
  await assert.rejects(redeemPair(link.hash, current), /QRコード/);
  assert.ok(calls.every((c) => c.url === '/api/pair' && c.referrer === 'no-referrer'));
  assert.ok(!JSON.stringify(calls).includes(seed) && !JSON.stringify(calls).includes(key));
  assert.ok(calls[0].auth === 'Bearer ' + access && calls[0].auth !== calls[1].auth);
});
test('同じ端末の発行ごとに異なる一時情報を作り、取り消したコードを拒否する', async (t) => {
  const { calls } = service(t);
  const key = newKey();
  const a = await issuePair(key, origin),
    b = await issuePair(key, origin);
  assert.ok(a.url.split('.').at(-1) !== b.url.split('.').at(-1));
  assert.ok(calls[0].body.ticket !== calls[1].body.ticket);
  await a.cancel();
  await assert.rejects(redeemPair(new URL(a.url).hash, current), /QRコード/);
  assert.ok((await redeemPair(new URL(b.url).hash, current)) === key);
});
test('不正な形式や保存内容の変更を検知したら引き換え通信を送らない', async (t) => {
  const { calls } = service(t);
  const link = new URL((await issuePair(newKey(), origin)).url);
  for (const bad of [
    '#pair=',
    link.hash + '.',
    link.hash.slice(0, -1) + 'B',
    link.href,
    '#pair=' + newKey(),
  ]) {
    await assert.rejects(redeemPair(bad, current), /QRコード/);
  }
  await assert.rejects(
    redeemPair(link.hash, () => false),
    /保存内容/,
  );
  assert.equal(calls.length, 1);
});
test('別の発行の暗号文が返っても同期に使わない', async (t) => {
  const { rows } = service(t);
  const a = await issuePair(newKey(), origin);
  await issuePair(newKey(), origin);
  const [first, other] = rows.values();
  first.box = other.box;
  await assert.rejects(redeemPair(new URL(a.url).hash, current), /QRコード/);
});
