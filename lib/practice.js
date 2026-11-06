import { createSession, defaultPreparation } from './session.js';
import { answerStates } from './answer-states.js';
export function createPracticeSession(scenario = 'concrete') {
  if (!answerStates.some((s) => s.id === scenario))
    throw new Error('練習シナリオを確認してください。');
  return {
    ...createSession({ ...defaultPreparation, noPitch: true, noLeading: true }),
    mode: 'practice',
    practiceScenario: scenario,
  };
}
export function practiceReply(session) {
  const q = session.questions[session.currentQuestion];
  const scenario = session.practiceScenario;
  if (scenario === 'unknown') return 'すみません、最近のことはよく覚えていません。';
  if (scenario === 'refused') return 'そのことについては、今はお話ししたくありません。';
  if (scenario === 'noProblem')
    return q.flowStep === 1
      ? 'その案内で、お客様はお店を選べました。'
      : '紙の一覧を見せて案内しているので、今のところ問題なく対応できています。';
  if (q.flowStep === 3 || (scenario === 'concrete' && q.flowStep === 2))
    return '最後はお客様が行くお店を決められました。';
  if (q.flowStep === 2 || (scenario === 'concrete' && q.flowStep === 1))
    return 'その案内には、だいたい5分かかりました。';
  if (q.flowStep === 1 || (scenario === 'concrete' && q.flowStep === 0))
    return '手元の一覧を見せ、分からない点は担当の職員に確認しました。';
  return scenario === 'unexpected'
    ? '食事の案内より、休憩できる場所を聞かれたときの方が気になりました。昨日も聞かれました。'
    : '昨日、親子連れの方から食事場所を聞かれ、手元の情報を確認しながら案内しました。';
}
