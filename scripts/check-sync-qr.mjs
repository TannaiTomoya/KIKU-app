import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Mutate disposable copies only. No network, recorded interviews or camera.
const mutations = [
  ['表示前のキー検査', 'if (!isSyncKey(key)) return null;', ''],
  ['同期QRの識別と版', ' || !text.startsWith(prefix)', ''],
  ['読取後のキー検査', 'return isSyncKey(key) ? key : null;', 'return key;'],
];
const cwd = mkdtempSync(join(tmpdir(), 'kiku-qr-'));
const test = 'tests/sync-qr.test.js';
const target = join(cwd, 'lib/sync-qr.js');
const run = () =>
  spawnSync(process.execPath, ['--test', '--test-reporter=tap', test], { cwd, encoding: 'utf8' });
try {
  for (const path of ['lib', test, 'package.json'])
    cpSync(path, join(cwd, path), { recursive: true });
  const source = readFileSync(target, 'utf8');
  for (const [label, before, after] of mutations) {
    if (!source.includes(before)) throw Error(label + ' の判定が見つかりません');
    writeFileSync(target, source.replace(before, after));
    const { status, stdout } = run();
    const line = stdout.split('\n').find((line) => line.startsWith('not ok '));
    if (status !== 1 || !line || !stdout.includes('ERR_ASSERTION'))
      throw Error(label + ' の検証失敗');
    console.log('RED ' + label + ' / ' + line);
  }
  writeFileSync(target, source);
  const result = run();
  if (result.status !== 0 || !/# fail 0\b/.test(result.stdout)) throw Error('復元後のテスト失敗');
  console.log('GREEN 復元後 ' + result.stdout.match(/# pass \d+/)[0]);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
