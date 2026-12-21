import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createPairHandler } from '../server/pair.js';

const fixture = (n, bytes = 32) => Buffer.alloc(bytes, n).toString('base64url');
const owner = fixture(1),
  other = fixture(2),
  ticket = fixture(3),
  box = fixture(4, 74);
const issue = { ticket, box };
const origin = 'https://kiku.example';
const digest = (token) => createHash('sha256').update(token).digest('hex');
const entry = (id) => 'kiku/pair/v1/' + id + '.json';
class BlobNotFoundError extends Error {}
class BlobPreconditionFailedError extends Error {}

function setup() {
  const records = new Map();
  const calls = [];
  let revision = 0;
  const sdk = {
    BlobNotFoundError,
    BlobPreconditionFailedError,
    async head(path) {
      calls.push({ method: 'head', path });
      if ([owner, other].some((key) => path === 'kiku/v1/' + digest(key) + '.box'))
        return { etag: 'vault' };
      if (!records.has(path)) throw new BlobNotFoundError();
      return { etag: records.get(path).etag };
    },
    async put(path, raw, options) {
      calls.push({ method: 'put', path, options });
      const existing = records.get(path);
      if (existing && !options.allowOverwrite) throw Error('exists');
      if (options.ifMatch && existing?.etag !== options.ifMatch)
        throw new BlobPreconditionFailedError();
      const etag = 'v' + ++revision;
      records.set(path, { raw, etag });
      return { etag };
    },
    async get(path, options) {
      calls.push({ method: 'get', path, options });
      const existing = records.get(path);
      if (!existing) return null;
      return {
        statusCode: 200,
        blob: { etag: '"' + existing.etag + '"' },
        stream: new Response(existing.raw).body,
      };
    },
  };
  const handler = createPairHandler(sdk);
  async function call(method, bearer, body, headers = {}, path = '/api/pair') {
    const request = new Request(origin + path, {
      method,
      headers: {
        origin,
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/json; charset=utf-8',
        ...(bearer && { authorization: 'Bearer ' + bearer }),
        ...headers,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    const response = await handler(request);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(response.headers.get('access-control-allow-origin'), null);
    const data = await response.json();
    if (!response.ok) assert.deepEqual(Object.keys(data), ['error']);
    return { status: response.status, data };
  }
  async function create() {
    const { data, status } = await call('POST', owner, issue);
    assert.equal(status, 201);
    return data;
  }
  return { call, create, sdk, calls, records };
}

test('認証なし・不正な認証情報を全操作で拒否する', async () => {
  const { call, calls } = setup();
  for (const method of ['POST', 'PUT', 'DELETE']) {
    for (const value of [null, 'invalid', owner.slice(0, -1) + 'B']) {
      assert.equal((await call(method, value, issue)).status, 401);
    }
  }
  assert.equal(calls.length, 0);
});
test('別オリジンや許可外操作、URLからの指定を拒否する', async () => {
  const { call, calls } = setup();
  assert.equal((await call('POST', owner, issue, { origin: 'https://example.org' })).status, 403);
  assert.equal((await call('POST', owner, issue, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await call('GET', owner)).status, 405);
  for (const path of ['/api/pair?owner=other', '/api/pair/key'])
    assert.equal((await call('POST', owner, issue, {}, path)).status, 400);
  assert.equal(calls.length, 0);
});
test('クライアントによる所有者や期限の指定・不正なID・平文・大きな本文を拒否する', async () => {
  const { call, calls } = setup();
  for (const body of [
    { ...issue, owner: other },
    { ...issue, expiresAt: Date.now() + 300000 },
    { ticket: owner, box },
    { ticket: ticket + '=', box },
    { ticket, box: 'plain' },
    { ticket, box: box.slice(0, -1) + 'B' },
    null,
    'bad',
  ]) {
    assert.equal((await call('POST', owner, body)).status, 400);
  }
  for (const body of [
    { id: '../path' },
    { id: fixture(5, 16), owner },
    { id: fixture(5, 16) + '=' },
  ]) {
    assert.equal((await call('PUT', ticket, body)).status, 400);
    assert.equal((await call('DELETE', owner, body)).status, 400);
  }
  assert.equal((await call('POST', owner, issue, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await call('POST', owner, issue, { 'content-length': '1500' })).status, 413);
  assert.equal((await call('POST', owner, ' '.repeat(520) + JSON.stringify(issue))).status, 413);
  assert.equal(calls.length, 0);
});
test('同期未設定の端末は発行できない', async () => {
  const { call, records } = setup();
  assert.equal((await call('POST', fixture(20), issue)).status, 404);
  assert.equal(records.size, 0);
});
test('本人が発行し、非公開の暗号文を1回だけ取得できる', async (t) => {
  const { calls, call, create, records } = setup();
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const issued = await create();
  const { id } = issued;
  assert.match(id, /^[\w-]{22}$/);
  assert.deepEqual(issued, { id, expiresAt: now + 120000 });
  assert.notEqual((await create()).id, id);
  const record = records.get(entry(id));
  assert.deepEqual(JSON.parse(record.raw), {
    owner: digest(owner),
    ticket: digest(ticket),
    box,
    expiresAt: now + 120000,
  });
  assert.equal(calls[1].options.allowOverwrite, false);
  assert.deepEqual(await call('PUT', ticket, { id }), { status: 200, data: { box } });
  assert.deepEqual(JSON.parse(records.get(entry(id)).raw), { spent: true });
  assert.equal((await call('PUT', ticket, { id })).status, 404);
  assert.equal((await call('DELETE', owner, { id })).status, 404);
  for (const c of calls) {
    if (c.method === 'get') assert.deepEqual(c.options, { access: 'private', useCache: false });
    if (c.method === 'put') {
      assert.equal(c.options.access, 'private');
      assert.equal(c.options.addRandomSuffix, false);
      assert.equal(c.options.ttlDays, 1);
    }
  }
});
test('他人やIDのみでの取得・取消は404で、誤った操作は元のQRに影響しない', async () => {
  const { call, create, records } = setup();
  const { id } = await create();
  const before = records.get(entry(id));
  for (const key of [owner, other]) assert.equal((await call('PUT', key, { id })).status, 404);
  for (const key of [ticket, other]) assert.equal((await call('DELETE', key, { id })).status, 404);
  assert.equal((await call('PUT', ticket, { id: fixture(6, 16) })).status, 404);
  assert.equal(records.get(entry(id)), before);
  assert.equal((await call('PUT', ticket, { id })).status, 200);
});
test('発行者による取消で暗号文が消え、元のQRを使い回せない', async () => {
  const { call, create, records } = setup();
  const { id } = await create();
  assert.deepEqual(await call('DELETE', owner, { id }), { status: 200, data: { cancelled: true } });
  assert.deepEqual(JSON.parse(records.get(entry(id)).raw), { spent: true });
  assert.equal((await call('PUT', ticket, { id })).status, 404);
});
test('発行から2分の境界と処理中の期限切れを守る', async (t) => {
  const { call, create, records, sdk } = setup();
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const { id, expiresAt } = await create();
  const second = await create(),
    third = await create();
  now = expiresAt - 1;
  assert.equal((await call('PUT', ticket, { id: second.id })).status, 200);
  const put = sdk.put;
  sdk.put = async (...args) => {
    now = expiresAt;
    return put(...args);
  };
  assert.equal((await call('PUT', ticket, { id: third.id })).status, 410);
  assert.equal((await call('PUT', ticket, { id })).status, 410);
  assert.deepEqual(JSON.parse(records.get(entry(id)).raw), { spent: true });
});
for (const first of ['PUT', 'DELETE'])
  test('同時操作では先着1台だけが成功する ' + first, async () => {
    const { call, create, sdk } = setup();
    const { id } = await create();
    // Both requests have passed the HEAD comparison before either writes.
    const put = sdk.put;
    let waiting;
    sdk.put = (...args) =>
      new Promise((resolve, reject) => {
        const run = () => put(...args).then(resolve, reject);
        if (!waiting) {
          waiting = run;
          return;
        }
        waiting();
        run();
      });
    const replies = await Promise.all([
      call(first, first === 'PUT' ? ticket : owner, { id }),
      call('PUT', ticket, { id }),
    ]);
    assert.deepEqual(
      replies.map((r) => r.status),
      [200, 409],
    );
    assert.equal(replies.filter((r) => r.data.box).length, first === 'PUT' ? 1 : 0);
  });
test('圧縮された応答も同じ版と照合し、別の版や条件なしの書き込みを拒否する', async () => {
  const { call, create, sdk, records } = setup();
  const { id } = await create();
  const get = sdk.get;
  let etag;
  sdk.get = async (...args) => {
    const data = await get(...args);
    data.blob.etag = etag;
    return data;
  };
  for (etag of ['W/"old"', '*', '']) assert.equal((await call('PUT', ticket, { id })).status, 409);
  etag = 'W/"' + records.get(entry(id)).etag + '"';
  assert.equal((await call('PUT', ticket, { id })).status, 200);
});
test('壊れたデータや保存エラーで暗号文や内部情報を返さない', async () => {
  const { call, create, records, sdk } = setup();
  const { id } = await create();
  const item = records.get(entry(id)),
    original = item.raw;
  for (const patch of [{ box: 'broken' }, { expiresAt: null }, { owner: 3 }, { ticket: null }]) {
    item.raw = JSON.stringify({ ...JSON.parse(original), ...patch });
    assert.equal((await call('PUT', ticket, { id })).status, 503);
  }
  item.raw = original;
  sdk.put = async () => {
    throw Error('never expose ' + ticket);
  };
  assert.deepEqual(await call('PUT', ticket, { id }), {
    status: 503,
    data: { error: 'unavailable' },
  });
});
