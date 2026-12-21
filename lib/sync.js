import { isSession, isRealSession } from './session.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const MAX_BOX = 2800000;
export function b64(buf) {
  const bytes = new Uint8Array(buf);
  let str = '';
  for (let i = 0; i < bytes.length; i += 8192)
    str += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(str).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
export function bytes(text) {
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  );
}
export function newKey() {
  return 'K2.' + b64(crypto.getRandomValues(new Uint8Array(32)));
}
export function isSyncKey(key) {
  return (
    typeof key === 'string' &&
    /^K2\.[a-zA-Z0-9_-]{43}$/.test(key) &&
    b64(bytes(key.slice(3))) === key.slice(3)
  );
}
async function credentials(key) {
  if (!isSyncKey(key)) throw Error('同期キーを K2. から最後まで貼り付けてください。');
  return deriveCredentials(bytes(key.slice(3)), 'KIKU 2 v1');
}
export async function syncToken(key) {
  return (await credentials(key)).token;
}
export async function deriveCredentials(secret, purpose) {
  const master = await crypto.subtle.importKey('raw', secret, 'HKDF', false, [
    'deriveKey',
    'deriveBits',
  ]);
  const info = (label) => ({
    name: 'HKDF',
    salt: encoder.encode(purpose),
    hash: 'SHA-256',
    info: encoder.encode(label),
  });
  return {
    token: b64(await crypto.subtle.deriveBits(info('access'), master, 256)),
    cipher: await crypto.subtle.deriveKey(
      info('vault'),
      master,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    ),
  };
}
function checkRows(rows) {
  if (
    !Array.isArray(rows) ||
    !rows.every((r) => isSession(r) && isRealSession(r)) ||
    new Set(rows.map((r) => r.id)).size !== rows.length
  )
    throw Error('同期内容を確認できないため、上書きせず停止しました。');
  return rows;
}
async function seal(cipher, rows, deleted) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const raw = encoder.encode(
    JSON.stringify({ v: 1, rows: checkRows(rows), ...(deleted.length ? { deleted } : {}) }),
  );
  if (raw.byteLength + 28 > (MAX_BOX * 3) / 4)
    throw Error('同期できる容量を超えました。端末に記録を残して同期を止めています。');
  const enc = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cipher, raw);
  return b64(iv) + b64(enc);
}
async function open(cipher, box) {
  try {
    if (typeof box !== 'string' || box.length > MAX_BOX) throw Error();
    const bin = bytes(box);
    const raw = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bin.slice(0, 12) },
      cipher,
      bin.slice(12),
    );
    const parsed = JSON.parse(decoder.decode(raw));
    if (parsed.v !== 1) throw Error();
    const deleted = parsed.deleted ?? [];
    if (!Array.isArray(deleted) || !deleted.every((id) => typeof id === 'string')) throw Error();
    const rows = checkRows(parsed.rows);
    if (rows.some((r) => deleted.includes(r.id))) throw Error();
    return { rows, deleted };
  } catch {
    throw Error('同期先のデータを読み取れません。端末の記録は変更していません。');
  }
}
async function request(token, method, box, etag) {
  const headers = { Authorization: 'Bearer ' + token };
  if (box) headers['Content-Type'] = 'application/json';
  if (etag) headers['If-Match'] = etag;
  let response;
  try {
    response = await fetch('/api/sync', {
      method,
      headers,
      cache: 'no-store',
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'strict-origin',
      signal: AbortSignal.timeout(25000),
      body: box ? JSON.stringify({ box }) : undefined,
    });
  } catch {
    throw Error('同期先と通信できません。接続を確認してから再試行してください。');
  }
  if (response.status === 404)
    throw Error('同期先が見つかりません。接続元の同期キーを確認してください。');
  if (response.status === 409)
    throw Error('別の端末が先に更新しました。「今すぐ同期」で最新の内容を確認してください。');
  if (!response.ok) throw Error('同期が完了しませんでした。時間をおいて再試行してください。');
  const reply = await response.json();
  if (!reply.etag || typeof reply.etag !== 'string')
    throw Error('同期先からの応答を確認できません。');
  return reply;
}
async function stamp(row) {
  return b64(await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(row))));
}
async function marks(rows) {
  return new Map(await Promise.all(rows.map(async (r) => [r.id, await stamp(r)])));
}
export const syncSelection = (data, ids) =>
  data.sessions.filter((r) => ids.includes(r.id) && isRealSession(r));

// Three-way merge. Only ids explicitly enrolled on this device may leave it.
// A remote deletion wins over an unedited copy. Preserve a conflicting local edit
// under a new, device-only id instead of resurrecting a deleted shared record.
export async function reconcile(data, remote, deleted = []) {
  checkRows(remote);
  const { ids, base, removed = [] } = data.sync;
  const prior = new Map(base);
  const tombstones = new Set(deleted);
  const sent = new Map(data.sync.sent || []);
  let deleteConflicts = 0;
  const local = syncSelection(data, ids);
  const left = await marks(local),
    right = await marks(remote);
  const shared = new Map(remote.map((r) => [r.id, r]));
  const byId = new Map(local.map((r) => [r.id, r]));
  const localOnly = data.sessions.filter((r) => !left.has(r.id));
  if (localOnly.some((r) => shared.has(r.id)))
    throw Error(
      '同期先に同じ番号の記録があります。手元の記録を確認し、同期するものを選んでください。',
    );
  let write = false,
    conflicts = 0;
  let activeSessionId = data.activeSessionId;
  for (const id of ids) {
    const l = left.get(id),
      r = right.get(id),
      b = r && r === sent.get(id) ? r : prior.get(id);
    if (!l && !removed.includes(id))
      throw Error('端末の記録を確認できないため同期を停止しました。');
    if (l && r && byId.get(id).originalHypothesis !== shared.get(id).originalHypothesis)
      throw Error('元の仮説が異なるため同期を停止しました。');
    if (l === r || (l !== undefined && l === b) || (!r && tombstones.has(id) && l === sent.get(id)))
      continue;
    if (r === b && !tombstones.has(id)) {
      if (l) shared.set(id, byId.get(id));
      else {
        shared.delete(id);
        tombstones.add(id);
      }
      write = true;
    } else {
      conflicts++;
      if (!l) deleteConflicts++;
      if (l) {
        const copy = { ...byId.get(id), id: crypto.randomUUID() };
        if (shared.get(id)?.refused) copy.refused = true;
        localOnly.unshift(copy);
        if (activeSessionId === id) activeSessionId = copy.id;
      }
    }
  }
  for (const [id, row] of shared) {
    if (!row.refused && byId.get(id)?.refused) {
      shared.set(id, { ...row, refused: true });
      write = true;
    }
  }
  const rows = [...shared.values()];
  const sessions = [...localOnly, ...rows].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  if (!sessions.some((r) => r.id === activeSessionId)) activeSessionId = null;
  const sync = {
    key: data.sync.key,
    ids: rows.map((r) => r.id),
    base: [...(await marks(rows))],
    removed: [],
  };
  return {
    next: { ...data, sessions, activeSessionId, sync },
    rows,
    write,
    conflicts,
    deleteConflicts,
    deleted: [...tombstones],
  };
}

export async function synchronize(
  snapshot,
  { create = false, key = snapshot.sync?.key, include = [] } = {},
  current = () => true,
  stage = () => true,
) {
  const { token, cipher } = await credentials(key);
  const existing = snapshot.sync;
  if (existing && existing.key !== key) throw Error('先にこの端末の同期を解除してください。');
  const ids = [
    ...new Set([...(existing?.ids || []), ...syncSelection(snapshot, include).map((r) => r.id)]),
  ];
  const data = {
    ...snapshot,
    sync: {
      key,
      ids,
      base: existing?.base || [],
      sent: existing?.sent || [],
      removed: existing?.removed || [],
    },
  };
  let remote = [],
    deleted = [],
    tag;
  if (!create) {
    const result = await request(token, 'GET');
    tag = result.etag;
    ({ rows: remote, deleted } = await open(cipher, result.box));
  }
  const plan = await reconcile(data, remote, deleted);
  if (create || plan.write) {
    const box = await seal(cipher, plan.rows, plan.deleted);
    if (!current()) return null;
    // Persist in-flight fingerprints before sending. A reload can then tell
    // a previously successful PUT from another device's concurrent edit.
    if (existing && !create) {
      const local = await marks(syncSelection(data, ids));
      const sent = plan.next.sync.base.filter(([id, digest]) => local.get(id) === digest);
      if (!current() || !stage({ ...data, sync: { ...data.sync, sent } })) return null;
    }
    await request(token, create ? 'POST' : 'PUT', box, tag);
  }
  return plan;
}

export function disconnect(data) {
  const { sync, ...other } = data;
  if (!sync) return data;
  const sessions = other.sessions.filter((r) => !sync.ids.includes(r.id));
  return {
    ...other,
    sessions,
    activeSessionId: sessions.some((r) => r.id === other.activeSessionId)
      ? other.activeSessionId
      : null,
  };
}
