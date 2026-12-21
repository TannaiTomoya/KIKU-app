import test from 'node:test';
import assert from 'node:assert/strict';
import { newKey } from '../lib/sync.js';
import { readSyncQR, syncQRValue } from '../lib/sync-qr.js';

test('同期用QRはURLにせず、専用形式で正しいキーだけを往復できる', () => {
  const key = newKey();
  const payload = syncQRValue(key);
  assert.equal(URL.canParse(payload), false);
  assert.ok(readSyncQR(payload) === key);
  assert.equal(syncQRValue('壊れた保存データ'), null);
});

test('URLや他のQRコード、未対応の版からキーを取り込まない', () => {
  const key = newKey();
  const payload = syncQRValue(key);
  for (const value of [
    null,
    key,
    'https://example.org/#' + payload,
    'KIKU2-SYNC/2/' + key,
    'untrusted!!!/' + key,
  ]) {
    assert.ok(readSyncQR(value) === null);
  }
});

test('欠けたキー・余分な文字・非正規のキーを読み取らない', () => {
  const payload = syncQRValue(newKey());
  for (const value of [
    payload.slice(0, -1),
    payload + '!',
    payload + '\n',
    payload.slice(0, -1) + 'B',
  ]) {
    assert.ok(readSyncQR(value) === null);
  }
});
