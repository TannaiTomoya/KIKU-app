import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const file = new URL('../lib/session.js', import.meta.url);
const original = readFileSync(file, 'utf8');
const mutations = [
  [
    '破損データ上書き防止',
    /if \(readStore\(storage\)\.error\)\s*throw new Error\([^;]+\);/,
    '',
    '破損・未知',
  ],
  ['回答拒否後の深掘り停止', 'if (session.refused) return session;', '', 'D：'],
  [
    '回答拒否後の対象別質問の停止',
    /(export function selectTemplateProbe\([^\n]+\) \{\n)  if \(session\.refused\) return session;\n/,
    '$1',
    '対象別の追加質問',
  ],
  [
    '辞退後の5択再分類停止',
    /(export function selectAnswerState[^\n]+\n)  if \(session\.refused\) return session;\n/,
    '$1',
    '回答状態5択',
  ],
  ['元の仮説の保持', 'originalHypothesis: current.originalHypothesis,', '', 'G：'],
];
let failed = false;
try {
  for (const [label, from, to, pattern] of mutations) {
    if (!(typeof from === 'string' ? original.includes(from) : from.test(original)))
      throw new Error(`判定行が見つかりません: ${label}`);
    writeFileSync(file, original.replace(from, to));
    const result = spawnSync(
      process.execPath,
      ['--test', `--test-name-pattern=${pattern}`, 'tests/session.test.js'],
      { encoding: 'utf8' },
    );
    console.log(
      `${label}: ${result.status === 1 ? 'RED（判定を外すと失敗）' : '想定外の結果'}\n${result.stdout.trim()}`,
    );
    if (result.status !== 1) failed = true;
    writeFileSync(file, original);
  }
} finally {
  writeFileSync(file, original);
}
const restored = spawnSync(process.execPath, ['--test', 'tests/session.test.js'], {
  encoding: 'utf8',
});
console.log(`復元後: ${restored.status === 0 ? 'GREEN' : '失敗'}\n${restored.stdout.trim()}`);
if (failed || restored.status !== 0) process.exitCode = 1;
