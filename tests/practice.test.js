import test from 'node:test';
import assert from 'node:assert/strict';
import { createPracticeSession, practiceReply } from '../lib/practice.js';
import { nextInterviewStep, advanceInterview } from '../lib/interview-flow.js';
import {
  createSession,
  defaultPreparation,
  selectAnswerState,
  isSession,
  toMarkdown,
  updateStoredSession,
  emptyStore,
} from '../lib/session.js';
test('5つの架空シナリオは実際と同じ分類・進行で練習できる', () => {
  for (const scenario of ['concrete', 'noProblem', 'unexpected', 'unknown', 'refused']) {
    let s = createPracticeSession(scenario);
    assert.ok(isSession(s));
    assert.equal(s.mode, 'practice');
    assert.ok(practiceReply(s));
    assert.match(toMarkdown(s), /練習記録（架空/);
    assert.ok(s.questions.every((q) => q.note === ''));
    s = selectAnswerState(s, scenario);
    let count = 0;
    while (!nextInterviewStep(s).end) {
      s = advanceInterview(s);
      assert.ok(practiceReply(s));
      assert.ok(++count < 7);
    }
  }
  assert.throws(() => createPracticeSession('invalid'));
});
test('旧記録は実記録のままで練習モードへ書き換わらない', () => {
  const real = createSession({ ...defaultPreparation, noPitch: true, noLeading: true });
  assert.match(toMarkdown(real), /記録の種類: 実際の面談/);
  const next = updateStoredSession(
    { ...emptyStore(), sessions: [real] },
    { ...real, mode: 'practice', practiceScenario: 'concrete' },
  ).sessions[0];
  assert.equal(next.mode, undefined);
  const practice = createPracticeSession();
  assert.notEqual(createPracticeSession().id, practice.id);
  assert.equal(isSession({ ...practice, practiceScenario: 'invalid' }), false);
});
