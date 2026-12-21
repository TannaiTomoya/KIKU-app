import test from 'node:test';
import assert from 'node:assert/strict';
import { createPracticeSession } from '../lib/practice.js';
import {
  STORAGE_KEY,
  createSession,
  emptyStore,
  followUpDraft,
  isSession,
  questionText,
  readStore,
  selectTemplateProbe,
  toMarkdown,
  updateStoredSession,
  writeStore,
} from '../lib/session.js';
import { audienceLabel, categories } from '../lib/templates.js';
import { openingFor, topicFor, topicsFor } from '../lib/topics.js';

function memoryStorage() {
  const items = new Map();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  };
}

const confirmed = { noPitch: true, noLeading: true };
const custom = {
  ...emptyStore().preparation,
  category: 'custom',
  audience: '  会場の設営担当者　',
  topic: 'custom',
  customTopic: '　備品の受け渡し ',
  opening: ' 前回、誰から何を受け取りましたか？ ',
  duration: 30,
  difficulty: 'silence',
  hypothesis: '搬入に時間がかかる',
};

test('新規ブラウザは顧客の利用体験から始め、練習は受付職員の架空の面談として扱う', () => {
  const { data } = readStore(memoryStorage());
  assert.equal(data.preparation.category, 'customer');
  assert.equal(data.preparation.topic, 'experience');
  assert.equal(data.preparation.noPitch, false);
  assert.equal(data.preparation.noLeading, false);
  const practice = createPracticeSession();
  assert.equal(practice.category, 'reception');
  assert.equal(practice.topic, 'food');
  assert.equal(practice.mode, 'practice');
});

test('各対象で選べる全テーマの最初の質問がプレビューと一致し、対象別の追加質問も使える', () => {
  const common = ['experience', 'choice', 'friction', 'daily', 'usage', 'custom'];
  const legacy = ['food', 'usage', 'daily', 'custom'];
  for (const id of ['customer', 'team', 'partner', 'custom', 'reception', 'parent', 'restaurant']) {
    assert.ok(categories.some((c) => c.id === id));
  }
  for (const { id: category, probes } of categories) {
    const topics = topicsFor(category);
    const required = ['reception', 'parent', 'restaurant'].includes(category) ? legacy : common;
    for (const id of required)
      assert.ok(
        topics.some((t) => t.id === id),
        category + '/' + id,
      );
    for (const { id: topic, label } of topics) {
      const preparation = { ...emptyStore().preparation, category, topic, ...confirmed };
      const preview = openingFor(preparation);
      const session = createSession(preparation);
      assert.equal(session.topicLabel, label);
      assert.match(preview.first, /\S/);
      assert.equal(questionText(session, 0), preview.first);
      assert.ok(session.questions.every((q) => q.note === ''));
      const next = selectTemplateProbe(session, probes[0]);
      assert.equal(next.questions[0].followUps[0].prompt, probes[0]);
      assert.ok(isSession(next));
    }
  }
  assert.equal(topicFor('customer', 'food'), null);
  assert.equal(topicFor('reception', 'choice'), null);
  assert.equal(topicFor('constructor', 'experience'), null);
});

test('自由入力の対象・テーマ・最初の一問を下書きから復元し、面談とMarkdownに反映する', () => {
  const storage = memoryStorage();
  assert.match(openingFor({ ...custom, opening: ' ' }).first, /備品の受け渡し/);
  writeStore(storage, { ...emptyStore(), preparation: custom });
  const { preparation } = readStore(storage).data;
  assert.deepEqual(preparation, custom);
  const session = createSession({ ...preparation, ...confirmed });
  writeStore(storage, { ...emptyStore(), sessions: [session] });
  const data = readStore(storage).data;
  const [saved] = data.sessions;
  assert.equal(audienceLabel(saved), '会場の設営担当者');
  assert.equal(saved.topicLabel, '備品の受け渡し');
  assert.equal(questionText(saved, 0), custom.opening.trim());
  const markdown = toMarkdown(saved);
  assert.match(markdown, /対象: 会場の設営担当者/);
  assert.match(markdown, /備品の受け渡し/);
  assert.match(markdown, /1\. 前回、誰から何を受け取りましたか？/);
  const edited = updateStoredSession(data, {
    ...saved,
    category: 'customer',
    audience: '別の対象',
    topic: 'choice',
    topicLabel: '別のテーマ',
  }).sessions[0];
  assert.equal(edited.category, saved.category);
  assert.equal(edited.audience, saved.audience);
  assert.equal(edited.topic, saved.topic);
  assert.equal(edited.topicLabel, saved.topicLabel);
});

test('次の下書きは検証の文脈を引き継ぎ、回答や確認チェックを引き継がない', () => {
  const session = createSession({ ...custom, ...confirmed });
  session.questions[0].note = '前の回答';
  session.review.facts = '前の振り返り';
  session.review.nextQuestion = ' 直近の搬入に何分かかりましたか？ ';
  session.review.updatedHypothesis = ' 受け渡しに時間がかかる ';
  const before = structuredClone(session);
  const draft = followUpDraft(session);
  assert.deepEqual(draft, {
    ...custom,
    audience: '会場の設営担当者',
    customTopic: '備品の受け渡し',
    opening: '直近の搬入に何分かかりましたか？',
    hypothesis: '受け渡しに時間がかかる',
    noPitch: false,
    noLeading: false,
  });
  assert.deepEqual(session, before);
  assert.throws(() => createSession(draft));
  const next = createSession({ ...draft, ...confirmed });
  assert.equal(questionText(next, 0), draft.opening);
  assert.equal(next.originalHypothesis, draft.hypothesis);
  assert.equal(next.questions[0].note, '');
  assert.equal(next.review.facts, '');
});

test('練習と次の質問が空欄の面談から下書きを作らず、仮説更新がなければ元の仮説を使う', () => {
  const practice = createPracticeSession();
  practice.review.nextQuestion = '架空の一問';
  assert.equal(followUpDraft(practice), null);
  const session = createSession({ ...custom, ...confirmed });
  session.review.nextQuestion = '　\n';
  assert.equal(followUpDraft(session), null);
  session.review.nextQuestion = '次の一問';
  session.review.updatedHypothesis = ' ';
  assert.equal(followUpDraft(session).hypothesis, session.originalHypothesis);
});

test('自由入力欄が破損した下書きや面談を読み書きせず、元データを保護する', () => {
  const session = createSession({ ...custom, ...confirmed });
  const invalid = [
    ...['audience', 'customTopic', 'opening'].map((key) => ({
      ...emptyStore(),
      preparation: { ...custom, [key]: { broken: true } },
    })),
    { ...emptyStore(), sessions: [{ ...session, audience: 42 }] },
    { ...emptyStore(), sessions: [{ ...session, topic: undefined, topicLabel: { broken: true } }] },
  ];
  for (const data of invalid) {
    const storage = memoryStorage();
    assert.throws(() => writeStore(storage, data));
    assert.equal(storage.getItem(STORAGE_KEY), null);
    const raw = JSON.stringify(data);
    storage.setItem(STORAGE_KEY, raw);
    assert.ok(readStore(storage).error);
    assert.throws(() => writeStore(storage, emptyStore()));
    assert.equal(storage.getItem(STORAGE_KEY), raw);
  }
});
