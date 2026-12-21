import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createSyncHandler } from '../server/sync.js';

const keyA = Buffer.alloc(32, 1).toString('base64url');
const keyB = Buffer.alloc(32, 2).toString('base64url');
const first = Buffer.alloc(80, 3).toString('base64url');
const second = Buffer.alloc(80, 4).toString('base64url');
const ownPath = 'kiku/v1/' + createHash('sha256').update(keyA).digest('hex') + '.box';
const origin = 'https://kiku.example';

// Match the SDK's missing-object behavior: GET returns null, HEAD throws, and
// DELETE without a match condition would also succeed on a missing object.
class BlobNotFoundError extends Error {}
class BlobPreconditionFailedError extends Error {}

function setup() {
  const snapshots = new Map();
  const calls = [];
  let revision = 0;
  const sdk = {
    BlobNotFoundError,
    BlobPreconditionFailedError,
    async get(path, options) {
      calls.push({ operation: 'get', path, options });
      const data = snapshots.get(path);
      if (!data) return null;
      return {
        statusCode: 200,
        blob: { etag: '"' + data.etag + '"', url: 'https://private.example/' + path },
        stream: new Response(data.box).body,
      };
    },
    async head(path) {
      calls.push({ operation: 'head', path });
      const data = snapshots.get(path);
      if (!data) throw new BlobNotFoundError();
      return { etag: data.etag };
    },
    async put(path, box, options) {
      calls.push({ operation: 'put', path, options });
      const data = snapshots.get(path);
      if (data && !options.allowOverwrite) throw new Error('already exists');
      if (options.ifMatch && data?.etag !== options.ifMatch)
        throw new BlobPreconditionFailedError();
      const etag = 'rev-' + ++revision;
      snapshots.set(path, { box, etag });
      return { etag, url: 'https://private.example/' + path };
    },
    async del(path, options) {
      calls.push({ operation: 'del', path, options });
      if (options?.ifMatch && snapshots.get(path)?.etag !== options.ifMatch)
        throw new BlobPreconditionFailedError();
      snapshots.delete(path);
    },
  };
  const sync = createSyncHandler(sdk);
  async function call(method, key, { etag, body, path = '/api/sync', headers = {} } = {}) {
    const request = new Request(origin + path, {
      method,
      headers: {
        origin,
        'sec-fetch-site': 'same-origin',
        ...(key && { Authorization: 'Bearer ' + key }),
        ...(etag && { 'If-Match': etag }),
        ...(body && { 'Content-Type': 'application/json; charset=utf-8' }),
        ...headers,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    const response = await sync(request);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.has('access-control-allow-origin'), false);
    return { status: response.status, data: await response.json() };
  }
  return { calls, snapshots, sdk, call };
}

test('本人のみ非公開ストレージに作成・取得・更新・削除できる', async () => {
  const { call, snapshots, calls } = setup();
  assert.equal((await call('GET', keyA)).status, 404);
  const created = await call('POST', keyA, { body: { box: first } });
  assert.deepEqual(created, { status: 201, data: { etag: 'rev-1' } });
  assert.deepEqual(calls[1].options, {
    access: 'private',
    addRandomSuffix: false,
    contentType: 'application/octet-stream',
    allowOverwrite: false,
  });
  const { status, data } = await call('GET', keyA);
  assert.equal(status, 200);
  assert.deepEqual(data, { etag: '"rev-1"', box: first });
  assert.deepEqual(calls.at(-1).options, { access: 'private', useCache: false });
  const updated = await call('PUT', keyA, { etag: data.etag, body: { box: second } });
  assert.deepEqual(updated, { status: 200, data: { etag: 'rev-2' } });
  assert.equal(calls.at(-1).options.access, 'private');
  assert.equal((await call('GET', keyA)).data.box, second);
  const deleted = await call('DELETE', keyA, { etag: updated.data.etag });
  assert.deepEqual(deleted, { status: 200, data: { deleted: true } });
  assert.equal(snapshots.size, 0);
  assert.equal((await call('GET', keyA)).status, 404);
  assert.ok(calls.every((c) => c.path === ownPath));
});

for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
  test('未認証・不正な認証情報を拒否する ' + method, async () => {
    const { call, calls } = setup();
    for (const authorization of [
      '',
      keyA,
      'Basic ' + keyA,
      'Bearer z',
      'Bearer ' + keyA + '0',
      'Bearer ' + '+'.repeat(43),
    ]) {
      const response = await call(method, null, { headers: { authorization } });
      assert.equal(response.status, 401);
    }
    assert.equal(calls.length, 0);
  });
}

test('他人の取得・更新・削除は404で、別キーの登録後も互いの記録は非表示', async () => {
  const { call } = setup();
  const { data } = await call('POST', keyA, { body: { box: first } });
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const result = await call(method, keyB, {
      etag: data.etag,
      body: method === 'PUT' ? { box: second } : undefined,
    });
    assert.deepEqual(result, { status: 404, data: { error: 'not_found' } });
    assert.equal((await call('GET', keyA)).data.box, first);
  }
  assert.equal((await call('POST', keyB, { body: { box: second } })).status, 201);
  assert.equal((await call('GET', keyB)).data.box, second);
  assert.equal((await call('GET', keyA)).data.box, first);
});

test('URLや本文で所有者・ID・保存先を指定できない', async () => {
  const { call, calls } = setup();
  for (const path of ['/api/sync?owner=' + keyA, '/api/sync/' + ownPath]) {
    for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
      const body = ['PUT', 'POST'].includes(method) ? { box: second } : undefined;
      assert.equal((await call(method, keyB, { path, etag: 'rev-1', body })).status, 400);
    }
  }
  for (const extra of [{ id: 'a' }, { owner: keyA }, { pathname: ownPath }, { role: 'admin' }]) {
    for (const method of ['POST', 'PUT', 'DELETE']) {
      const response = await call(method, keyB, { etag: 'rev-1', body: { box: first, ...extra } });
      assert.equal(response.status, 400);
    }
  }
  assert.equal(calls.length, 0);
});

test('別オリジンと未対応メソッドを拒否する', async () => {
  const { call, calls } = setup();
  for (const headers of [
    { origin: 'https://other.example' },
    { origin: 'null' },
    { 'sec-fetch-site': 'cross-site' },
  ]) {
    assert.equal((await call('POST', keyA, { headers, body: { box: first } })).status, 403);
    assert.equal((await call('GET', keyA, { headers })).status, 403);
  }
  for (const method of ['PATCH', 'HEAD', 'OPTIONS'])
    assert.equal((await call(method, keyA)).status, 405);
  assert.equal(calls.length, 0);
});

test('平文・不正な形式・サイズ超過を保存しない', async () => {
  const { call, calls } = setup();
  for (const body of [
    '{',
    'null',
    { box: '平文' },
    { box: {} },
    { box: 'a'.repeat(39) },
    { box: '+'.repeat(40) },
  ])
    assert.equal((await call('POST', keyA, { body })).status, 400);
  const body = { box: 'A'.repeat(2_800_004) };
  assert.equal((await call('POST', keyA, { body })).status, 413);
  assert.equal(
    (await call('POST', keyA, { headers: { 'Content-Type': 'text/plain' }, body: { box: first } }))
      .status,
    415,
  );
  assert.equal(
    (await call('POST', keyA, { headers: { 'content-type': 'text/plain' }, body: { box: first } }))
      .status,
    415,
  );
  assert.equal(
    (await call('POST', keyA, { headers: { 'content-length': '5000000' }, body: { box: first } }))
      .status,
    413,
  );
  assert.equal(calls.length, 0);
  assert.equal((await call('POST', keyA, { body: { box: 'A'.repeat(2_800_000) } })).status, 201);
});

test('再登録による上書きを防ぐ', async () => {
  const { call, snapshots } = setup();
  await call('POST', keyA, { body: { box: first } });
  assert.equal((await call('POST', keyA, { body: { box: second } })).status, 409);
  assert.equal(snapshots.get(ownPath).box, first);
});

for (const method of ['PUT', 'DELETE']) {
  test('条件なし・古い版・全件指定の変更は409で拒否する ' + method, async () => {
    const { call, calls, snapshots } = setup();
    await call('POST', keyA, { body: { box: first } });
    const body = method === 'PUT' ? { box: second } : undefined;
    for (const etag of [undefined, '*', 'rev-1,rev-2']) {
      assert.equal((await call(method, keyA, { etag, body })).status, 409);
      assert.equal(calls.length, 1);
    }
    assert.equal((await call(method, keyA, { etag: '"rev-0"', body })).status, 409);
    assert.deepEqual(snapshots.get(ownPath), { etag: 'rev-1', box: first });
  });

  test('確認直後に別端末が更新しても競合を防ぐ ' + method, async () => {
    const { call, snapshots, sdk } = setup();
    const { data } = await call('POST', keyA, { body: { box: first } });
    const head = sdk.head;
    sdk.head = async (path) => {
      const result = await head(path);
      snapshots.set(path, { box: second, etag: 'rev-other' });
      return result;
    };
    const body = method === 'PUT' ? { box: first } : undefined;
    assert.equal((await call(method, keyA, { etag: data.etag, body })).status, 409);
    assert.deepEqual(snapshots.get(ownPath), { box: second, etag: 'rev-other' });
  });
}

test('破損した内容やストレージの内部情報を返さない', async () => {
  const { call, sdk, snapshots } = setup();
  snapshots.set(ownPath, { etag: 'rev-1', box: '<script>invalid</script>' });
  assert.equal((await call('GET', keyA)).status, 503);
  sdk.get = async () => {
    throw new Error(ownPath + keyA + first);
  };
  assert.deepEqual(await call('GET', keyA), { status: 503, data: { error: 'unavailable' } });
});

test('圧縮時の弱いタグは同じ版の強いタグと照合し、読み取り中の変更は競合として保護する', async () => {
  const { call, sdk, snapshots } = setup();
  await call('POST', keyA, { body: { box: first } });
  const get = sdk.get;
  let changed = false;
  sdk.get = async (...args) => {
    const result = await get(...args);
    result.blob.etag = 'W/' + result.blob.etag;
    if (changed) snapshots.set(ownPath, { box: first, etag: 'rev-3' });
    return result;
  };
  const view = await call('GET', keyA);
  assert.equal(view.status, 200);
  assert.equal(view.data.etag, 'rev-1');
  assert.equal(
    (await call('PUT', keyA, { etag: view.data.etag, body: { box: second } })).status,
    200,
  );
  changed = true;
  const conflict = await call('GET', keyA);
  assert.equal(conflict.status, 409);
  assert.equal(conflict.data.box, undefined);
});
