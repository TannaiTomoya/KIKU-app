'use client';
import NoteKind from './NoteKind.js';
import { noteKinds, hypothesisDecisions, evidenceOptions } from '../lib/record-kinds.js';
import { interviewContext } from '../lib/issue-candidates.js';
import { answerStateLabel } from '../lib/answer-states.js';
import { questionText, uncertainQuestionHistory, legacyQuestionNotice } from '../lib/session.js';
import { useState } from 'react';
import {
  audienceLabel,
  classifications,
  referrals,
  reactionTypes,
  reviewFields,
} from '../lib/templates.js';
import { Button, Field, Icon, SectionTitle } from './ui.js';

export default function Review({ session: s, onUpdate, onComplete, onExport, onCopy, onHome }) {
  const [showNotes, setShowNotes] = useState(false);
  const setReview = (key, value) => onUpdate({ ...s, review: { ...s.review, [key]: value } });
  const field = (key, rows = 3, displayLabel) => {
    const [, label, hint] = reviewFields.find((f) => f[0] === key);
    return (
      <Field
        key={key}
        id={`review-${key}`}
        label={displayLabel || label}
        hint={hint}
        rows={rows}
        value={s.review[key] || ''}
        onChange={(value) => setReview(key, value)}
      />
    );
  };
  return (
    <>
      <div className="page-intro review-intro">
        <div className="eyebrow">REVIEW</div>
        <h1>聞けたことを、次の発見へ。</h1>
        <p>予想と違う答えも、大切な成果です。書けるところだけ、残しておきましょう。</p>
      </div>
      <div className="review-layout">
        <div className="review-main">
          <section className="card review-section simple-review" aria-label="振り返りの3項目">
            <SectionTitle number="01" title="3つだけ、短く整理しましょう" />
            <p className="subtle">
              空欄でも保存できます。まだ分からないことを、次の質問に変えてみましょう。
            </p>
            {field('facts', 3, '分かった事実')}
            {field('unknown', 2, 'まだ確認できないこと')}
            {field('nextQuestion', 2, '次に聞く一問')}
            {!s.refused && !s.review.nextQuestion.trim() && (
              <details className="question-ideas">
                <summary>次の質問に迷ったら</summary>
                <p className="subtle">
                  例文を選ぶと上の欄に入ります。面談の内容に合わせて書き換えられます。
                </p>
                {[
                  ['具体的な行動', '前回は、まず何をしましたか？'],
                  ['例外を探す', 'いつもと違う方法を選んだことはありますか？'],
                  ['別の立場', 'そのとき、ほかの方はどう動きましたか？'],
                ].map(([label, text]) => (
                  <button key={label} onClick={() => setReview('nextQuestion', text)}>
                    <strong>{label}</strong>
                    {text}
                    <Icon name="plus" size={16} />
                  </button>
                ))}
              </details>
            )}
          </section>
          <section className="card review-section">
            <SectionTitle number="02" title="仮説と根拠を見直しましょう" />
            <div className="original-hypothesis">
              <span className="small-tag">面談前の仮説 · 原文を保持</span>
              <div className="subtle">テーマ　{s.topicLabel || '旧記録：テーマ未設定'}</div>
              <p>{s.originalHypothesis || '未定（本人の仮説入力なし）'}</p>
              <span className="subtle">
                {audienceLabel(s)} · {s.duration}分{s.refused ? ' · 回答辞退により終了' : ''}
              </span>
            </div>

            <p className="subtle">聞き手の判断です。根拠が足りなければ判断保留を選べます。</p>
            <label className="select-label" htmlFor="hypothesis-decision">
              今回の判断
            </label>
            <select
              id="hypothesis-decision"
              value={s.hypothesisDecision || ''}
              onChange={(e) => onUpdate({ ...s, hypothesisDecision: e.target.value || undefined })}
            >
              <option value="">未選択</option>
              {Object.entries(hypothesisDecisions).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <details>
              <summary>根拠の回答メモを選ぶ（任意）</summary>
              {evidenceOptions(s).map((e) => (
                <label key={e.key} className="evidence-choice">
                  <input
                    type="checkbox"
                    checked={(s.evidenceKeys || []).includes(e.key)}
                    onChange={(event) =>
                      onUpdate({
                        ...s,
                        evidenceKeys: event.target.checked
                          ? [...(s.evidenceKeys || []), e.key]
                          : (s.evidenceKeys || []).filter((k) => k !== e.key),
                      })
                    }
                  />
                  {e.label}
                </label>
              ))}
              {!evidenceOptions(s).length && <p>回答メモはまだありません。</p>}
            </details>
            {!(s.evidenceKeys || []).length && (
              <p className="subtle">
                根拠メモは未指定です。支持・矛盾の選択も事実確認を意味しません。
              </p>
            )}
          </section>
          {(s.issueCandidates || []).map((c) => (
            <section className="card review-section" key={c.id}>
              <h2>別の課題候補：{c.title}</h2>
              <p className="subtle">
                聞き手による整理です。事実確認を意味しません。元の仮説は保持しています。
              </p>
              <details>
                <summary>この課題の事例と回答メモを見る</summary>
                {c.questions.map((q, i) => (
                  <div key={i} className="review-question">
                    <h3>{questionText(interviewContext({ ...s, activeCandidateId: c.id }), i)}</h3>
                    <p className="subtle">聞き手による分類：{answerStateLabel(q.answerState)}</p>
                    <NoteKind
                      id={`candidate-kind-${c.id}-${i}`}
                      value={q.noteKind}
                      onChange={(noteKind) =>
                        onUpdate({
                          ...s,
                          issueCandidates: s.issueCandidates.map((x) =>
                            x.id === c.id
                              ? {
                                  ...x,
                                  questions: x.questions.map((y, j) =>
                                    i === j ? { ...y, noteKind } : y,
                                  ),
                                }
                              : x,
                          ),
                        })
                      }
                    />
                    <p style={{ whiteSpace: 'pre-wrap' }}>{q.note || '（メモなし）'}</p>
                    {q.followUps.map((f) => (
                      <div key={f.id}>
                        <h4>{f.prompt}</h4>
                        <p className="subtle">メモの種類：{noteKinds[f.noteKind || 'unknown']}</p>
                        <p style={{ whiteSpace: 'pre-wrap' }}>{f.note || '（メモなし）'}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </details>
            </section>
          ))}
          <details className="review-details">
            <summary>詳しく整理する（任意）</summary>
            <section className="card review-section">
              <SectionTitle number="01" title="相手の経験を、そのまま残す" />
              <button
                className="expander notes-toggle"
                onClick={() => setShowNotes(!showNotes)}
                aria-expanded={showNotes}
              >
                <span>
                  <Icon name="book" size={18} />
                  面談中の回答メモを確認・補足する
                </span>
                <Icon name={showNotes ? 'close' : 'plus'} size={16} />
              </button>
              {showNotes && (
                <div className="review-notes">
                  {s.questions.map((q, i) => (
                    <div className="review-question" key={i}>
                      <p className="subtle">
                        聞き手による分類（本人の発言ではありません）：
                        {answerStateLabel(q.answerState)}
                      </p>
                      <NoteKind
                        id={`saved-kind-${i}`}
                        value={q.noteKind}
                        onChange={(noteKind) =>
                          onUpdate({
                            ...s,
                            questions: s.questions.map((x, j) =>
                              i === j ? { ...x, noteKind } : x,
                            ),
                          })
                        }
                      />
                      <Field
                        id={`saved-note-${i}`}
                        label={`${i + 1}. ${questionText(s, i)}`}
                        hint={uncertainQuestionHistory(q) ? legacyQuestionNotice : undefined}
                        value={q.note}
                        onChange={(note) =>
                          onUpdate({
                            ...s,
                            questions: s.questions.map((item, index) =>
                              index === i ? { ...item, note } : item,
                            ),
                          })
                        }
                        rows={2}
                      />
                      {q.followUps.map((f) => (
                        <div key={f.id}>
                          <NoteKind
                            id={`saved-follow-kind-${f.id}`}
                            value={f.noteKind}
                            onChange={(noteKind) =>
                              onUpdate({
                                ...s,
                                questions: s.questions.map((x, j) =>
                                  i === j
                                    ? {
                                        ...x,
                                        followUps: x.followUps.map((y) =>
                                          y.id === f.id ? { ...y, noteKind } : y,
                                        ),
                                      }
                                    : x,
                                ),
                              })
                            }
                          />
                          <Field
                            key={f.id}
                            id={`saved-follow-${f.id}`}
                            label={`追加：${f.prompt}`}
                            value={f.note}
                            onChange={(note) =>
                              onUpdate({
                                ...s,
                                questions: s.questions.map((item, index) =>
                                  index === i
                                    ? {
                                        ...item,
                                        followUps: item.followUps.map((x) =>
                                          x.id === f.id ? { ...x, note } : x,
                                        ),
                                      }
                                    : item,
                                ),
                              })
                            }
                            rows={2}
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
              {field('quote')}
              <div className="review-field-grid">
                {['event', 'action', 'timeCost', 'people'].map((key) => field(key, 2))}
              </div>
              {field('result', 2)}
            </section>
            <section className="card review-section">
              <SectionTitle number="02" title="仮説と、照らし合わせる" />
              <p className="subtle">
                今回の発見に近いものを選んでください。アプリが正誤を決めることはありません。
              </p>
              <div className="classification-grid">
                {Object.entries(classifications).map(([id, label]) => (
                  <button
                    key={id}
                    aria-pressed={s.classification === id}
                    className={s.classification === id ? 'selected' : ''}
                    onClick={() => onUpdate({ ...s, classification: id })}
                  >
                    <span className="radio-dot">{s.classification === id && <span />}</span>
                    {label}
                  </button>
                ))}
              </div>
              {['support', 'contradiction', 'alternative', 'interpretation'].map((key) =>
                field(key, 2),
              )}
            </section>
            <section className="card review-section">
              <SectionTitle number="03" title="言葉と、実際の行動を分ける" optional />
              <p className="subtle">
                「良さそう」は感想。「紹介します」は意思表示。実際に行われたと確認するまで、行動の完了にはしません。
              </p>
              <div className="reaction-list">
                {s.reactions.map((r, i) => (
                  <div className="reaction-row" key={r.id}>
                    <label className="sr-only" htmlFor={`reaction-type-${r.id}`}>
                      反応{i + 1}の種類
                    </label>
                    <select
                      id={`reaction-type-${r.id}`}
                      value={r.type}
                      onChange={(e) =>
                        onUpdate({
                          ...s,
                          reactions: s.reactions.map((item) =>
                            item.id === r.id ? { ...item, type: e.target.value } : item,
                          ),
                        })
                      }
                    >
                      {Object.entries(reactionTypes).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <label className="sr-only" htmlFor={`reaction-text-${r.id}`}>
                      反応{i + 1}の内容
                    </label>
                    <input
                      id={`reaction-text-${r.id}`}
                      value={r.text}
                      placeholder="発言・確認した行動"
                      onChange={(e) =>
                        onUpdate({
                          ...s,
                          reactions: s.reactions.map((item) =>
                            item.id === r.id ? { ...item, text: e.target.value } : item,
                          ),
                        })
                      }
                    />
                    <button
                      className="icon-button"
                      aria-label={`反応${i + 1}を削除`}
                      onClick={() =>
                        onUpdate({
                          ...s,
                          reactions: s.reactions.filter((item) => item.id !== r.id),
                        })
                      }
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <Button
                variant="secondary small"
                icon="plus"
                onClick={() =>
                  onUpdate({
                    ...s,
                    reactions: [
                      ...s.reactions,
                      { id: crypto.randomUUID(), type: 'opinion', text: '' },
                    ],
                  })
                }
              >
                反応を記録する
              </Button>
              <div className="referral-review">
                <label className="select-label" htmlFor="review-referral">
                  紹介の状態
                </label>
                <select
                  id="review-referral"
                  value={s.referral}
                  onChange={(e) => onUpdate({ ...s, referral: e.target.value })}
                >
                  {Object.entries(referrals).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
                <p className="subtle">
                  紹介の約束は未完了です。実際の紹介を確認したときだけ「確認済み」を選びます。氏名や連絡先を無断で記録しないでください。
                </p>
              </div>
            </section>
            <section className="card review-section">
              <SectionTitle number="04" title="次に、何を確かめますか？" />
              {field('updatedHypothesis', 2)}
              {field('reflection', 2)}
              <div className="reflection-note">
                <Icon name="leaf" size={19} />
                <p>
                  うまく聞けたことを、一つ見つけてみてください。
                  <br />
                  今日の対話は、次の対話につながっています。
                </p>
              </div>
            </section>
          </details>
          <div className="review-finish">
            <Button variant="secondary" onClick={onHome}>
              準備画面へ戻る
            </Button>
            <Button icon="check" onClick={onComplete}>
              {s.status === 'completed' ? '変更を保存して戻る' : '振り返りを保存して完了'}
            </Button>
          </div>
        </div>
        <aside className="review-aside">
          <div className="card export-card">
            <div className="aside-title">
              <Icon name="book" />
              <h2>対話の記録を手元に</h2>
            </div>
            <p className="subtle">
              メモ・元の仮説・更新後の仮説を、まとめて Markdown で出力します。
            </p>
            <Button variant="secondary" icon="copy" onClick={onCopy}>
              記録をコピー
            </Button>
            <Button variant="primary" icon="download" onClick={onExport}>
              Markdown を保存
            </Button>
            <p className="script-foot">
              入力内容は自動保存されています。
              <br />
              振り返りは、あとから追記できます。
            </p>
          </div>
          <div className="gentle-card evidence-note">
            <Icon name="leaf" size={25} />
            <h3>反証も、前進です。</h3>
            <p>「困っていない」と分かったら、課題を無理に探さなくて大丈夫。</p>
            <p>何を変えて、何を保留するか。自分の言葉で残しましょう。</p>
          </div>
        </aside>
      </div>
    </>
  );
}
