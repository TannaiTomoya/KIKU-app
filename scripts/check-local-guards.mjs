// Mutate disposable copies only. The application and original test suite stay untouched.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const cwd = mkdtempSync(join(tmpdir(), 'kiku-tests-'));
const changes = [
  ['comparison', '比較一覧から練習を除く', '.filter(isRealSession)', ''],
  ['comparison', '比較の詳細から練習を除く', 'if (!isRealSession(session)) return null;', ''],
  ['session', '練習と実面談を混同しない', ' && s.practiceScenario === undefined', ''],
  ['session', '練習の質問を引き継がない', '!isRealSession(session) || ', ''],
  ['session', '面談の相手を固定', 'audience: current.audience,', ''],
  ['session', '任意の対象名を検査', '(s.audience === undefined || string(s.audience)) &&', ''],
  [
    'session',
    '旧版のテーマ名を検査',
    '(s.topicLabel === undefined || string(s.topicLabel)) &&',
    '',
  ],
  [
    'session',
    '準備の自由入力を検査',
    '[p.audience, p.customTopic, p.opening].every((value) => value === undefined || string(value)) &&',
    '',
  ],
  ['session', '回答辞退の履歴を検査', '(s.refused || !s.questions.some(hasRefusal)) &&', ''],
  ['session', '辞退を解除しない', 'current.refused || next.refused', 'next.refused'],
  [
    'session',
    '重複する記録を拒否',
    'new Set(data.sessions.map((s) => s.id)).size === data.sessions.length &&',
    '',
  ],
  [
    'session',
    '存在しない再開先を拒否',
    '(data.activeSessionId == null || data.sessions.some((s) => s.id === data.activeSessionId)) &&',
    '',
  ],
];
const files = ['comparison', 'versatility', 'storage-protection'].map(
  (name) => 'tests/' + name + '.test.js',
);
const run = () =>
  spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...files], {
    cwd,
    encoding: 'utf8',
  });
try {
  for (const path of ['lib', 'package.json', 'tests'])
    cpSync(path, join(cwd, path), { recursive: true });
  for (const [module, label, from, to] of changes) {
    const path = join(cwd, 'lib', module + '.js');
    const source = readFileSync(path, 'utf8');
    if (!source.includes(from)) throw new Error('判定行が見つかりません ' + label);
    writeFileSync(path, source.replace(from, to));
    const result = run();
    writeFileSync(path, source);
    const failed = result.stdout.split('\n').find((line) => line.startsWith('not ok '));
    if (result.status !== 1 || !failed || !result.stdout.includes('ERR_ASSERTION')) {
      throw new Error(label + ' の検査結果が想定外です。\n' + result.stdout + result.stderr);
    }
    console.log('RED ' + label + ' / ' + failed);
  }
  const green = run();
  if (green.status !== 0) throw new Error(green.stdout + green.stderr);
  console.log('GREEN 復元後 ' + green.stdout.match(/# pass \d+/)[0]);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
