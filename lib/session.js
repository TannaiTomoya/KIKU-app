import { answerStates, answerStateLabel } from './answer-states.js';
import { noteKinds, hypothesisDecisions, evidenceOptions } from './record-kinds.js';
import { interviewContext } from './issue-candidates.js';
import { topicFor, openingFor } from './topics.js';
import {
  baseQuestions,
  audienceLabel,
  branches,
  categories,
  classifications,
  referrals,
  helps,
  reactionTypes,
  reviewFields,
} from './templates.js';

export const VERSION = 1;
export const STORAGE_KEY = 'kiku.interviews.v1';
export const defaultPreparation = {
  category: 'reception',
  topic: 'food',
  duration: 15,
  hypothesis: '',
  difficulty: 'probing',
  noPitch: false,
  noLeading: false,
};
export const emptyStore = () => ({
  version: VERSION,
  activeSessionId: null,
  sessions: [],
  preparation: { ...defaultPreparation, category: 'customer', topic: 'experience' },
});
export function createSession(preparation, now = new Date().toISOString()) {
  const category = categories.find((c) => c.id === preparation.category);
  if (!validPreparation(preparation)) throw new Error('面談の準備を確認してください。');
  const topic = openingFor(preparation);
  if (!category || !topic || !preparation.noPitch || !preparation.noLeading)
    throw new Error('面談の準備を確認してください。');
  return {
    id: globalThis.crypto.randomUUID(),
    createdAt: now,
    startedAt: now,
    endedAt: null,
    category: category.id,
    ...(category.id === 'custom' ? { audience: preparation.audience?.trim() || '' } : {}),
    topic: topic.id,
    topicLabel: topic.label,
    duration: preparation.duration,
    difficulty: preparation.difficulty,
    originalHypothesis: preparation.hypothesis.trim(),
    phase: 'interview',
    status: 'active',
    currentQuestion: 0,
    refused: false,
    questions: baseQuestions.map((q, i) => ({
      ...q,
      text: i === 0 ? topic.first : q.text,
      hint: i === 0 ? topic.hint : q.hint,
      note: '',
      state: 'todo',
      followUps: [],
    })),
    review: Object.fromEntries(reviewFields.map(([key]) => [key, ''])),
    classification: 'pending',
    referral: 'notAsked',
    reactions: [],
  };
}
export function selectBranch(session, branchId, now = new Date().toISOString()) {
  if (session.refused) return session;
  const branch = branches.find((b) => b.id === branchId);
  if (!branch) return session;
  return retainAnswerPrompts(session, {
    ...session,
    refused: branchId === 'refused',
    questions: session.questions.map((q, i) =>
      i !== session.currentQuestion
        ? q
        : {
            ...q,
            followUps: [
              ...q.followUps,
              {
                id: globalThis.crypto.randomUUID(),
                branchId,
                prompt: branch.prompt,
                note: '',
                createdAt: now,
              },
            ],
          },
    ),
  });
}
export function selectAnswerState(session, state, now = new Date().toISOString()) {
  if (session.refused) return session;
  const choice = answerStates.find((s) => s.id === state);
  if (!choice || session.questions[session.currentQuestion].answerState === state) return session;
  const prompt = questionText(session, session.currentQuestion);
  const next = choice.branch ? selectBranch(session, choice.branch, now) : session;
  return {
    ...next,
    questions: next.questions.map((q, i) =>
      i === session.currentQuestion
        ? {
            ...q,
            answerState: state,
            answerStateHistory: [
              ...(q.answerStateHistory || []),
              { id: crypto.randomUUID(), state, prompt, createdAt: now },
            ],
          }
        : q,
    ),
  };
}
const normalQuestions = [
  '普段、どのような方法で問題なく対応できていますか？',
  '最近その方法で対応した一場面を教えていただけますか？',
  'その場面では、具体的にどのように対応しましたか？',
  'その方法には、どのくらい時間や費用がかかりますか？',
  'その対応には、誰が関わっていますか？',
  'その方法を選んでいる理由を教えていただけますか？',
  '普段の対応について、ほかに伝えておきたいことはありますか？',
];

export function questionText(session, index) {
  if (session.questions[index].answerPrompt !== undefined)
    return session.questions[index].answerPrompt;
  if (session.questions[index].suggestedPrompt !== undefined)
    return session.questions[index].suggestedPrompt;
  const first = session.questions.findIndex((q) =>
    q.followUps.some((f) => f.branchId === 'noProblem'),
  );
  return first >= 0 && index >= first ? normalQuestions[index] : session.questions[index].text;
}

const hasAnswer = (question) => question.note.length > 0 || question.state === 'done';
export const legacyQuestionNotice =
  '回答時の質問文が保存されていない旧記録です。表示中の質問とメモの対応を確認してください。';
export function uncertainQuestionHistory(question) {
  return (
    question.answerPromptUncertain === true ||
    (question.answerPrompt === undefined && hasAnswer(question))
  );
}
function retainAnswerPrompts(current, next) {
  return {
    ...next,
    questions: next.questions.map((question, index) => {
      const previous = current.questions[index];
      if (previous.answerPrompt !== undefined) {
        return {
          ...question,
          answerPrompt: previous.answerPrompt,
          answerPromptUncertain: previous.answerPromptUncertain === true,
        };
      }
      if (hasAnswer(previous) || hasAnswer(question)) {
        return {
          ...question,
          answerPrompt: questionText(current, index),
          answerPromptUncertain: hasAnswer(previous),
        };
      }
      return question;
    }),
  };
}

export function goToReview(session, now = new Date().toISOString()) {
  return { ...session, phase: 'review', endedAt: session.endedAt || now };
}
export function selectTemplateProbe(session, prompt, now = new Date().toISOString()) {
  if (session.refused) return session;
  const category = categories.find((c) => c.id === session.category);
  if (!category?.probes.includes(prompt)) return session;
  return {
    ...session,
    questions: session.questions.map((q, i) =>
      i !== session.currentQuestion
        ? q
        : {
            ...q,
            followUps: [
              ...q.followUps,
              {
                id: globalThis.crypto.randomUUID(),
                branchId: 'template',
                prompt,
                note: '',
                createdAt: now,
              },
            ],
          },
    ),
  };
}
function string(value) {
  return typeof value === 'string';
}
function validDate(value) {
  return string(value) && Number.isFinite(Date.parse(value));
}
export function isRealSession(s) {
  return (s.mode === undefined || s.mode === 'real') && s.practiceScenario === undefined;
}
function hasRefusal(q) {
  return (
    q.answerState === 'refused' ||
    q.answerStateHistory?.some((h) => h.state === 'refused') ||
    q.followUps.some((f) => f.branchId === 'refused')
  );
}
export function isSession(s) {
  return (
    !!s &&
    string(s.id) &&
    validDate(s.createdAt) &&
    validDate(s.startedAt) &&
    (s.endedAt === null || validDate(s.endedAt)) &&
    categories.some((c) => c.id === s.category) &&
    (s.audience === undefined || string(s.audience)) &&
    [10, 15, 30].includes(s.duration) &&
    helps.some((h) => h.id === s.difficulty) &&
    (isRealSession(s) ||
      (s.mode === 'practice' && answerStates.some((a) => a.id === s.practiceScenario))) &&
    (s.hypothesisDecision === undefined ||
      Object.hasOwn(hypothesisDecisions, s.hypothesisDecision)) &&
    (s.evidenceKeys === undefined ||
      (Array.isArray(s.evidenceKeys) && s.evidenceKeys.every(string))) &&
    (s.activeCandidateId === undefined ||
      s.activeCandidateId === null ||
      !!s.issueCandidates?.some((c) => c.id === s.activeCandidateId)) &&
    (s.issueCandidates === undefined ||
      (Array.isArray(s.issueCandidates) &&
        new Set(s.issueCandidates.map((c) => c?.id)).size === s.issueCandidates.length &&
        s.issueCandidates.every(
          (c, index) =>
            c &&
            string(c.id) &&
            string(c.title) &&
            c.title.trim().length > 0 &&
            (c.caseMode === undefined || typeof c.caseMode === 'boolean') &&
            validDate(c.createdAt) &&
            Number.isInteger(c.sourceQuestion) &&
            c.sourceQuestion >= 0 &&
            c.sourceQuestion < 7 &&
            (c.sourceCandidateId === null ||
              s.issueCandidates.slice(0, index).some((p) => p.id === c.sourceCandidateId)) &&
            isSession({
              ...s,
              questions: c.questions,
              currentQuestion: c.currentQuestion,
              issueCandidates: undefined,
              activeCandidateId: undefined,
            }),
        ))) &&
    string(s.originalHypothesis) &&
    (s.topicLabel === undefined || string(s.topicLabel)) &&
    (s.topic === undefined || (!!topicFor(s.category, s.topic) && string(s.topicLabel))) &&
    ['interview', 'review'].includes(s.phase) &&
    ['active', 'completed'].includes(s.status) &&
    Number.isInteger(s.currentQuestion) &&
    s.currentQuestion >= 0 &&
    s.currentQuestion < 7 &&
    typeof s.refused === 'boolean' &&
    Object.hasOwn(classifications, s.classification) &&
    Object.hasOwn(referrals, s.referral) &&
    Array.isArray(s.questions) &&
    s.questions.length === 7 &&
    s.questions.every(
      (q) =>
        q &&
        (q.noteKind === undefined || Object.hasOwn(noteKinds, q.noteKind)) &&
        (q.answerState === undefined || answerStates.some((s) => s.id === q.answerState)) &&
        (q.answerStateHistory === undefined ||
          (Array.isArray(q.answerStateHistory) &&
            q.answerStateHistory.every(
              (h) =>
                h &&
                string(h.id) &&
                answerStates.some((s) => s.id === h.state) &&
                string(h.prompt) &&
                validDate(h.createdAt),
            ))) &&
        (q.suggestedPrompt === undefined || string(q.suggestedPrompt)) &&
        (q.flowKind === undefined ||
          ['concrete', 'noProblem', 'unexpected', 'case'].includes(q.flowKind)) &&
        (q.flowStep === undefined ||
          (Number.isInteger(q.flowStep) && q.flowStep >= 0 && q.flowStep <= 4)) &&
        ['text', 'label', 'hint', 'note'].every((k) => string(q[k])) &&
        (q.answerPrompt === undefined || (string(q.answerPrompt) && q.answerPrompt.length > 0)) &&
        (q.answerPromptUncertain === undefined || typeof q.answerPromptUncertain === 'boolean') &&
        ['todo', 'done', 'skipped', 'later'].includes(q.state) &&
        Array.isArray(q.followUps) &&
        q.followUps.every(
          (f) =>
            f &&
            (f.noteKind === undefined || Object.hasOwn(noteKinds, f.noteKind)) &&
            string(f.id) &&
            (branches.some((b) => b.id === f.branchId) ||
              (f.branchId === 'template' &&
                categories.find((c) => c.id === s.category)?.probes.includes(f.prompt))) &&
            string(f.prompt) &&
            string(f.note) &&
            validDate(f.createdAt),
        ),
    ) &&
    (s.refused || !s.questions.some(hasRefusal)) &&
    s.review &&
    reviewFields.every(
      ([key]) => (key === 'facts' && s.review[key] === undefined) || string(s.review[key]),
    ) &&
    Array.isArray(s.reactions) &&
    s.reactions.every(
      (r) => r && string(r.id) && Object.hasOwn(reactionTypes, r.type) && string(r.text),
    )
  );
}
function validPreparation(p) {
  return (
    !!p &&
    categories.some((c) => c.id === p.category) &&
    [10, 15, 30].includes(p.duration) &&
    string(p.hypothesis) &&
    [p.audience, p.customTopic, p.opening].every((value) => value === undefined || string(value)) &&
    !!topicFor(p.category, p.topic) &&
    helps.some((h) => h.id === p.difficulty) &&
    typeof p.noPitch === 'boolean' &&
    typeof p.noLeading === 'boolean'
  );
}

// Carry over only the interviewer's next question and research context, never a reply or consent.
export function followUpDraft(session) {
  if (!isRealSession(session) || !session.review.nextQuestion.trim()) return null;
  return {
    ...defaultPreparation,
    category: session.category,
    audience: session.audience || '',
    topic: topicFor(session.category, session.topic).id,
    customTopic: session.topic === 'custom' ? session.topicLabel : '',
    duration: session.duration,
    difficulty: session.difficulty,
    hypothesis: session.review.updatedHypothesis.trim() || session.originalHypothesis,
    opening: session.review.nextQuestion.trim(),
  };
}

// Pending removals must be recorded by a confirmed action. A missing local
// record alone must never be interpreted as a command to delete cloud data.
function validSync({ sync, sessions }) {
  if (sync === undefined) return true;
  if (!sync || typeof sync.key !== 'string' || !/^K2\.[A-Za-z0-9_-]{43}$/.test(sync.key))
    return false;
  const { ids, base, removed } = sync;
  if (![ids, base, removed].every(Array.isArray)) return false;
  const tracked = new Set(ids);
  const pending = new Set(removed);
  const records = new Map(sessions.map((row) => [row.id, row]));
  return (
    tracked.size === ids.length &&
    pending.size === removed.length &&
    removed.every((id) => tracked.has(id) && !records.has(id)) &&
    ids.every(
      (id) =>
        string(id) && (pending.has(id) || (records.has(id) && isRealSession(records.get(id)))),
    ) &&
    [base, sync.sent ?? []].every(
      (list) =>
        Array.isArray(list) &&
        new Map(list).size === list.length &&
        list.every(
          (pair) =>
            Array.isArray(pair) &&
            pair.length === 2 &&
            tracked.has(pair[0]) &&
            string(pair[1]) &&
            /^[a-zA-Z0-9_-]{43}$/.test(pair[1]),
        ),
    )
  );
}
function validStore(data) {
  return (
    !!data &&
    data.version === VERSION &&
    Array.isArray(data.sessions) &&
    data.sessions.every(isSession) &&
    new Set(data.sessions.map((s) => s.id)).size === data.sessions.length &&
    (data.activeSessionId == null || data.sessions.some((s) => s.id === data.activeSessionId)) &&
    validSync(data) &&
    validPreparation(data.preparation)
  );
}
export function readStore(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { data: emptyStore(), error: null };
    const data = JSON.parse(raw);
    if (!validStore(data)) throw new Error('invalid');
    return { data, error: null };
  } catch {
    return {
      data: null,
      error:
        '保存データを読み込めませんでした。破損または未対応のバージョンの可能性があります。元のデータは上書きしていません。',
    };
  }
}
export function writeStore(storage, data) {
  // Never overwrite an unreadable or future-version store with an empty one.
  if (readStore(storage).error)
    throw new Error('保存データの確認が必要です。復旧または削除を選んでください。');
  if (!validStore(data)) throw new Error('保存内容を確認してください。');
  const raw = JSON.stringify(data);
  storage.setItem(STORAGE_KEY, raw);
  return raw;
}
export function deleteSession(data, id) {
  return {
    ...data,
    ...(data.sync?.ids.includes(id) && !data.sync.removed.includes(id)
      ? { sync: { ...data.sync, removed: [...data.sync.removed, id] } }
      : {}),
    activeSessionId: data.activeSessionId === id ? null : data.activeSessionId,
    sessions: data.sessions.filter((s) => s.id !== id),
  };
}
export function updateStoredSession(data, next) {
  const current = data.sessions.find((s) => s.id === next.id);
  if (!current) return data;
  const preserved = {
    ...retainAnswerPrompts(current, next),
    issueCandidates: next.issueCandidates?.map((c) => {
      const previous = current.issueCandidates?.find((p) => p.id === c.id);
      return previous
        ? {
            ...c,
            title: previous.title,
            createdAt: previous.createdAt,
            sourceCandidateId: previous.sourceCandidateId,
            sourceQuestion: previous.sourceQuestion,
            questions: retainAnswerPrompts(
              { questions: previous.questions },
              { questions: c.questions },
            ).questions,
          }
        : c;
    }),
    refused: current.refused || next.refused,
    originalHypothesis: current.originalHypothesis,
    category: current.category,
    audience: current.audience,
    mode: current.mode,
    practiceScenario: current.practiceScenario,
    topic: current.topic,
    topicLabel: current.topicLabel,
    createdAt: current.createdAt,
    startedAt: current.startedAt,
  };
  return { ...data, sessions: data.sessions.map((s) => (s.id === next.id ? preserved : s)) };
}
export function clearStore(storage) {
  storage.removeItem(STORAGE_KEY);
}
export function formatDate(value) {
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Tokyo',
  }).format(new Date(value));
}
export function toMarkdown(session) {
  if (!isSession(session)) throw new Error('記録の形式を確認してください。');
  const title = audienceLabel(session);
  const sections = [
    session.mode === 'practice'
      ? '# KIKU 練習記録（架空の面談・実際の調査ではありません）'
      : '# KIKU 面談記録',
    `- 記録の種類: ${session.mode === 'practice' ? '練習（架空）' : '実際の面談'}`,
    `- セッションID: ${session.id}\n- 作成日時: ${formatDate(session.createdAt)}（日本時間）\n- 対象: ${title}\n- 設定時間: ${session.duration}分\n- 状態: ${session.status === 'completed' ? '振り返り済み' : '途中保存'}\n- 回答拒否による終了: ${session.refused ? 'あり' : 'なし'}\n- 苦手な場面: ${helps.find((h) => h.id === session.difficulty).label}`,
    `## 調査テーマ（暫定）\n${session.topicLabel || '旧記録：テーマ未設定'}`,
    `## 面談前の仮説（原文）\n${session.originalHypothesis || '未定（本人の仮説入力なし）'}`,
    '## 質問と回答メモ',
    ...session.questions.map(
      (q, i) =>
        `### ${i + 1}. ${questionText(session, i)}\n元の質問: ${q.text}\n聞き手による分類（本人の発言ではありません）: ${answerStateLabel(q.answerState)}\n${(q.answerStateHistory || []).map((h) => `分類履歴: ${answerStateLabel(h.state)} / 対象の質問: ${h.prompt}`).join('\n')}\n${uncertainQuestionHistory(q) ? legacyQuestionNotice + '\n' : ''}状態: ${{ todo: '未回答', done: '回答済み（事実確認とは別）', skipped: 'スキップ', later: '後で聞く' }[q.state]}\n\nメモの種類: ${noteKinds[q.noteKind || 'unknown']}（事実確認とは別）\n${q.note || '（メモなし）'}${q.followUps.map((f) => `\n\n追加質問: ${f.prompt}\nメモの種類: ${noteKinds[f.noteKind || 'unknown']}\n${f.note || '（メモなし）'}`).join('')}`,
    ),
    ...(session.issueCandidates || []).map((c) => {
      const context = interviewContext({ ...session, activeCandidateId: c.id });
      return (
        `## 別の課題候補（聞き手の整理・事実確認ではありません）：${c.title}\n切替元：${c.sourceCandidateId ? session.issueCandidates.find((p) => p.id === c.sourceCandidateId).title : '当初のテーマ'} / 質問${c.sourceQuestion + 1}\n` +
        c.questions
          .map(
            (q, i) =>
              `\n### ${i + 1}. ${questionText(context, i)}\n聞き手による分類: ${answerStateLabel(q.answerState)}\n回答状態: ${{ todo: '未回答', done: '回答済み（事実確認とは別）', skipped: '未確認（スキップ）', later: '後で聞く' }[q.state]}\nメモの種類: ${noteKinds[q.noteKind || 'unknown']}（事実確認とは別）\n${q.note || '（メモなし）'}${q.followUps.map((f) => `\n追加質問: ${f.prompt}\nメモの種類: ${noteKinds[f.noteKind || 'unknown']}\n${f.note || '（メモなし）'}`).join('')}`,
          )
          .join('\n')
      );
    }),
    `## 仮説についての聞き手の判断\n${hypothesisDecisions[session.hypothesisDecision] || '未選択'}\n根拠メモ：\n${(session.evidenceKeys || []).map((key) => evidenceOptions(session).find((e) => e.key === key)?.label || '参照元のメモは現在空欄です（未確認）').join('\n') || '未指定（根拠未確認）'}`,
    `## 証拠の分類\n${classifications[session.classification]}`,
    ...reviewFields.map(([key, label]) => `## ${label}\n${session.review[key] || '（未記入）'}`),
    `## 言葉と行動の区別\n${session.reactions.length ? session.reactions.map((r) => `- ${reactionTypes[r.type]}: ${r.text || '（未記入）'}`).join('\n') : '（記録なし）'}`,
    `## 紹介の状態\n${referrals[session.referral]}\n紹介の約束は、実際の紹介が確認されるまで未完了です。`,
  ];
  return sections.join('\n\n') + '\n';
}
