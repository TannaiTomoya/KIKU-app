export const answerStates = [
  { id: 'concrete', label: '具体的な出来事がある', branch: 'concrete' },
  { id: 'noProblem', label: '特に困っていない', branch: 'noProblem' },
  { id: 'unexpected', label: '予想と違う課題がある', branch: 'unexpected' },
  { id: 'unknown', label: '内容を確認できなかった' },
  { id: 'refused', label: '回答を断られた', branch: 'refused' },
];
export const answerStateLabel = (id) => answerStates.find((s) => s.id === id)?.label || '未分類';
