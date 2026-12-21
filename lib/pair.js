import { b64, bytes, deriveCredentials, isSyncKey, syncToken } from './sync.js';

const purpose = 'KIKU 2 camera pairing v1';
const invalid = 'このQRコードは使用できません。PCで新しいQRコードを表示してください。';
const unavailable =
  '接続先と通信できません。通信環境を確認し、PCで新しいQRコードを表示してください。';
const validId = (id) =>
  typeof id === 'string' && /^[A-Za-z0-9_-]{22}$/.test(id) && b64(bytes(id)) === id;

function parse(fragment) {
  const match = /^#pair=([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/.exec(fragment);
  if (!match || !validId(match[1]) || b64(bytes(match[2])) !== match[2]) throw Error(invalid);
  return { id: match[1], seed: bytes(match[2]) };
}

async function request(method, token, body) {
  let r;
  try {
    r = await fetch('/api/pair', {
      method,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      redirect: 'error',
      keepalive: method === 'DELETE',
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify(body),
    });
  } catch {
    throw Error(unavailable);
  }
  if (method === 'DELETE' && [404, 409, 410].includes(r.status)) return;
  if (!r.ok) throw Error(r.status >= 500 ? unavailable : invalid);
  if (method !== 'DELETE')
    return r.json().catch(() => {
      throw Error(invalid);
    });
}

// The phone gets only a fresh secret in the fragment. Storage gets a verifier
// and an authenticated envelope. Neither side alone contains the long-term key.
export async function issuePair(key, origin) {
  const token = await syncToken(key);
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const { token: ticket, cipher } = await deriveCredentials(seed, purpose);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    cipher,
    new TextEncoder().encode(key),
  );
  const box = b64(iv) + b64(encrypted);
  const result = await request('POST', token, { ticket, box });
  if (!validId(result?.id) || !Number.isSafeInteger(result.expiresAt)) throw Error(invalid);
  const { id } = result;
  return {
    url: origin + '/#pair=' + id + '.' + b64(seed),
    cancel: () => request('DELETE', token, { id }),
  };
}

export async function redeemPair(fragment, current) {
  const { id, seed } = parse(fragment);
  const { token, cipher } = await deriveCredentials(seed, purpose);
  if (!current()) throw Error('保存内容が変わったため、接続を中止しました。');
  const result = await request('PUT', token, { id });
  try {
    if (typeof result?.box !== 'string' || !/^[\w-]{99}$/.test(result.box)) throw Error();
    const data = bytes(result.box);
    if (b64(data) !== result.box) throw Error();
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: data.slice(0, 12) },
      cipher,
      data.slice(12),
    );
    const key = new TextDecoder('utf-8', { fatal: true }).decode(plain);
    if (!isSyncKey(key)) throw Error();
    return key;
  } catch {
    throw Error(invalid);
  }
}
