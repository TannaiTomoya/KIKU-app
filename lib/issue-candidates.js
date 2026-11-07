import { baseQuestions } from './templates.js';

export function interviewContext(session) {
  const candidate = session.issueCandidates?.find((c) => c.id === session.activeCandidateId);
  return candidate
    ? {
        ...session,
        questions: candidate.questions,
        caseMode: candidate.caseMode,
        currentQuestion: candidate.currentQuestion,
      }
    : session;
}
export function updateInterviewContext(session, next) {
  if (!session.activeCandidateId) return next;
  return {
    ...next,
    caseMode: undefined,
    questions: session.questions,
    currentQuestion: session.currentQuestion,
    issueCandidates: session.issueCandidates.map((c) =>
      c.id === session.activeCandidateId
        ? { ...c, questions: next.questions, currentQuestion: next.currentQuestion }
        : c,
    ),
  };
}
export const casePrompts = [
  'その出来事は、いつのことですか？',
  'そのとき、何が起きましたか？',
  'その場で、実際に何をしましたか？',
  '何分くらいかかりましたか？ 分からなければ飛ばせます。',
  '最終的にどうなりましたか？',
];
export function addIssueCandidate(session, title, now = new Date().toISOString(), caseMode = true) {
  if (session.refused || !title.trim()) return session;
  const current = interviewContext(session);
  const candidate = {
    caseMode,
    id: crypto.randomUUID(),
    title: title.trim(),
    createdAt: now,
    sourceCandidateId: session.activeCandidateId || null,
    sourceQuestion: current.currentQuestion,
    currentQuestion: 0,
    questions: baseQuestions.map((q, i) => ({
      ...q,
      text: caseMode && i < 5 ? casePrompts[i] : q.text,
      ...(caseMode && i < 5 ? { flowKind: 'case', flowStep: i } : {}),
      note: '',
      state: 'todo',
      followUps: [],
    })),
  };
  return {
    ...session,
    issueCandidates: [...(session.issueCandidates || []), candidate],
    activeCandidateId: candidate.id,
  };
}
