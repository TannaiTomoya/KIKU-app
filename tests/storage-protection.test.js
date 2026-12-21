import test from 'node:test';
import assert from 'node:assert/strict';
import { createPracticeSession } from '../lib/practice.js';
import {
  emptyStore,
  createSession,
  readStore,
  writeStore,
  selectAnswerState,
  selectBranch,
  updateStoredSession,
  followUpDraft,
} from '../lib/session.js';
import { realSessions, summarize } from '../lib/comparison.js';

const real = () => createSession({ ...emptyStore().preparation, noLeading: true, noPitch: true });
function rejected(data) {
  const input = JSON.stringify(data);
  const storage = { getItem: () => input, setItem: () => assert.fail('破損データを上書きした') };
  assert.ok(readStore(storage).error);
  assert.throws(() => writeStore(storage, emptyStore()), /保存データ/);
  assert.throws(() => writeStore({ ...storage, getItem: () => null }, data), /保存内容/);
}
test('練習フラグの破損時は実面談の比較や下書きへの引き継ぎを拒否する', () => {
  for (const mode of [undefined, 'real']) {
    const s = { ...createPracticeSession(), mode };
    s.review.nextQuestion = '練習用の一問';
    rejected({ ...emptyStore(), sessions: [s] });
    assert.deepEqual(realSessions([s]), []);
    assert.equal(summarize(s), null);
    assert.equal(followUpDraft(s), null);
  }
});
test('辞退の記録があるのに質問可能な状態で保存・復元しない', () => {
  const branch = selectBranch(real(), 'refused');
  const byState = selectAnswerState(real(), 'refused');
  byState.questions[0].followUps = [];
  const byHistory = structuredClone(byState);
  delete byHistory.questions[0].answerState;
  byState.questions[0].answerStateHistory = [];
  for (const s of [branch, byState, byHistory])
    rejected({ ...emptyStore(), sessions: [{ ...s, refused: false }] });
});
test('面談更新で辞退を解除しない', () => {
  const current = selectBranch(real(), 'refused');
  const store = { ...emptyStore(), sessions: [current] };
  const data = updateStoredSession(store, { ...current, refused: false });
  assert.equal(data.sessions[0].refused, true);
});
test('重複した面談IDと存在しない再開先は保存時にも拒否する', () => {
  const s = real();
  rejected({ ...emptyStore(), sessions: [s, s] });
  rejected({ ...emptyStore(), sessions: [s], activeSessionId: 'missing' });
});
