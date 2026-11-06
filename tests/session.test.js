import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY,
  clearStore,
  createSession,
  defaultPreparation,
  deleteSession,
  emptyStore,
  goToReview,
  isSession,
  readStore,
  questionText,
  selectBranch,
  selectAnswerState,
  selectTemplateProbe,
  toMarkdown,
  updateStoredSession,
  writeStore,
} from '../lib/session.js';
const prep = {
  ...defaultPreparation,
  hypothesis: '受付では営業情報の確認に時間がかかっている',
  noPitch: true,
  noLeading: true,
};
const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
};

test('3対象はそれぞれの初期質問と7つの非必須質問を持つ', () => {
  for (const category of ['reception', 'parent', 'restaurant']) {
    const s = createSession({ ...prep, category });
    assert.equal(s.questions.length, 7);
    assert.ok(isSession(s));
    assert.equal(s.questions[0].note, '');
  }
  assert.throws(() => createSession({ ...prep, noLeading: false }));
});
test('A：困っていない回答は対応方法へ分岐し、反証として保存できる', () => {
  let s = selectBranch(createSession(prep), 'noProblem');
  assert.match(s.questions[0].followUps[0].prompt, /問題なく対応/);
  s = goToReview({
    ...s,
    classification: 'contradiction',
    review: { ...s.review, contradiction: '営業情報の確認は必要なく、問題なく案内できていた' },
  });
  assert.match(toMarkdown(s), /営業情報の確認は必要なく/);
  assert.equal(s.classification, 'contradiction');
});
test('B：保護者の日時・行動・時間・結果を区別して保存する', () => {
  const s = createSession({ ...prep, category: 'parent' });
  s.review = {
    ...s.review,
    event: '先週の日曜、店が休み',
    action: '別の店を探した',
    timeCost: '20分、追加支出なし',
    result: '別の店で食べた',
  };
  const markdown = toMarkdown(s);
  for (const value of Object.values(s.review).filter(Boolean)) assert.ok(markdown.includes(value));
});
test('C：飲食店の問題なしを判断保留のまま終了できる', () => {
  const s = goToReview(
    selectBranch(createSession({ ...prep, category: 'restaurant' }), 'noProblem'),
  );
  assert.equal(s.classification, 'pending');
  assert.equal(s.phase, 'review');
  assert.match(toMarkdown(s), /判断保留/);
});
test('D：回答辞退で追加質問を停止し、それまでのメモを失わない', () => {
  let s = createSession(prep);
  s.questions[0].note = 'ここまでは話していただいた';
  s = selectBranch(s, 'refused');
  const refused = s;
  assert.equal(s.refused, true);
  s = selectBranch(s, 'concrete');
  assert.equal(s, refused);
  assert.match(toMarkdown(goToReview(s)), /ここまでは話していただいた/);
});
test('E：紹介の約束は実行済みに自動昇格しない', () => {
  const s = { ...goToReview(createSession(prep)), referral: 'promised' };
  const storage = memoryStorage();
  writeStore(storage, { ...emptyStore(), sessions: [s] });
  assert.equal(readStore(storage).data.sessions[0].referral, 'promised');
  assert.match(toMarkdown(s), /紹介の約束あり（未完了）/);
});
test('F：再読み込み後に回答・追加質問・現在位置・後で聞く状態を復元する', () => {
  let s = selectBranch(createSession(prep), 'concrete');
  s.questions[0].followUps[0].note = '紙の一覧で確認';
  s.questions[0].state = 'later';
  s.currentQuestion = 3;
  const storage = memoryStorage();
  const data = { ...emptyStore(), sessions: [s], preparation: { ...prep } };
  writeStore(storage, data);
  assert.deepEqual(readStore(storage).data, data);
});
test('G：更新後の仮説を保存しても元の仮説と開始日時を上書きできない', () => {
  const s = createSession(prep);
  const data = { ...emptyStore(), sessions: [s] };
  const next = updateStoredSession(data, {
    ...goToReview(s),
    originalHypothesis: '上書きを試みる',
    startedAt: '2020-01-01T00:00:00Z',
    review: { ...s.review, updatedHypothesis: '案内の課題は確認できず、保護者側を検証する' },
  });
  assert.equal(next.sessions[0].originalHypothesis, prep.hypothesis);
  assert.equal(next.sessions[0].startedAt, s.startedAt);
  assert.match(toMarkdown(next.sessions[0]), /保護者側を検証/);
});
test('破損・未知のバージョン・不正な子データを復元せず上書きもしない', () => {
  const broken = [
    '{',
    'null',
    '[]',
    JSON.stringify({ ...emptyStore(), version: 999 }),
    JSON.stringify({ ...emptyStore(), sessions: [{}] }),
    JSON.stringify({ ...emptyStore(), preparation: null }),
    JSON.stringify({ ...emptyStore(), sessions: [{ ...createSession(prep), review: null }] }),
  ];
  for (const raw of broken) {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, raw);
    assert.equal(readStore(storage).data, null);
    assert.throws(() => writeStore(storage, emptyStore()));
    assert.equal(storage.getItem(STORAGE_KEY), raw);
  }
});
test('同じオリジンの無関係なデータと別ブラウザのデータを読まず、削除しない', () => {
  const own = memoryStorage(),
    other = memoryStorage();
  own.setItem('another-app', 'keep');
  other.setItem(STORAGE_KEY, 'private to another browser');
  const a = createSession(prep),
    b = createSession(prep);
  writeStore(own, { ...emptyStore(), sessions: [a, b] });
  const after = deleteSession(readStore(own).data, a.id);
  assert.deepEqual(
    after.sessions.map((s) => s.id),
    [b.id],
  );
  assert.equal(deleteSession(after, 'unrecognized-id').sessions.length, 1);
  clearStore(own);
  assert.equal(own.getItem('another-app'), 'keep');
  assert.equal(other.getItem(STORAGE_KEY), 'private to another browser');
});
test('保存容量不足の失敗を成功扱いしない', () => {
  const storage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.throws(() => writeStore(storage, emptyStore()), /QuotaExceededError/);
});
test('対象別の追加質問は保存・出力でき、辞退後には追加できない', () => {
  const prompt = '営業情報は何を使って確認しましたか？';
  const s = selectTemplateProbe(createSession(prep), prompt);
  assert.equal(s.questions[0].followUps[0].prompt, prompt);
  assert.ok(isSession(s));
  assert.match(toMarkdown(s), /営業情報は何を使って/);
  const refused = selectBranch(s, 'refused');
  assert.equal(selectTemplateProbe(refused, prompt), refused);
  assert.equal(selectTemplateProbe(s, 'テンプレートにない質問'), s);
});

test('問題なしの質問を出力し、元の質問も保持する', () => {
  const original = createSession(prep);
  const changed = selectBranch(original, 'noProblem');
  const markdown = toMarkdown(changed);
  assert.match(markdown, /最近その方法で対応した一場面/);
  assert.ok(markdown.includes('元の質問: ' + original.questions[1].text));
  assert.deepEqual(
    changed.questions.map((q) => q.text),
    original.questions.map((q) => q.text),
  );
});

function saveSession(current, next) {
  return updateStoredSession({ ...emptyStore(), sessions: [current] }, next).sessions[0];
}
test('回答時の質問文を保存し、後から分岐を変更してもメモとの対応を変えない', () => {
  const initial = createSession(prep);
  const original = questionText(initial, 5);
  const answered = saveSession(initial, {
    ...initial,
    questions: initial.questions.map((q, i) => (i === 5 ? { ...q, note: '相談相手は店長' } : q)),
  });
  assert.equal(answered.questions[5].answerPrompt, original);
  const branched = selectBranch(answered, 'noProblem');
  assert.equal(questionText(branched, 5), original);
  assert.match(questionText(branched, 1), /最近その方法/);
  assert.equal(branched.questions[5].note, '相談相手は店長');
  const storage = memoryStorage();
  writeStore(storage, { ...emptyStore(), sessions: [branched] });
  const restored = readStore(storage).data.sessions[0];
  assert.equal(questionText(restored, 5), original);
  assert.ok(toMarkdown(restored).includes('### 6. ' + original));
  const tampered = {
    ...restored,
    questions: restored.questions.map((q, i) => (i === 5 ? { ...q, answerPrompt: '別の質問' } : q)),
  };
  assert.equal(questionText(saveSession(restored, tampered), 5), original);
});
test('分岐後の回答時の質問文と、メモなしで完了した質問文も保持する', () => {
  const initial = selectBranch(createSession(prep), 'noProblem');
  const prompt = questionText(initial, 5);
  const answered = saveSession(initial, {
    ...initial,
    questions: initial.questions.map((q, i) =>
      i === 5 ? { ...q, note: '速く対応できるから' } : i === 2 ? { ...q, state: 'done' } : q,
    ),
  });
  assert.equal(answered.questions[5].answerPrompt, prompt);
  assert.equal(answered.questions[2].answerPrompt, questionText(initial, 2));
  assert.equal(answered.questions[5].answerPromptUncertain, false);
  assert.ok(isSession(answered));
});
test('旧記録の質問文は推測で復元せず、確認案内を残して既存メモを保持する', () => {
  const legacy = createSession(prep);
  legacy.questions[5].note = '以前のメモ';
  assert.ok(isSession(legacy));
  assert.match(toMarkdown(legacy), /回答時の質問文が保存されていない/);
  const changed = selectBranch(legacy, 'noProblem');
  assert.equal(questionText(changed, 5), legacy.questions[5].text);
  assert.equal(changed.questions[5].answerPromptUncertain, true);
  assert.match(toMarkdown(changed), /回答時の質問文が保存されていない/);
  assert.equal(changed.questions[5].note, '以前のメモ');
});
test('質問文履歴の不正な型を保存データとして受け入れない', () => {
  const s = createSession(prep);
  s.questions[0].answerPrompt = 42;
  assert.equal(isSession(s), false);
  s.questions[0].answerPrompt = s.questions[0].text;
  s.questions[0].answerPromptUncertain = 'yes';
  assert.equal(isSession(s), false);
});

test('全対象とテーマで仮説未定のまま開始でき、発言を生成しない', () => {
  for (const category of ['reception', 'parent', 'restaurant'])
    for (const topic of ['food', 'usage', 'daily']) {
      const s = createSession({ ...prep, category, topic, hypothesis: '' });
      assert.equal(s.originalHypothesis, '');
      assert.equal(s.topic, topic);
      assert.ok(s.questions.every((q) => q.note === ''));
      assert.ok(isSession(s));
      assert.match(toMarkdown(s), /未定（本人の仮説入力なし）/);
    }
  assert.throws(() => createSession({ ...prep, topic: 'invalid' }));
  const old = createSession(prep);
  delete old.topic;
  delete old.topicLabel;
  const store = { ...emptyStore(), sessions: [old] };
  delete store.preparation.topic;
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify(store));
  assert.equal(readStore(storage).error, null);
  assert.equal(readStore(storage).data.sessions[0].originalHypothesis, prep.hypothesis);
});

test('回答状態5択は本人発言を生成せず、分類履歴を別保存して復元する', () => {
  for (const state of ['concrete', 'noProblem', 'unexpected', 'unknown', 'refused']) {
    const initial = createSession(prep);
    const next = selectAnswerState(initial, state);
    assert.equal(next.questions[0].note, '');
    assert.equal(next.questions[0].answerState, state);
    assert.equal(next.questions[0].answerStateHistory[0].prompt, questionText(initial, 0));
    assert.equal(next.originalHypothesis, initial.originalHypothesis);
    assert.equal(next.classification, 'pending');
    assert.ok(isSession(next));
    const storage = memoryStorage();
    writeStore(storage, { ...emptyStore(), sessions: [next] });
    assert.equal(readStore(storage).data.sessions[0].questions[0].answerState, state);
    assert.match(toMarkdown(next), /聞き手による分類（本人の発言ではありません）/);
    assert.ok(next.questions.every((q) => q.note === ''));
    assert.equal(selectAnswerState(next, state), next);
    if (state === 'refused') assert.equal(selectAnswerState(next, 'concrete'), next);
  }
  const legacy = selectBranch(createSession(prep), 'abstract');
  const next = selectAnswerState(legacy, 'unknown');
  assert.deepEqual(next.questions[0].followUps, legacy.questions[0].followUps);
  assert.equal(selectAnswerState(next, 'invalid'), next);
  next.questions[0].answerState = 'invalid';
  assert.equal(isSession(next), false);
});

test('簡易振り返りは旧詳細を保持し、旧記録に事実を推測で補わない', () => {
  const s = createSession(prep);
  delete s.review.facts;
  s.review.quote = '以前の本人発言';
  s.review.timeCost = '20分';
  s.review.contradiction = '反証';
  const storage = memoryStorage();
  writeStore(storage, { ...emptyStore(), sessions: [s] });
  const old = readStore(storage).data.sessions[0];
  assert.ok(isSession(old));
  assert.equal(old.review.facts, undefined);
  const next = updateStoredSession(
    { ...emptyStore(), sessions: [old] },
    {
      ...old,
      review: { ...old.review, facts: '確認した事実', unknown: '未確認', nextQuestion: '次の一問' },
    },
  ).sessions[0];
  assert.equal(next.review.quote, '以前の本人発言');
  assert.equal(next.review.timeCost, '20分');
  assert.equal(next.review.contradiction, '反証');
  for (const value of ['確認した事実', '未確認', '次の一問', '以前の本人発言', '20分', '反証'])
    assert.ok(toMarkdown(next).includes(value));
  const invalid = { ...s, review: { ...s.review, facts: 42 } };
  assert.equal(isSession(invalid), false);
});
