import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const lifetime = 120_000;
const options = {
  access: 'private',
  addRandomSuffix: false,
  contentType: 'application/octet-stream',
  // Garbage collection for abandoned entries only. The API enforces 120 seconds.
  ttlDays: 1,
};
const methods = ['POST', 'PUT', 'DELETE'];
const digest = (token) => createHash('sha256').update(token).digest('hex');
const vault = (owner) => 'kiku/v1/' + owner + '.box';
const pair = (id) => 'kiku/pair/v1/' + id + '.json';

function reply(status, data) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
      ...(status === 401 && { 'WWW-Authenticate': 'Bearer' }),
      ...(status === 405 && { Allow: methods.join(', ') }),
    },
  });
}
const fail = (status, error) => reply(status, { error });

function encoded(value, length) {
  return (
    typeof value === 'string' &&
    value.length === length &&
    Buffer.from(value, 'base64url').toString('base64url') === value
  );
}

async function readBody(request) {
  if (!/^application\/json(?:\s*;[^,]*)?$/i.test(request.headers.get('content-type') || ''))
    return fail(415, 'json_required');
  if (Number(request.headers.get('content-length')) > 512) return fail(413, 'too_large');
  const raw = await request.text().catch(() => '');
  if (Buffer.byteLength(raw) > 512) return fail(413, 'too_large');
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, 'invalid_body');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'invalid_body');
  const fields = Object.keys(body);
  if (request.method === 'POST') {
    // 32-byte ticket, and a 12-byte nonce + 46-byte encrypted key + 16-byte tag.
    if (fields.length !== 2 || !encoded(body.ticket, 43) || !encoded(body.box, 99))
      return fail(400, 'invalid_body');
  } else if (fields.length !== 1 || !encoded(body.id, 22)) return fail(400, 'invalid_body');
  return body;
}

// GET may quote or weaken its transport ETag. Use only the matching strong
// storage tag from HEAD for the atomic replacement, never a caller's header.
function strongTag(tag) {
  if (typeof tag !== 'string') return null;
  return /^(?:"([^"\s*,]{1,512})"|([^"\s*,]{1,512}))$/.exec(tag)?.slice(1).find(Boolean) || null;
}

export function createPairHandler(blob) {
  return async function handle(request) {
    const { method, headers } = request;
    const url = new URL(request.url);
    const origin = headers.get('origin');
    const site = headers.get('sec-fetch-site');
    if (origin !== null && origin !== url.origin) return fail(403, 'cross_origin');
    if (site !== null && site !== 'same-origin') return fail(403, 'cross_origin');
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(headers.get('authorization'))?.[1];
    if (!encoded(token, 43)) return fail(401, 'unauthorized');
    if (!methods.includes(method)) return fail(405, 'method_not_allowed');
    if (url.pathname !== '/api/pair' || url.search) return fail(400, 'invalid_target');
    const body = await readBody(request);
    if (body instanceof Response) return body;

    const identity = digest(token);
    try {
      if (method === 'POST') {
        if (body.ticket === token) return fail(400, 'invalid_ticket');
        // Missing vaults throw BlobNotFoundError. A random bearer cannot issue.
        await blob.head(vault(identity));
        const id = randomBytes(16).toString('base64url');
        const expiresAt = Date.now() + lifetime;
        const record = { owner: identity, ticket: digest(body.ticket), box: body.box, expiresAt };
        await blob.put(pair(id), JSON.stringify(record), { ...options, allowOverwrite: false });
        return reply(201, { id, expiresAt });
      }

      const path = pair(body.id);
      const result = await blob.get(path, { access: 'private', useCache: false });
      if (!result) return fail(404, 'not_found');
      if (result.statusCode !== 200) return fail(503, 'unavailable');
      const record = await new Response(result.stream).json();
      if (record?.spent === true) return fail(404, 'not_found');
      if (
        !/^[a-f0-9]{64}$/.test(record?.owner) ||
        !/^[a-f0-9]{64}$/.test(record.ticket) ||
        !Number.isSafeInteger(record.expiresAt) ||
        !encoded(record.box, 99)
      )
        return fail(503, 'unavailable');
      const expected = method === 'DELETE' ? record.owner : record.ticket;
      if (!timingSafeEqual(Buffer.from(expected), Buffer.from(identity)))
        return fail(404, 'not_found');

      const { etag } = await blob.head(path);
      const readTag = strongTag(result.blob.etag.replace(/^W\//, ''));
      if (!readTag || readTag !== strongTag(etag)) return fail(409, 'conflict');

      // Only the single winner of this compare-and-swap can receive the box.
      // Cancellation uses the same operation. No key material remains in storage.
      await blob.put(path, '{"spent":true}', { ...options, allowOverwrite: true, ifMatch: etag });
      if (Date.now() >= record.expiresAt) return fail(410, 'expired');
      if (method === 'DELETE') return reply(200, { cancelled: true });
      return reply(200, { box: record.box });
    } catch (error) {
      if (error instanceof blob.BlobNotFoundError) return fail(404, 'not_found');
      if (error instanceof blob.BlobPreconditionFailedError) return fail(409, 'conflict');
      return fail(503, 'unavailable');
    }
  };
}
