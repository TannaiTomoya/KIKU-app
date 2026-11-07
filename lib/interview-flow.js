// Guided progress is independent of the participant's words and original questions.
export function nextInterviewStep(session) {
  if (session.refused) return { end: true };
  const q = session.questions[session.currentQuestion];
  const kind = q.answerState || q.flowKind;
  if (!kind) return null;
  if (kind === 'refused' || kind === 'unknown') return { end: true, pending: kind === 'unknown' };
  const step = q.flowStep ?? -1;
  let prompt;
  if (kind === 'case' || (session.caseMode && !['noProblem', 'unexpected'].includes(kind))) {
    if (
      step < 0 ||
      step >= 4 ||
      session.currentQuestion >= 4 ||
      !session.questions[session.currentQuestion + 1]
    )
      return { end: true };
    return {
      index: session.currentQuestion + 1,
      kind: 'case',
      step: step + 1,
      prompt: session.questions[session.currentQuestion + 1].text,
    };
  }
  if (kind === 'noProblem') {
    if (q.flowKind === kind && step >= 1) return { end: true };
    prompt =
      q.flowKind === kind
        ? 'その対応で、最終的にどうなりましたか？'
        : '普段、どのような方法で問題なく対応できていますか？';
  } else if (kind === 'unexpected') {
    const prompts = [
      'そのことについて、最近の具体的な出来事を教えていただけますか？',
      'その場で、実際に何をしましたか？',
      'その対応には、どのくらい時間がかかりましたか？',
      '最終的にどうなりましたか？',
    ];
    const n = q.flowKind === kind ? step + 1 : 0;
    if (n >= prompts.length) return { end: true };
    prompt = prompts[n];
  } else {
    const prompts = [
      'その場で、実際に何をしましたか？',
      'その対応には、どのくらい時間がかかりましたか？',
      '最終的にどうなりましたか？',
    ];
    const n = q.flowKind === kind ? step + 1 : 0;
    if (n >= prompts.length) return { end: true };
    prompt = prompts[n];
  }
  const index = session.questions.findIndex(
    (item, i) =>
      i > session.currentQuestion &&
      !item.note &&
      item.state === 'todo' &&
      !item.answerPrompt &&
      !item.followUps.length &&
      !item.answerState &&
      !(item.answerStateHistory || []).length,
  );
  if (index < 0) return { end: true };
  return { index, prompt, kind, step: q.flowKind === kind ? step + 1 : 0 };
}
export function advanceInterview(session, state = 'done') {
  const next = nextInterviewStep(session);
  if (!next || next.end) return session;
  return {
    ...session,
    currentQuestion: next.index,
    questions: session.questions.map((q, i) =>
      i === next.index
        ? { ...q, suggestedPrompt: next.prompt, flowKind: next.kind, flowStep: next.step }
        : i === session.currentQuestion
          ? { ...q, state }
          : q,
    ),
  };
}
