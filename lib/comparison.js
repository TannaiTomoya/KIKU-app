import { hypothesisDecisions } from './record-kinds.js';
import { isRealSession, questionText, uncertainQuestionHistory } from './session.js';

export function realSessions(sessions) {
  return sessions.filter(isRealSession);
}

function comparisonNotes(session) {
  const evidence = new Set(session.evidenceKeys);
  const notes = [];
  const groups = [
    { id: 'original', title: '当初のテーマ', questions: session.questions },
    ...(session.issueCandidates || []),
  ];

  function append(entry, key, source, prompt) {
    if (!entry.note.trim()) return;
    notes.push({
      key,
      prompt,
      text: entry.note,
      kind: entry.noteKind || 'unknown',
      source,
      selected: evidence.has(key),
    });
  }

  for (const group of groups) {
    group.questions.forEach((question, index) => {
      // Match the source identifiers used by evidenceOptions in the review.
      const key = `${group.id}:${index}`;
      const source = `${group.title} · 質問${index + 1}`;
      const warning = uncertainQuestionHistory(question) ? '（回答時の質問文は未確認）' : '';
      append(question, key, source, questionText(group, index) + warning);
      for (const followUp of question.followUps) {
        append(followUp, `${key}:${followUp.id}`, `${source} · 追加質問`, followUp.prompt);
      }
    });
  }

  return notes.sort((a, b) => Number(b.selected) - Number(a.selected));
}

export function summarize(session) {
  if (!isRealSession(session)) return null;
  const { review } = session;
  return {
    decision: hypothesisDecisions[session.hypothesisDecision] || '未選択',
    notes: comparisonNotes(session),
    facts: review.facts || '',
    next: review.nextQuestion,
    unknown: review.unknown,
    contradiction: review.contradiction,
    action: review.action,
    hypothesis: session.originalHypothesis,
    updated: review.updatedHypothesis,
  };
}
