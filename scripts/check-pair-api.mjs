// Run only in disposable copies. The test has its own in-memory Blob store.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const mutations = [
  ['認証', "if (!encoded(token, 43)) return fail(401, 'unauthorized');", '', '認証なし'],
  [
    '同一オリジン',
    "if (origin !== null && origin !== url.origin) return fail(403, 'cross_origin');",
    '',
    '別オリジン',
  ],
  [
    '送信元種別',
    "if (site !== null && site !== 'same-origin') return fail(403, 'cross_origin');",
    '',
    '別オリジン',
  ],
  [
    '操作の限定',
    "if (!methods.includes(method)) return fail(405, 'method_not_allowed');",
    '',
    '別オリジン',
  ],
  [
    'URLの限定',
    "if (url.pathname !== '/api/pair' || url.search) return fail(400, 'invalid_target');",
    '',
    '別オリジン',
  ],
  ['発行時の項目限定', 'fields.length !== 2 || ', '', 'クライアント'],
  ['取得・取消時の項目限定', 'fields.length !== 1 || ', '', 'クライアント'],
  ['IDの形式', ' || !encoded(body.id, 22)', '', 'クライアント'],
  [
    '認証情報の分離',
    "if (body.ticket === token) return fail(400, 'invalid_ticket');",
    '',
    'クライアント',
  ],
  ['一時トークン形式', ' || !encoded(body.ticket, 43)', '', 'クライアント'],
  ['暗号文形式', ' || !encoded(body.box, 99)', '', 'クライアント'],
  [
    '本文サイズ',
    "if (Buffer.byteLength(raw) > 512) return fail(413, 'too_large');",
    '',
    'クライアント',
  ],
  ['同期済みの確認', 'await blob.head(vault(identity));', '', '同期未設定'],
  ['非公開保存', "access: 'private',", "access: 'public',", '本人が発行'],
  ['最新の非公開データ', "access: 'private', useCache: false", "access: 'public'", '本人が発行'],
  [
    'キャッシュの禁止',
    "'Cache-Control': 'private, no-store'",
    "'Cache-Control': 'public'",
    '本人が発行',
  ],
  ['新規上書き禁止', 'allowOverwrite: false', 'allowOverwrite: true', '本人が発行'],
  [
    '使用済みの拒否',
    "if (record?.spent === true) return fail(404, 'not_found');",
    '',
    '本人が発行',
  ],
  ['一時トークンの照合', 'record.owner : record.ticket', 'record.owner : identity', '他人やID'],
  ['取消の所有者確認', 'record.owner : record.ticket', 'identity : record.ticket', '他人やID'],
  ['破損の拒否', '!encoded(record.box, 99)', 'false', '壊れたデータ'],
  [
    '同じ版の照合',
    "if (!readTag || readTag !== strongTag(etag)) return fail(409, 'conflict');",
    '',
    '圧縮された応答',
  ],
  ['同時取得の防止', ', ifMatch: etag', '', '同時操作では先着1台だけが成功する PUT'],
  ['取消と取得の競合防止', ', ifMatch: etag', '', '同時操作では先着1台だけが成功する DELETE'],
  [
    '2分の期限',
    "if (Date.now() >= record.expiresAt) return fail(410, 'expired');",
    '',
    '発行から2分',
  ],
];

const cwd = mkdtempSync(join(tmpdir(), 'kiku-pair-'));
const target = join(cwd, 'server/pair.js');
const tests = 'tests/pair-api.test.js';
const run = (pattern) =>
  spawnSync(
    process.execPath,
    ['--test', '--test-reporter=tap', '--test-name-pattern=' + pattern, tests],
    { cwd, encoding: 'utf8' },
  );
try {
  for (const file of ['server/pair.js', tests, 'package.json']) cpSync(file, join(cwd, file));
  const source = readFileSync(target, 'utf8');
  for (const [label, guard, replacement, pattern] of mutations) {
    if (!source.includes(guard)) throw Error('検査する判定がありません ' + label);
    let broken = source.replace(guard, replacement);
    // Permit a missing bearer to reach the anonymous path in the broken copy only.
    if (label === '認証')
      broken = broken.replace('digest(token);', "digest(token || 'anonymous');");
    writeFileSync(target, broken);
    const result = run(pattern);
    writeFileSync(target, source);
    const line = result.stdout
      .split('\n')
      .find((line) => line.startsWith('not ok ') && line.includes(pattern));
    if (result.status !== 1 || !line || !result.stdout.includes('ERR_ASSERTION'))
      throw Error('検査の失敗を確認できません ' + label);
    console.log('RED ' + label + ' / ' + line);
  }
  const green = run('.');
  if (green.status !== 0 || !/# fail 0\b/.test(green.stdout)) throw Error('復元後の検査失敗');
  console.log('GREEN 復元後 ' + green.stdout.match(/# pass \d+/)[0]);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
