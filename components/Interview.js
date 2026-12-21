'use client';
import { useEffect, useRef, useState } from 'react';
import {
  audienceLabel,
  categories,
  branches,
  helps,
  introduction,
  referralScript,
  referrals,
} from '../lib/templates.js';
import {
  questionText,
  selectAnswerState,
  selectBranch,
  selectTemplateProbe,
  uncertainQuestionHistory,
  legacyQuestionNotice,
} from '../lib/session.js';
import {
  addIssueCandidate,
  interviewContext,
  updateInterviewContext,
} from '../lib/issue-candidates.js';
import NoteKind from './NoteKind.js';
import { answerStates } from '../lib/answer-states.js';
import { practiceReply } from '../lib/practice.js';
import { nextInterviewStep, advanceInterview } from '../lib/interview-flow.js';
import { Button, Field, Icon } from './ui.js';

export default function Interview({
  session,
  onUpdate: updateSession,
  onFinish,
  onSave,
  onRestart,
}) {
  const s = interviewContext(session);
  const onUpdate = (next) => updateSession(updateInterviewContext(session, next));
  const [candidateTitle, setCandidateTitle] = useState('');
  const [candidateOpen, setCandidateOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = Math.max(
    0,
    Math.floor(((s.endedAt ? Date.parse(s.endedAt) : now) - Date.parse(s.startedAt)) / 1000),
  );
  const timeLabel = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const questionRef = useRef(null);
  const questionKey = `${session.activeCandidateId || 'original'}:${s.currentQuestion}`;
  const previousQuestion = useRef(questionKey);
  const noProblem = questionText(s, s.currentQuestion) !== s.questions[s.currentQuestion].text;
  const q = s.questions[s.currentQuestion];
  const recommendation = nextInterviewStep(s);
  useEffect(() => {
    if (previousQuestion.current !== questionKey) {
      const header = document.querySelector('.sidebar');
      const offset =
        header && getComputedStyle(header).position === 'sticky'
          ? header.getBoundingClientRect().height + 16
          : 90;
      if (questionRef.current)
        questionRef.current.style.scrollMarginTop = `${Math.max(90, offset)}px`;
      questionRef.current?.focus({ preventScroll: true });
      questionRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      previousQuestion.current = questionKey;
    }
  }, [questionKey]);
  const preferred = helps.find((h) => h.id === s.difficulty);
  const category = categories.find((c) => c.id === s.category);
  const sortedHelp = [preferred, ...helps.filter((h) => h.id !== preferred.id)];
  const updateQuestion = (patch) =>
    onUpdate({
      ...s,
      questions: s.questions.map((item, i) =>
        i === s.currentQuestion ? { ...item, ...patch } : item,
      ),
    });
  function navigate(state) {
    if ((state === 'done' || s.caseMode) && recommendation) {
      if (recommendation.end) {
        if (s.caseMode) updateQuestion({ state });
        onFinish();
      } else onUpdate(advanceInterview(s, state));
      return;
    }
    const questions = s.questions.map((item, i) =>
      i === s.currentQuestion ? { ...item, state } : item,
    );
    if (s.currentQuestion < 6)
      onUpdate({ ...s, questions, currentQuestion: s.currentQuestion + 1 });
    else onUpdate({ ...s, questions });
  }
  return (
    <>
      <div className="interview-top">
        <div>
          <div className="eyebrow">INTERVIEW</div>
          <h1>面談中</h1>
          <p className="subtle">
            {audienceLabel(s)} <span className="dot-separator">·</span>{' '}
            {s.topicLabel || 'テーマ未設定'}
          </p>
        </div>
        <div
          className={`timer ${elapsed >= s.duration * 60 ? 'time-up' : ''}`}
          aria-label={`経過時間 ${timeLabel}`}
        >
          <Icon name="clock" size={18} />
          <strong>{timeLabel}</strong>
          <span>/ {s.duration}分</span>
          {elapsed >= s.duration * 60 && <small>そろそろ締めくくりましょう</small>}
        </div>
      </div>
      <div className="interview-layout">
        <div className="interview-main">
          {!s.refused && (
            <div className="mobile-support">
              <Button
                variant="help-button"
                icon="help"
                onClick={() => setHelpOpen(!helpOpen)}
                aria-expanded={helpOpen}
              >
                困ったとき
                <Icon name={helpOpen ? 'close' : 'plus'} size={16} />
              </Button>
              <Button variant="secondary" onClick={onFinish}>
                ここで振り返る
              </Button>

              {helpOpen && (
                <div className="help-list">
                  {sortedHelp.map((h) => (
                    <details key={h.id} open={h.id === preferred.id}>
                      <summary>{h.scene}</summary>
                      <p>「{h.text}」</p>
                    </details>
                  ))}
                </div>
              )}
            </div>
          )}
          {s.refused ? (
            <div className="card refusal-card">
              <span className="large-icon">
                <Icon name="leaf" size={30} />
              </span>
              <div className="eyebrow">THANK YOU FOR YOUR TIME</div>
              <h2>ここで、面談を終えましょう。</h2>
              <blockquote>「承知しました。お時間をいただき、ありがとうございます。」</blockquote>
              <p>これ以上の質問はせず、途中までのメモを残せます。</p>
              <Button onClick={onFinish}>
                メモを保存して振り返りへ
                <Icon name="arrow" size={18} />
              </Button>
            </div>
          ) : (
            <>
              <section className="card question-card">
                <div className="question-card-top">
                  <span className="eyebrow">
                    QUESTION {String(s.currentQuestion + 1).padStart(2, '0')}{' '}
                    <span className="muted">/ {s.caseMode ? '05（一事例）' : '07'}</span>
                  </span>
                  <button className="text-button" onClick={() => setIntroOpen(!introOpen)}>
                    <Icon name="message" size={15} />
                    導入の台本{introOpen ? 'を閉じる' : ''}
                  </button>
                </div>
                {introOpen && (
                  <div className="script-box">
                    <p className="script-label">最初に読み上げることば</p>
                    <p>{introduction}</p>
                  </div>
                )}
                <h2 ref={questionRef} tabIndex={-1} className="main-question">
                  {questionText(s, s.currentQuestion)}
                </h2>
                <p className="question-hint">
                  <Icon name="leaf" size={16} />
                  {noProblem
                    ? '一つの場面を聞きます。分からないことは飛ばし、いつでも終了できます。'
                    : q.hint}
                </p>
                {s.mode === 'practice' && (
                  <div className="practice-answer">
                    <h3>架空の受付職員の回答例（練習）</h3>
                    <p>{practiceReply(s)}</p>
                    <p className="subtle">
                      回答を聞いたつもりで下の5択を選び、「おすすめの質問へ」で進みます。メモは任意です。振り返りも練習できます。
                    </p>
                    <Button variant="text" onClick={onRestart}>
                      練習を最初から（新しい練習記録）
                    </Button>
                  </div>
                )}
                <NoteKind
                  id="answer-note-kind"
                  value={q.noteKind}
                  onChange={(noteKind) => updateQuestion({ noteKind })}
                />
                <Field
                  id="answer-note"
                  label="相手の回答メモ"
                  hint={uncertainQuestionHistory(q) ? legacyQuestionNotice : undefined}
                  placeholder="相手の言葉や、起きたことをそのまま。箇条書きでも大丈夫です。"
                  value={q.note}
                  onChange={(note) => updateQuestion({ note })}
                  rows={4}
                />
                <div className="question-footer">
                  <Button
                    variant="text"
                    icon="back"
                    disabled={s.currentQuestion === 0}
                    onClick={() => onUpdate({ ...s, currentQuestion: s.currentQuestion - 1 })}
                  >
                    前へ
                  </Button>
                  <div className="question-actions">
                    <Button variant="text" onClick={() => navigate('skipped')}>
                      {s.caseMode ? '分からない・飛ばす' : '飛ばす'}
                    </Button>
                    <Button variant="secondary" icon="flag" onClick={() => navigate('later')}>
                      後で聞く
                    </Button>
                    {s.currentQuestion < 6 ? (
                      <Button onClick={() => navigate('done')}>
                        次の質問
                        <Icon name="arrow" size={16} />
                      </Button>
                    ) : (
                      <Button
                        onClick={() => {
                          onUpdate({
                            ...s,
                            questions: s.questions.map((item, i) =>
                              i === s.currentQuestion ? { ...item, state: 'done' } : item,
                            ),
                          });
                        }}
                      >
                        この質問を完了
                        <Icon name="check" size={16} />
                      </Button>
                    )}
                  </div>
                </div>
              </section>
              <section className="card branch-card">
                <div className="aside-title">
                  <Icon name="message" />
                  <h2>回答の状態を記録</h2>
                  <span className="optional">任意</span>
                </div>
                <p className="subtle">
                  聞き手による分類です。本人の発言は上の任意メモに、そのまま残せます。
                </p>
                <div
                  className="branch-options answer-state-options"
                  role="group"
                  aria-label="聞き手による回答状態の分類"
                >
                  {answerStates.map((choice) => (
                    <button
                      key={choice.id}
                      aria-pressed={q.answerState === choice.id}
                      className={q.answerState === choice.id ? 'selected' : ''}
                      onClick={() => onUpdate(selectAnswerState(s, choice.id))}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
                {q.answerState === 'unknown' && (
                  <p role="status">
                    確認できなかった内容は保留にできます。無理に質問せず、次へ進むか面談を終了できます。
                  </p>
                )}
                {recommendation && (
                  <div className="follow-up guided-next" role="status">
                    <h3>{recommendation.end ? 'ここで整理して終えられます' : '次に聞く一問'}</h3>
                    <p>
                      {recommendation.end
                        ? '全問を聞く必要はありません。分からないことは保留のまま残せます。'
                        : recommendation.prompt}
                    </p>
                    <Button
                      onClick={() =>
                        recommendation.end ? navigate('done') : onUpdate(advanceInterview(s))
                      }
                    >
                      {recommendation.end ? '保留・保存して振り返る' : 'おすすめの質問へ'}
                    </Button>
                    {!recommendation.end && (
                      <Button variant="text" onClick={onFinish}>
                        これ以上聞かずに振り返る
                      </Button>
                    )}
                  </div>
                )}
                <details className="detailed-question-support">
                  <summary>詳しい質問支援（従来の7分岐）</summary>
                  <div className="branch-options">
                    {branches.map((b) => (
                      <button
                        className={`${q.followUps.at(-1)?.branchId === b.id ? 'selected' : ''} ${b.id === 'refused' ? 'refusal-choice' : ''}`}
                        key={b.id}
                        onClick={() => onUpdate(selectBranch(s, b.id))}
                      >
                        {b.label}
                        <Icon name={b.id === 'refused' ? 'close' : 'plus'} size={14} />
                      </button>
                    ))}
                  </div>
                </details>
                <details className="template-probes">
                  <summary>{category.label}向けの質問例を開く</summary>
                  <p className="subtle">
                    相手がその経験を話したときに使います。困っていなければ、課題を作る必要はありません。
                  </p>
                  {category.probes.map((prompt) => (
                    <button key={prompt} onClick={() => onUpdate(selectTemplateProbe(s, prompt))}>
                      {prompt}
                      <Icon name="plus" size={15} />
                    </button>
                  ))}
                </details>
                {q.followUps.map((f, i) => (
                  <div className="follow-up" key={f.id}>
                    <div className="follow-up-heading">
                      <span>追加の質問 {i + 1}</span>
                      <span>
                        {f.branchId === 'template'
                          ? `${category.label}向け`
                          : branches.find((b) => b.id === f.branchId).label}
                      </span>
                    </div>
                    <h3>「{f.prompt}」</h3>
                    <p className="subtle">
                      {f.branchId === 'template'
                        ? '答えを決めつけず、相手が話せる範囲で聞きます。'
                        : branches.find((b) => b.id === f.branchId).note}
                    </p>
                    <NoteKind
                      id={`follow-kind-${f.id}`}
                      value={f.noteKind}
                      onChange={(noteKind) =>
                        updateQuestion({
                          followUps: q.followUps.map((x) =>
                            x.id === f.id ? { ...x, noteKind } : x,
                          ),
                        })
                      }
                    />
                    <Field
                      id={`follow-${f.id}`}
                      label="追加質問への回答メモ"
                      value={f.note}
                      onChange={(note) =>
                        updateQuestion({
                          followUps: q.followUps.map((item) =>
                            item.id === f.id ? { ...item, note } : item,
                          ),
                        })
                      }
                      rows={2}
                    />
                  </div>
                ))}
              </section>
              <section className="card topic-switch">
                <h2>別の話題を掘り下げる</h2>
                <label className="select-label" htmlFor="active-topic">
                  記録する課題
                </label>
                <select
                  id="active-topic"
                  value={session.activeCandidateId || ''}
                  onChange={(e) =>
                    updateSession({ ...session, activeCandidateId: e.target.value || null })
                  }
                >
                  <option value="">当初のテーマ：{session.topicLabel || '面談のテーマ'}</option>
                  {(session.issueCandidates || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      別の課題候補：{c.title}
                    </option>
                  ))}
                </select>
                <p className="subtle">課題候補は聞き手の整理です。元の仮説と回答は残ります。</p>
                {!s.refused && (
                  <>
                    <Button
                      variant="secondary"
                      onClick={() => updateSession(addIssueCandidate(session, '直近の一事例'))}
                    >
                      直近の一事例を一問ずつ聞く
                    </Button>
                    <Button
                      variant="secondary"
                      aria-expanded={candidateOpen}
                      onClick={() => setCandidateOpen(!candidateOpen)}
                    >
                      この話を別の課題として保存する
                    </Button>
                    {candidateOpen && (
                      <div>
                        <label className="select-label" htmlFor="candidate-title">
                          新しい課題の短い名前
                        </label>
                        <input
                          id="candidate-title"
                          value={candidateTitle}
                          onChange={(e) => setCandidateTitle(e.target.value)}
                          placeholder="例）引き継ぎの手順"
                        />
                        <p className="subtle">
                          これから聞く事例を別に記録します。すでに入力したメモは元の話題に残ります。
                        </p>
                        <Button
                          disabled={!candidateTitle.trim()}
                          onClick={() => {
                            updateSession(addIssueCandidate(session, candidateTitle));
                            setCandidateTitle('');
                            setCandidateOpen(false);
                          }}
                        >
                          別の課題を保存して聞き始める
                        </Button>
                        <Button variant="text" onClick={() => setCandidateOpen(false)}>
                          キャンセル
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </section>
              <details className="question-details">
                <summary>詳しく聞く（全7問）</summary>
                <div className="question-nav">
                  {s.questions.map((item, i) => (
                    <button
                      disabled={s.refused}
                      key={i}
                      className={`${i === s.currentQuestion ? 'active' : ''} ${item.state}`}
                      onClick={() => onUpdate({ ...s, currentQuestion: i })}
                      aria-label={`質問${i + 1} ${item.label} ${item.state === 'later' ? '後で聞く' : ''}`}
                      aria-current={i === s.currentQuestion ? 'step' : undefined}
                    >
                      <span>{item.state === 'done' ? <Icon name="check" size={14} /> : i + 1}</span>
                      <small>{item.label}</small>
                      {item.state === 'later' && <i aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              </details>
              <section className="card referral-panel">
                <button
                  className="expander"
                  onClick={() => setReferralOpen(!referralOpen)}
                  aria-expanded={referralOpen}
                >
                  <span>
                    <Icon name="people" />
                    最後に紹介をお願いする<span className="optional">任意</span>
                  </span>
                  <Icon name={referralOpen ? 'close' : 'plus'} size={17} />
                </button>
                {referralOpen && (
                  <div className="expand-content">
                    <p className="script-box">{referralScript}</p>
                    <label className="select-label" htmlFor="interview-referral">
                      紹介の状態
                    </label>
                    <select
                      id="interview-referral"
                      value={s.referral}
                      onChange={(e) => onUpdate({ ...s, referral: e.target.value })}
                    >
                      {Object.entries(referrals).map(([id, label]) => (
                        <option value={id} key={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <p className="subtle">
                      本人同士の同意を前提にしてください。氏名・連絡先を無断で記録しないでください。約束だけの場合は未完了です。
                    </p>
                  </div>
                )}
              </section>
            </>
          )}
          <div className="end-interview">
            <span>
              <Icon name="save" size={16} />
              入力はこのブラウザに自動保存
            </span>
            <div>
              <Button variant="secondary" onClick={onSave}>
                途中保存
              </Button>
              {!s.refused && (
                <Button variant="secondary" onClick={onFinish}>
                  面談を終了して振り返る
                  <Icon name="arrow" size={16} />
                </Button>
              )}
            </div>
          </div>
        </div>
        <aside className="interview-aside">
          {!s.refused && (
            <>
              <Button variant="secondary finish-shortcut" icon="check" onClick={onFinish}>
                ここで振り返る
              </Button>
              <div className="gentle-card">
                <div className="aside-title">
                  <Icon name="leaf" />
                  <h2>あなたへのひとこと</h2>
                </div>
                <span className="small-tag">{preferred.label}が気になったら</span>
                <blockquote>「{preferred.text}」</blockquote>
                <p>
                  急がなくて大丈夫。
                  <br />
                  相手の言葉を待つことも、聞くことです。
                </p>
              </div>
              <Button
                variant="help-button"
                icon="help"
                onClick={() => setHelpOpen(!helpOpen)}
                aria-expanded={helpOpen}
              >
                困ったとき
                {helpOpen ? <Icon name="close" size={16} /> : <Icon name="plus" size={16} />}
              </Button>
              {helpOpen && (
                <div className="help-list">
                  {sortedHelp.map((h) => (
                    <details key={h.id} open={h.id === preferred.id}>
                      <summary>{h.scene}</summary>
                      <p>「{h.text}」</p>
                    </details>
                  ))}
                </div>
              )}
            </>
          )}
          <div className="hypothesis-reminder">
            <div className="eyebrow">面談前の仮説</div>
            <p>{s.originalHypothesis || '未定（本人の仮説入力なし）'}</p>
            <span>
              確かめるための出発点。
              <br />
              正しさを証明しなくて大丈夫です。
            </span>
          </div>
        </aside>
      </div>
    </>
  );
}
