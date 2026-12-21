import { isSyncKey } from './sync.js';

// This is a local, versioned text format. Never put the key in a link.
const prefix = 'KIKU2-SYNC/1/';

export function syncQRValue(key) {
  if (!isSyncKey(key)) return null;
  return prefix + key;
}

export function readSyncQR(text) {
  if (typeof text !== 'string' || !text.startsWith(prefix)) return null;
  const key = text.slice(prefix.length);
  return isSyncKey(key) ? key : null;
}
