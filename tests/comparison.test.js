import test from 'node:test';
import assert from 'node:assert/strict';
import { realSessions, summarize } from '../lib/comparison.js';
import { createPracticeSession } from '../lib/practice.js';
import { addIssueCandidate } from '../lib/issue-candidates.js';
import { evidenceOptions } from '../lib/record-kinds.js';
import { createSession, defaultPreparation, selectBranch } from '../lib/session.js';

const interview = () =>
  createSession({ ...defaultPreparation, noPitch: true, noLeading: true, hypothesis: '原仮説' });

test('比較には途中の実面談と旧版の面談を順番どおり残し、架空の練習を含めない', () => {
  const first = { ...interview(), mode: 'real' };
  const second = interview();
  const practice = createPracticeSession();
  practice.review.facts = '架空の回答';
  const sessions = [first, practice, second];
  assert.deepEqual(realSessions(sessions), [first, second]);
  assert.equal(summarize(practice), null);
  assert.equal(sessions.length, 3);
});

test('未選択の判断や未記入の事実を推測で補わず、旧メモの不確かな質問を明示する', () => {
  const session = interview();
  delete session.review.facts;
  session.classification = 'support';
  session.questions[0].note = '旧メモ';
  const result = summarize(session);
  assert.equal(result.decision, '未選択');
  assert.equal(result.facts, '');
  assert.equal(result.notes[0].kind, 'unknown');
  assert.equal(result.notes[0].selected, false);
  assert.match(result.notes[0].prompt, /回答時の質問文は未確認/);
  session.hypothesisDecision = 'pending';
  assert.equal(summarize(session).decision, '判断保留');
});

test('根拠に選んだ別課題と追加質問を優先し、空白や消えたメモを比較に入れない', () => {
  const session = addIssueCandidate(selectBranch(interview(), 'concrete'), '手続き');
  const original = session.questions[0];
  original.note = '時間がかかったようだ';
  original.noteKind = 'inference';
  original.answerPrompt = '回答時の問い';
  original.suggestedPrompt = '別の問い';
  const extra = original.followUps[0];
  extra.note = '紙に書いた';
  extra.noteKind = 'summary';
  const candidate = session.issueCandidates[0];
  candidate.questions[0].note = ' 昨日の朝です。\n';
  candidate.questions[0].noteKind = 'quote';
  candidate.questions[0].answerPrompt = candidate.questions[0].text;
  candidate.questions[1].note = '　 \n';
  session.evidenceKeys = [`${candidate.id}:0`, `original:0:${extra.id}`, 'original:3'];
  const before = structuredClone(session);
  const notes = summarize(session).notes;
  assert.deepEqual(
    notes.map((n) => n.key),
    evidenceOptions(session)
      .slice(1, 3)
      .map((e) => e.key)
      .concat('original:0'),
  );
  assert.deepEqual(
    notes.map((n) => n.selected),
    [true, true, false],
  );
  assert.deepEqual(
    notes.map((n) => n.kind),
    ['summary', 'quote', 'inference'],
  );
  assert.equal(notes[0].source, '当初のテーマ · 質問1 · 追加質問');
  assert.equal(notes[0].prompt, extra.prompt);
  assert.equal(notes[1].source, '手続き · 質問1');
  assert.equal(notes[1].text, ' 昨日の朝です。\n');
  assert.equal(notes[2].prompt, '回答時の問い');
  assert.deepEqual(session, before);
});

test('比較で原仮説と更新後の仮説、反証、行動、未確認事項を混ぜない', () => {
  const session = interview();
  session.hypothesisDecision = 'contradict';
  Object.assign(session.review, {
    facts: '昨日の対応は5分',
    nextQuestion: '混雑時はどうでしたか？',
    unknown: '混雑時の様子',
    contradiction: '支障はなかった',
    action: '一覧を提示',
    updatedHypothesis: '混雑時だけ時間がかかる',
  });
  assert.deepEqual(summarize(session), {
    decision: '仮説と矛盾',
    notes: [],
    facts: '昨日の対応は5分',
    next: '混雑時はどうでしたか？',
    unknown: '混雑時の様子',
    contradiction: '支障はなかった',
    action: '一覧を提示',
    hypothesis: '原仮説',
    updated: '混雑時だけ時間がかかる',
  });
});
