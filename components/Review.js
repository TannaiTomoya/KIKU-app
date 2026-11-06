'use client';
import { answerStateLabel } from '../lib/answer-states.js';
import { questionText, uncertainQuestionHistory, legacyQuestionNotice } from '../lib/session.js';
import { useState } from 'react';
import {
  categories,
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
        <div className="eyebrow">A LITTLE REFLECTION, A NEW PERSPECTIVE</div>
        <h1>聞けたことを、次の発見へ。</h1>
        <p>予想と違う答えも、大切な成果です。書けるところだけ、残しておきましょう。</p>
      </div>
      <div className="review-layout">
        <div className="review-main">
          <section className="card review-section simple-review" aria-label="振り返りの3項目">
            <SectionTitle number="01" title="3つだけ、短く整理しましょう" />
            <p className="subtle">空欄でも保存できます。分類や推測は自動で書き込みません。</p>
            {field('facts', 3, '分かった事実')}
            {field('unknown', 2, 'まだ確認できないこと')}
            {field('nextQuestion', 2, '次に聞く一問')}
          </section>
          <details className="review-details">
            <summary>詳しく整理する（任意）</summary>
            <div className="original-hypothesis">
              <span className="small-tag">面談前の仮説 · 原文を保持</span>
              <div className="subtle">
                調査テーマ（暫定）：{s.topicLabel || '旧記録：テーマ未設定'}
              </div>
              <p>{s.originalHypothesis || '未定（本人の仮説入力なし）'}</p>
              <span className="subtle">
                {categories.find((c) => c.id === s.category).label} · {s.duration}分
                {s.refused ? ' · 回答辞退により終了' : ''}
              </span>
            </div>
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
              {field('updatedHypothesis')}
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
