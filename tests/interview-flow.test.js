import test from 'node:test';
import assert from 'node:assert/strict';
import { nextInterviewStep, advanceInterview } from '../lib/interview-flow.js';
import {
  createSession,
  defaultPreparation,
  selectAnswerState,
  questionText,
  toMarkdown,
  isSession,
} from '../lib/session.js';
const initial = () => createSession({ ...defaultPreparation, noPitch: true, noLeading: true });
test('5状態の案内が有限で、問題なしに損失を要求せず終了できる', () => {
  for (const state of ['concrete', 'noProblem', 'unexpected', 'unknown', 'refused']) {
    let s = selectAnswerState(initial(), state);
    let count = 0;
    while (!nextInterviewStep(s).end) {
      const next = nextInterviewStep(s);
      if (state === 'noProblem') assert.doesNotMatch(next.prompt, /費用|損失|困った/);
      s = advanceInterview(s);
      assert.ok(isSession(s));
      assert.equal(questionText(s, s.currentQuestion), next.prompt);
      assert.ok(toMarkdown(s).includes(next.prompt));
      assert.ok(++count < 7);
    }
    if (state === 'unknown' || state === 'refused') assert.equal(count, 0);
  }
});
test('回答済みの質問を案内先として上書きせず、発言を生成しない', () => {
  let s = initial();
  s.questions[1].note = '以前の発言';
  s = selectAnswerState(s, 'concrete');
  const next = advanceInterview(s);
  assert.equal(next.currentQuestion, 2);
  assert.equal(next.questions[1].note, '以前の発言');
  assert.equal(next.questions[2].note, '');
  assert.equal(advanceInterview(selectAnswerState(initial(), 'refused')).refused, true);
});

test('メモ空欄でも分類した質問を別の案内で上書きしない', () => {
  let s = { ...initial(), currentQuestion: 1 };
  s = selectAnswerState(s, 'unknown');
  s = selectAnswerState({ ...s, currentQuestion: 0 }, 'concrete');
  const next = advanceInterview(s);
  assert.equal(next.currentQuestion, 2);
  assert.deepEqual(next.questions[1], s.questions[1]);
});
