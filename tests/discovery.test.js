import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSession,
  defaultPreparation,
  emptyStore,
  updateStoredSession,
  isSession,
  toMarkdown,
  selectAnswerState,
} from '../lib/session.js';
import {
  addIssueCandidate,
  interviewContext,
  updateInterviewContext,
} from '../lib/issue-candidates.js';
import { advanceInterview, nextInterviewStep } from '../lib/interview-flow.js';
const initial = () =>
  createSession({
    ...defaultPreparation,
    hypothesis: '食事案内の仮説',
    noPitch: true,
    noLeading: true,
  });
const update = (s, next) =>
  updateStoredSession({ ...emptyStore(), sessions: [s] }, next).sessions[0];
test('別課題を複数保存しても元の仮説と回答を変えず、質問文を保持する', () => {
  let s = initial();
  s.questions[0].note = '食事の案内';
  s = addIssueCandidate(s, '道案内');
  const id = s.activeCandidateId;
  let c = interviewContext(s);
  c.questions = c.questions.map((q, i) =>
    i === 0 ? { ...q, note: '昨日', noteKind: 'quote' } : q,
  );
  s = update(s, updateInterviewContext(s, c));
  const prompt = s.issueCandidates[0].questions[0].answerPrompt;
  c = interviewContext(s);
  c.questions = c.questions.map((q, i) =>
    i === 0 ? { ...q, answerPrompt: '改変', note: '昨日の道案内' } : q,
  );
  s = update(s, updateInterviewContext(s, c));
  assert.equal(s.issueCandidates[0].questions[0].answerPrompt, prompt);
  s = addIssueCandidate(s, '別の話');
  assert.equal(s.issueCandidates.length, 2);
  assert.equal(s.issueCandidates[1].sourceCandidateId, id);
  assert.equal(s.questions[0].note, '食事の案内');
  assert.equal(s.originalHypothesis, '食事案内の仮説');
  assert.ok(isSession(JSON.parse(JSON.stringify(s))));
  assert.match(toMarkdown(s), /道案内/);
  assert.match(toMarkdown(s), /昨日の道案内/);
  assert.equal(addIssueCandidate({ ...s, refused: true }, '禁止').issueCandidates.length, 2);
});
test('一事例の5問は不明を飛ばせて、元の7問を強制しない', () => {
  let s = addIssueCandidate(initial(), '道案内');
  for (let i = 0; i < 4; i++) {
    const c = interviewContext(s);
    assert.equal(c.currentQuestion, i);
    s = update(s, updateInterviewContext(s, advanceInterview(c, 'skipped')));
    assert.ok(isSession(s));
    assert.equal(s.issueCandidates[0].questions[i].state, 'skipped');
  }
  assert.equal(nextInterviewStep(interviewContext(s)).end, true);
  assert.equal(s.questions[0].state, 'todo');
  const refused = selectAnswerState(interviewContext(s), 'refused');
  assert.equal(nextInterviewStep(refused).end, true);
});
test('旧メモを事実や発言と推測せず、不正な種別と課題参照を拒否する', () => {
  const s = initial();
  s.questions[0].note = '旧メモ';
  assert.match(toMarkdown(s), /種別未設定/);
  assert.doesNotMatch(toMarkdown(s), /状態: 確認済み/);
  assert.equal(
    isSession({
      ...s,
      questions: s.questions.map((q, i) => (i === 0 ? { ...q, noteKind: 'fact' } : q)),
    }),
    false,
  );
  assert.equal(isSession({ ...s, activeCandidateId: 'missing' }), false);
  const next = addIssueCandidate(s, '道案内');
  next.issueCandidates[0].questions[0].noteKind = 'fact';
  assert.equal(isSession(next), false);
});
test('仮説の判断と根拠は明示選択したメモのみ出力し原仮説を守る', () => {
  const s = initial();
  s.questions[0].note = '発言';
  s.questions[0].noteKind = 'summary';
  const next = update(s, {
    ...s,
    originalHypothesis: '上書き',
    hypothesisDecision: 'pending',
    evidenceKeys: ['original:0'],
  });
  assert.equal(next.originalHypothesis, s.originalHypothesis);
  assert.match(toMarkdown(next), /判断保留/);
  assert.match(toMarkdown(next), /聞き手の要約：発言/);
  assert.equal(isSession({ ...s, hypothesisDecision: 'confirmed' }), false);
});
test('課題の一事例モードを当初テーマへ漏らさず、詳細7問でも範囲外を参照しない', () => {
  let s = addIssueCandidate(initial(), '道案内');
  s = updateInterviewContext(s, interviewContext(s));
  assert.equal(interviewContext({ ...s, activeCandidateId: null }).caseMode, undefined);
  let c = { ...interviewContext(s), currentQuestion: 6 };
  c = selectAnswerState(c, 'concrete');
  assert.equal(nextInterviewStep(c).end, true);
});
