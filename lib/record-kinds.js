export const noteKinds = {
  unknown: '種別未設定',
  quote: '本人の発言',
  summary: '聞き手の要約',
  inference: '聞き手の推測',
};
export const hypothesisDecisions = {
  support: '仮説を支持',
  contradict: '仮説と矛盾',
  newIssue: '新しい課題',
  pending: '判断保留',
};
export function evidenceOptions(session) {
  return [
    { id: 'original', title: '当初のテーマ', questions: session.questions },
    ...(session.issueCandidates || []),
  ].flatMap((c) =>
    c.questions.flatMap((q, i) => [
      ...(q.note
        ? [
            {
              key: `${c.id}:${i}`,
              label: `${c.title} / 質問${i + 1}「${q.answerPrompt || q.suggestedPrompt || q.text}」 / ${noteKinds[q.noteKind || 'unknown']}：${q.note}`,
            },
          ]
        : []),
      ...q.followUps
        .filter((f) => f.note)
        .map((f) => ({
          key: `${c.id}:${i}:${f.id}`,
          label: `${c.title} / 追加質問：${f.prompt} / ${noteKinds[f.noteKind || 'unknown']}：${f.note}`,
        })),
    ]),
  );
}
