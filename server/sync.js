import { createHash } from 'node:crypto';

const maxBox = 2_800_000;
const methods = ['GET', 'POST', 'PUT', 'DELETE'];
const writeOptions = {
  access: 'private',
  addRandomSuffix: false,
  contentType: 'application/octet-stream',
};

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

function validBox(box) {
  // The server can check the envelope, not decrypt or authenticate the contents.
  return (
    typeof box === 'string' &&
    box.length >= 40 &&
    box.length <= maxBox &&
    Buffer.from(box, 'base64url').toString('base64url') === box
  );
}

// GET can quote a tag which the SDK's head/put methods return without quotes.
// Only accept one concrete tag. Never pass a client's wildcard to the store.
function tag(value) {
  if (typeof value !== 'string' || !/^[^\s,*]{1,512}$/.test(value)) return null;
  return value.replace(/^"([^"]+)"$/, '$1');
}

async function readBox(request) {
  if (!/^application\/json(?:\s*;[^,]*)?$/i.test(request.headers.get('content-type') || ''))
    return fail(415, 'json_required');
  if (Number(request.headers.get('content-length')) > maxBox + 1024) return fail(413, 'too_large');
  const body = await request.json().catch(() => null);
  if (!body || !Object.hasOwn(body, 'box') || Object.keys(body).length !== 1)
    return fail(400, 'invalid_body');
  if (body.box?.length > maxBox) return fail(413, 'too_large');
  if (!validBox(body.box)) return fail(400, 'invalid_box');
  return body.box;
}

// 'blob' is the server-side SDK. No owner, object ID, key, or path argument is
// accepted from clients. Only the authentication derivative reaches this route.
export function createSyncHandler(blob) {
  return async function sync(request) {
    const { method, headers } = request;
    const url = new URL(request.url);
    const origin = headers.get('origin');
    const site = headers.get('sec-fetch-site');
    if (origin !== null && origin !== url.origin) return fail(403, 'cross_origin');
    if (site !== null && site !== 'same-origin') return fail(403, 'cross_origin');

    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(headers.get('authorization'))?.[1];
    if (!token) return fail(401, 'unauthorized');
    if (!methods.includes(method)) return fail(405, 'method_not_allowed');
    if (url.pathname !== '/api/sync' || url.search) return fail(400, 'invalid_target');
    if (method === 'DELETE' && (await request.text()) !== '') return fail(400, 'invalid_body');

    const owner = createHash('sha256').update(token).digest('hex');
    const path = 'kiku/v1/' + owner + '.box';
    try {
      if (method === 'GET') {
        const result = await blob.get(path, { access: 'private', useCache: false });
        if (!result) return fail(404, 'not_found');
        if (result.statusCode !== 200 || !tag(result.blob.etag)) return fail(503, 'unavailable');
        const box = await new Response(result.stream).text();
        if (!validBox(box)) return fail(503, 'invalid_snapshot');
        let etag = result.blob.etag;
        // Larger responses may be compressed and carry a weak transport ETag.
        // Only offer the store's strong precondition for the very same revision.
        if (etag.startsWith('W/')) {
          const current = await blob.head(path);
          if (tag(etag.slice(2)) !== tag(current.etag)) return fail(409, 'conflict');
          etag = current.etag;
        }
        return reply(200, { etag, box });
      }

      const expected = tag(headers.get('if-match'));
      if (method !== 'POST' && !expected) return fail(409, 'version_required');
      const box = method === 'DELETE' ? null : await readBox(request);
      if (box instanceof Response) return box;
      if (method === 'POST') {
        let created;
        try {
          created = await blob.put(path, box, { ...writeOptions, allowOverwrite: false });
        } catch (error) {
          // The SDK can report a duplicate as a generic BlobError.
          if (error instanceof blob.BlobPreconditionFailedError) return fail(409, 'conflict');
          const existing = await blob.head(path).catch(() => null);
          if (existing) return fail(409, 'conflict');
          throw error;
        }
        if (!tag(created.etag)) return fail(503, 'unavailable');
        return reply(201, { etag: created.etag });
      }

      // del() also succeeds on a missing path. Check existence for a 404,
      // then enforce the condition atomically in Blob for concurrent requests.
      const { etag } = await blob.head(path);
      if (tag(etag) !== expected) return fail(409, 'conflict');
      if (method === 'DELETE') {
        await blob.del(path, { ifMatch: etag });
        return reply(200, { deleted: true });
      }
      const updated = await blob.put(path, box, {
        ...writeOptions,
        allowOverwrite: true,
        ifMatch: etag,
      });
      if (!tag(updated.etag)) return fail(503, 'unavailable');
      return reply(200, { etag: updated.etag });
    } catch (error) {
      if (error instanceof blob.BlobNotFoundError) return fail(404, 'not_found');
      if (error instanceof blob.BlobPreconditionFailedError) return fail(409, 'conflict');
      // SDK errors can contain storage identifiers. Do not log or forward them.
      return fail(503, 'unavailable');
    }
  };
}
