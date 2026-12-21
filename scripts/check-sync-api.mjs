// Only mutate copies in a disposable directory. The test uses a fake private
// store, without importing the SDK or sending a request to a real endpoint.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const changes = [
  ['認証必須', "if (!token) return fail(401, 'unauthorized');", '', '未認証'],
  ['所有者ごとの保存先', '.update(token)', ".update('shared')", '他人の取得'],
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
    '許可メソッド',
    "if (!methods.includes(method)) return fail(405, 'method_not_allowed');",
    '',
    '別オリジン',
  ],
  [
    'URLからの指定を拒否',
    "if (url.pathname !== '/api/sync' || url.search) return fail(400, 'invalid_target');",
    '',
    'URLや本文',
  ],
  [
    '削除時の本文を拒否',
    "if (method === 'DELETE' && (await request.text()) !== '') return fail(400, 'invalid_body');",
    '',
    'URLや本文',
  ],
  ['書込フィールドの限定', ' || Object.keys(body).length !== 1', '', 'URLや本文'],
  ['非公開保存', "access: 'private',", "access: 'public',", '本人のみ'],
  ['非公開・最新の取得', "access: 'private', useCache: false", "access: 'public'", '本人のみ'],
  ['応答キャッシュの禁止', "'Cache-Control': 'private, no-store',", '', '本人のみ'],
  ['暗号文の形式', "if (!validBox(body.box)) return fail(400, 'invalid_box');", '', '平文・不正'],
  ['サイズ制限', "if (body.box?.length > maxBox) return fail(413, 'too_large');", '', '平文・不正'],
  ['新規の上書き禁止', 'allowOverwrite: false', 'allowOverwrite: true', '再登録'],
  [
    '条件必須',
    "if (method !== 'POST' && !expected) return fail(409, 'version_required');",
    '',
    '条件なし',
  ],
  ['最新版との照合', "if (tag(etag) !== expected) return fail(409, 'conflict');", '', '条件なし'],
  [
    '圧縮時の版の照合',
    "if (tag(etag.slice(2)) !== tag(current.etag)) return fail(409, 'conflict');",
    '',
    '圧縮時の弱いタグ',
  ],
  ['更新の競合防止', 'ifMatch: etag,', '', '確認直後に別端末が更新しても競合を防ぐ PUT'],
  [
    '削除の競合防止',
    'blob.del(path, { ifMatch: etag })',
    'blob.del(path)',
    '確認直後に別端末が更新しても競合を防ぐ DELETE',
  ],
  [
    '不正な同期内容を拒否',
    "if (!validBox(box)) return fail(503, 'invalid_snapshot');",
    '',
    '破損した内容',
  ],
];

const cwd = mkdtempSync(join(tmpdir(), 'kiku-sync-'));
const target = join(cwd, 'server/sync.js');
const testFile = 'tests/sync-api.test.js';
const run = (pattern) =>
  spawnSync(
    process.execPath,
    ['--test', '--test-reporter=tap', '--test-name-pattern=' + pattern, testFile],
    { cwd, encoding: 'utf8' },
  );

try {
  for (const file of ['server/sync.js', testFile, 'package.json']) cpSync(file, join(cwd, file));
  const source = readFileSync(target, 'utf8');
  for (const [label, guard, replacement, pattern] of changes) {
    if (!source.includes(guard)) throw new Error('判定行が見つかりません ' + label);
    const broken = source.replace(guard, replacement);
    // A missing bearer must exercise the forbidden path, not cause a crypto
    // argument error: provide a dummy path only in this intentionally broken copy.
    writeFileSync(
      target,
      label === '認証必須'
        ? broken.replace('.update(token)', ".update(token || 'anonymous')")
        : broken,
    );
    const result = run(pattern);
    writeFileSync(target, source);
    const failed = result.stdout
      .split('\n')
      .find((line) => line.startsWith('not ok ') && line.includes(pattern));
    if (result.status !== 1 || !failed || !result.stdout.includes('ERR_ASSERTION'))
      throw new Error(label + ' の検査が想定外です。\n' + result.stdout + result.stderr);
    console.log('RED ' + label + ' / ' + failed);
  }
  const green = run('.');
  if (green.status !== 0 || !/# fail 0\b/.test(green.stdout))
    throw new Error(green.stdout + green.stderr);
  console.log('GREEN 復元後 ' + green.stdout.match(/# pass \d+/)[0]);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
