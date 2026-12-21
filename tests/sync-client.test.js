import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, emptyStore } from '../lib/session.js';
import { createPracticeSession } from '../lib/practice.js';
import { newKey, synchronize } from '../lib/sync.js';

// The transport alone is mocked. Encryption, authentication of the response,
// and the per-device merge run through the same client used in the browser.
function transport(t) {
  const boxes = new Map();
  const calls = [];
  let revision = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { method, headers, body } = init;
    const token = new Headers(headers).get('authorization');
    calls.push({ url, method, headers, body });
    if (!token) return new Response(null, { status: 401 });
    const stored = boxes.get(token);
    if (method === 'GET')
      return stored ? Response.json(stored) : new Response(null, { status: 404 });
    if (
      method === 'POST'
        ? stored
        : method !== 'PUT' || !stored || new Headers(headers).get('if-match') !== stored.etag
    )
      return new Response(null, { status: 409 });
    const etag = 'rev-' + ++revision;
    boxes.set(token, { box: JSON.parse(body).box, etag });
    return Response.json({ etag }, { status: method === 'POST' ? 201 : 200 });
  });
  return { boxes, calls };
}

function interview(note) {
  const row = createSession({ ...emptyStore().preparation, noPitch: true, noLeading: true });
  row.questions[0].note = note;
  return row;
}

async function connect(key) {
  return (await synchronize(emptyStore(), { key })).next;
}

async function pair(t) {
  const api = transport(t);
  const key = newKey();
  const row = interview('端末間のテスト用メモ');
  const { next: a } = await synchronize(
    { ...emptyStore(), sessions: [row] },
    { key, create: true, include: [row.id] },
  );
  const b = await connect(key);
  return { ...api, a, b, key, id: row.id };
}

function confirmedDeletion(store, id) {
  return {
    ...store,
    sessions: store.sessions.filter((row) => row.id !== id),
    sync: { ...store.sync, removed: [id] },
  };
}

test('同期前に選んだ実面談だけを暗号化し、下書き・練習・未選択の面談は端末に残す', async (t) => {
  const { calls } = transport(t);
  const encrypt = t.mock.method(crypto.subtle, 'encrypt');
  const selected = interview('本人が選択した回答メモ');
  const other = interview('端末に残す回答メモ');
  const practice = createPracticeSession();
  practice.questions[0].note = '練習だけの回答';
  const store = {
    ...emptyStore(),
    sessions: [selected, other, practice],
    activeSessionId: other.id,
  };
  store.preparation.hypothesis = '未公開の下書き';
  const key = newKey();
  const { next } = await synchronize(store, {
    create: true,
    key,
    include: [selected.id, selected.id, practice.id, 'missing'],
  });
  assert.deepEqual(next.sync.ids, [selected.id]);
  assert.deepEqual(next.preparation, store.preparation);
  assert.equal(next.activeSessionId, other.id);
  assert.equal(next.sessions.length, 3);
  assert.equal(encrypt.mock.callCount(), 1);
  const input = encrypt.mock.calls[0].arguments[2];
  assert.deepEqual(JSON.parse(new TextDecoder().decode(input)), { v: 1, rows: [selected] });

  const linked = await connect(key);
  assert.deepEqual(linked.sessions, [selected]);
  assert.deepEqual(linked.preparation, emptyStore().preparation);
  assert.equal(linked.activeSessionId, null);
  assert.deepEqual(
    calls.map((c) => c.method),
    ['POST', 'GET'],
  );
  const payload = JSON.parse(calls[0].body);
  assert.deepEqual(Object.keys(payload), ['box']);
  const envelope = Buffer.from(payload.box, 'base64url');
  const sent = JSON.stringify(calls);
  for (const value of [
    key,
    key.slice(3),
    store.preparation.hypothesis,
    ...store.sessions.flatMap((row) => [row.id, row.questions[0].note]),
  ]) {
    assert.equal(sent.includes(value), false);
    assert.equal(envelope.includes(value), false);
  }
  for (const call of calls) {
    assert.equal(call.url, '/api/sync');
    assert.match(new Headers(call.headers).get('authorization'), /^Bearer [A-Za-z0-9_-]{43}$/);
  }
});

test('選択なしで設定しても、既存の実面談は後から選択するまで同期しない', async (t) => {
  transport(t);
  const row = interview('まだ選んでいない面談');
  const key = newKey();
  const { next } = await synchronize({ ...emptyStore(), sessions: [row] }, { create: true, key });
  const retry = await synchronize(next);
  assert.equal(retry.write, false);
  assert.deepEqual((await connect(key)).sessions, []);
  await synchronize(retry.next, { include: [row.id] });
  assert.deepEqual((await connect(key)).sessions, [row]);
});

test('未設定・不完全なキーでは通信せず、別のキーで取得や接続先の上書きはできない', async (t) => {
  const { calls, boxes, key, a } = await pair(t);
  const other = newKey();
  const before = structuredClone(boxes);
  const count = calls.length;
  await assert.rejects(synchronize(emptyStore()), /同期キー/);
  await assert.rejects(connect(key.slice(0, -1)), /同期キー/);
  await assert.rejects(synchronize(a, { key: other }), /解除/);
  assert.equal(calls.length, count);
  await assert.rejects(connect(other), /見つかりません/);
  assert.deepEqual(
    calls.slice(count).map((c) => c.method),
    ['GET'],
  );
  assert.deepEqual(boxes, before);
});

test('破損した暗号文を拒否し、未同期の編集と同期先を上書きしない', async (t) => {
  const { boxes, b, calls } = await pair(t);
  const vault = boxes.values().next().value;
  const data = Buffer.from(vault.box, 'base64url');
  data[20] ^= 1;
  vault.box = data.toString('base64url');
  b.sessions[0].review.facts = '端末に残す編集';
  const before = structuredClone(b);
  const count = calls.length;
  await assert.rejects(synchronize(b), /読み取れません/);
  assert.deepEqual(
    calls.slice(count).map((c) => c.method),
    ['GET'],
  );
  assert.deepEqual(b, before);
});

test('未選択の面談と同期先のIDが重なった場合は自動で統合せずに停止する', async (t) => {
  const { a, key, calls } = await pair(t);
  const local = { ...emptyStore(), sessions: structuredClone(a.sessions) };
  local.sessions[0].review.facts = 'この端末だけのメモ';
  const before = structuredClone(local);
  const count = calls.length;
  await assert.rejects(synchronize(local, { key }), /同じ番号/);
  assert.deepEqual(local, before);
  assert.ok(calls.slice(count).every((c) => c.method === 'GET'));
  assert.deepEqual((await connect(key)).sessions, a.sessions);
});

test('送信の前に端末の状態が変われば古い入力を登録・更新しない', async (t) => {
  const { a, key, boxes, calls } = await pair(t);
  const before = structuredClone(boxes);
  const count = calls.length;
  const local = { ...emptyStore(), sessions: [interview('新規の面談')] };
  const options = { create: true, key: newKey(), include: [local.sessions[0].id] };
  assert.equal(await synchronize(local, options, () => false), null);
  a.sessions[0].review.facts = '更新の候補';
  assert.equal(await synchronize(a, { key }, () => false), null);
  assert.ok(calls.slice(count).every((c) => c.method === 'GET'));
  assert.deepEqual(boxes, before);
});

test('同じ面談を両端末で編集した場合は、後から同期した端末に別コピーを残す', async (t) => {
  const { a, b, key, id } = await pair(t);
  a.sessions[0].review.facts = 'スマホの編集';
  await synchronize(a);
  b.activeSessionId = id;
  b.sessions[0].review.facts = 'PCの編集';
  const { next, write, conflicts } = await synchronize(b);
  assert.equal(conflicts, 1);
  assert.equal(write, false);
  assert.equal(next.sessions.length, 2);
  const copy = next.sessions.find((r) => r.id !== id);
  assert.equal(copy.review.facts, 'PCの編集');
  assert.equal(next.activeSessionId, copy.id);
  assert.equal(next.sessions.find((r) => r.id === id).review.facts, 'スマホの編集');
  assert.deepEqual(next.sync.ids, [id]);
  assert.equal((await synchronize(next)).conflicts, 0);
  assert.deepEqual((await connect(key)).sessions, a.sessions);
});

test('確認済みの削除を反映し、別端末の追加を取り込みながら古い面談を復活させない', async (t) => {
  const { a, b, key, id } = await pair(t);
  const first = interview('スマホで追加した面談');
  const second = interview('PCで追加した面談');
  const deleted = confirmedDeletion(a, id);
  deleted.sessions.push(first);
  await synchronize(deleted, { include: [first.id] });
  b.activeSessionId = id;
  b.sessions.push(second);
  const { next, write, conflicts } = await synchronize(b, { include: [second.id] });
  assert.equal(conflicts, 0);
  assert.equal(write, true);
  assert.equal(next.activeSessionId, null);
  for (const device of [next, await connect(key)]) {
    assert.deepEqual(new Set(device.sessions.map((r) => r.id)), new Set([first.id, second.id]));
    assert.equal(device.sync.ids.includes(id), false);
  }
});

test('確認のない端末データの欠落を同期先の削除として扱わない', async (t) => {
  const { a, b, calls, key } = await pair(t);
  const count = calls.length;
  await assert.rejects(synchronize({ ...b, sessions: [] }), /確認できない|停止/);
  assert.ok(calls.slice(count).every((c) => c.method === 'GET'));
  assert.deepEqual((await connect(key)).sessions, a.sessions);
});

test('片方で削除した面談に未同期編集があれば編集内容だけを端末に退避する', async (t) => {
  const { a, b, key, id } = await pair(t);
  await synchronize(confirmedDeletion(a, id));
  b.sessions[0].review.facts = '手元だけの追記';
  const { next, write, conflicts } = await synchronize(b);
  assert.equal(conflicts, 1);
  assert.equal(write, false);
  assert.equal(next.sessions.length, 1);
  assert.notEqual(next.sessions[0].id, id);
  assert.equal(next.sessions[0].review.facts, '手元だけの追記');
  assert.deepEqual(next.sync.ids, []);
  await synchronize(next);
  assert.deepEqual((await connect(key)).sessions, []);
});

test('取得後に同期先が更新されたら古い版で送信をやり直さず、端末の編集を保持する', async (t) => {
  const { b, calls, boxes } = await pair(t);
  b.sessions[0].review.nextQuestion = '今朝はどうでしたか？';
  const before = structuredClone(b);
  const count = calls.length;
  await assert.rejects(
    synchronize(b, {}, () => {
      boxes.values().next().value.etag = 'newer';
      return true;
    }),
    /別の端末/,
  );
  assert.deepEqual(
    calls.slice(count).map((c) => c.method),
    ['GET', 'PUT'],
  );
  assert.deepEqual(b, before);
});

for (const first of [true, false])
  test('競合しても両方で辞退を維持する ' + first, async (t) => {
    const { a, b, key } = await pair(t);
    (first ? a : b).sessions[0].refused = true;
    (first ? b : a).sessions[0].questions[0].note = '他の端末での更新';
    await synchronize(a);
    const result = await synchronize(b);
    assert.equal(result.next.sessions.length, 2);
    assert.ok(result.next.sessions.every((row) => row.refused));
    assert.equal((await connect(key)).sessions[0].refused, true);
  });
test('他端末の編集と競合した削除を明示する', async (t) => {
  const { a, b, id } = await pair(t);
  a.sessions[0].questions[0].note = '最新のメモ';
  await synchronize(a);
  const result = await synchronize(confirmedDeletion(b, id));
  assert.equal(result.deleteConflicts, 1);
  assert.equal(result.next.sessions[0].questions[0].note, '最新のメモ');
});
for (const remove of [true, false])
  test('初回の書込応答を待つ間の編集や削除を再開できる ' + remove, async (t) => {
    const { b, key } = await pair(t);
    const row = interview('送信中の面談');
    b.sessions.push(row);
    b.sync.ids.push(row.id);
    let saved;
    await synchronize(
      b,
      {},
      () => true,
      (pending) => {
        saved = structuredClone(pending);
        return true;
      },
    );
    assert.ok(saved?.sync.sent.length);
    if (remove) saved = confirmedDeletion(saved, row.id);
    else saved.sessions.find((r) => r.id === row.id).questions[0].note = '送信後の追記';
    const result = await synchronize(saved);
    assert.equal(result.conflicts, 0);
    const fresh = await connect(key);
    const stored = fresh.sessions.find((r) => r.id === row.id);
    if (remove) assert.equal(stored, undefined);
    else assert.equal(stored.questions[0].note, '送信後の追記');
  });
test('初回送信直後に応答が消えた端末も、別端末で削除した記録を復活させない', async (t) => {
  const { a, key } = await pair(t);
  const row = interview('送信中');
  a.sessions.push(row);
  a.sync.ids.push(row.id);
  await synchronize(a);
  const b = await connect(key);
  await synchronize(confirmedDeletion(b, row.id));
  await synchronize(a);
  assert.ok(!(await connect(key)).sessions.some((r) => r.id === row.id));
});
test('新規送信の応答が届く前に別端末が編集した面談の削除を競合として報告する', async (t) => {
  const { a, key } = await pair(t);
  const row = interview('初回書き込み中');
  a.sessions.push(row);
  a.sync.ids.push(row.id);
  let pending;
  await synchronize(
    a,
    {},
    () => true,
    (state) => {
      pending = structuredClone(state);
      return true;
    },
  );
  const b = await connect(key);
  b.sessions.find((r) => r.id === row.id).questions[0].note = '最新の確認事項';
  await synchronize(b);
  const result = await synchronize(confirmedDeletion(pending, row.id));
  assert.equal(result.deleteConflicts, 1);
  assert.equal(
    result.next.sessions.find((r) => r.id === row.id).questions[0].note,
    '最新の確認事項',
  );
});
