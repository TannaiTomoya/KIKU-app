'use client';
import { useState } from 'react';
import { answerStates } from '../lib/answer-states.js';
import { topics, topicFor } from '../lib/topics.js';
import { categories, helps } from '../lib/templates.js';
import { formatDate } from '../lib/session.js';
import { Button, Field, Icon, SectionTitle } from './ui.js';

export default function Preparation({
  preparation: p,
  onChange,
  onStart,
  onPractice,
  sessions,
  onOpen,
  onDelete,
  onDeleteAll,
  recordsOnly,
  storageReady,
}) {
  const [practiceScenario, setPracticeScenario] = useState('concrete');
  const [copyStatus, setCopyStatus] = useState('');
  const [manualCopy, setManualCopy] = useState(false);
  const topic = topicFor(p.category, p.topic);
  const update = (patch) => onChange({ ...p, ...patch });
  const selected = categories.find((c) => c.id === p.category);
  const canStart = storageReady && !!topic && p.noPitch && p.noLeading;
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">YOUR NEXT CONVERSATION</div>
        <h1>
          {recordsOnly ? (
            '一つひとつの対話を、次へ。'
          ) : (
            <>
              いい対話は、
              <br className="mobile-break" />
              聞く準備から。
            </>
          )}
        </h1>
        <p>
          {recordsOnly
            ? '経験を残し、仮説を少しずつ育てていきましょう。'
            : 'うまく話すより、相手の経験に耳を傾ける。あなたのペースで始めましょう。'}
        </p>
      </div>
      {!recordsOnly && (
        <div className="preparation-layout">
          <section className="card practice-entry">
            <h2>まずは、架空の相手と練習</h2>
            <p>
              受付職員との架空の会話で、質問・分類・振り返りを試せます。実記録と下書きはそのまま残ります。
            </p>
            <label htmlFor="practice-scenario">練習する回答</label>
            <select
              id="practice-scenario"
              value={practiceScenario}
              onChange={(e) => setPracticeScenario(e.target.value)}
            >
              {answerStates.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="secondary"
              disabled={!storageReady}
              onClick={() => onPractice(practiceScenario)}
            >
              架空の面談を練習する
            </Button>
          </section>
          <form
            className="card preparation-card"
            onSubmit={(e) => {
              e.preventDefault();
              if (canStart) onStart();
            }}
          >
            <section className="form-section">
              <SectionTitle number="01" title="誰に話を聞きますか？" />
              <div className="category-grid">
                {categories.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    className={`category-card ${p.category === c.id ? 'selected' : ''}`}
                    aria-pressed={p.category === c.id}
                    onClick={() => update({ category: c.id })}
                  >
                    <span className="category-icon">
                      <Icon name={c.icon} size={25} />
                    </span>
                    <span className="category-name">{c.label}</span>
                    <span className="category-place">{c.place}</span>
                    <span className="selection-dot">
                      {p.category === c.id && <Icon name="check" size={11} />}
                    </span>
                  </button>
                ))}
              </div>
              <p className="subtle category-caption">{selected.description}</p>
            </section>
            <section className="form-section">
              <SectionTitle number="02" title="何について知りたいですか？" />
              <div className="choice-chips" role="group" aria-label="調査テーマ">
                {topics.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    aria-pressed={topic?.id === t.id}
                    className={topic?.id === t.id ? 'selected' : ''}
                    onClick={() => {
                      update({ topic: t.id });
                      setCopyStatus('');
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="first-question-preview">
                <p className="subtle">調査テーマ（暫定）：{topic?.label}</p>
                <h3>最初に聞く質問</h3>
                <p data-testid="first-question">{topic?.first}</p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(topic.first);
                      setCopyStatus('質問をコピーしました');
                    } catch {
                      setManualCopy(true);
                      setCopyStatus('下の質問を選択してコピーしてください');
                    }
                  }}
                >
                  この質問をコピー
                </Button>
                <p role="status">{copyStatus}</p>
                {manualCopy && (
                  <textarea
                    aria-label="最初の質問のコピー用"
                    readOnly
                    value={topic?.first || ''}
                    onFocus={(e) => e.target.select()}
                  />
                )}
              </div>
              <h3>仮説（任意）</h3>
              <button
                type="button"
                className="text-button"
                aria-pressed={!p.hypothesis.trim()}
                onClick={() => update({ hypothesis: '' })}
              >
                仮説がまだ分からない
              </button>
              <Field
                id="hypothesis"
                label="面談前の仮説"
                hint="空欄でも始められます。考えがある場合だけ、自分の言葉で書いてください。"
                placeholder="例：受付では、親子連れに食事場所を案内するとき、営業情報の確認に時間がかかっている。"
                value={p.hypothesis}
                onChange={(hypothesis) => update({ hypothesis })}
                rows={3}
              />
              <div className="inline-note">
                <Icon name="leaf" size={15} />
                仮説と違う話が聞けたら、それも大切な発見です。
              </div>
            </section>
            <section className="form-section compact-section">
              <SectionTitle number="03" title="面談の時間" />
              <div className="segmented" aria-label="面談時間">
                {[10, 15, 30].map((n) => (
                  <button
                    type="button"
                    className={p.duration === n ? 'selected' : ''}
                    aria-pressed={p.duration === n}
                    key={n}
                    onClick={() => update({ duration: n })}
                  >
                    <Icon name="clock" size={17} />
                    <strong>{n}</strong>分{n === 15 && <span className="tiny-label">おすすめ</span>}
                  </button>
                ))}
              </div>
            </section>
            <section className="form-section">
              <SectionTitle number="04" title="少し苦手な場面は？" />
              <p className="subtle">選んだ場面のひとことを、面談中にそっと表示します。</p>
              <div className="choice-chips">
                {helps.slice(0, 6).map((h) => (
                  <button
                    type="button"
                    className={p.difficulty === h.id ? 'selected' : ''}
                    aria-pressed={p.difficulty === h.id}
                    key={h.id}
                    onClick={() => update({ difficulty: h.id })}
                  >
                    {p.difficulty === h.id && <Icon name="check" size={14} />}
                    {h.label}
                  </button>
                ))}
              </div>
            </section>
            <section className="start-section">
              <div className="checklist">
                <label>
                  <input
                    type="checkbox"
                    checked={p.noPitch}
                    onChange={(e) => update({ noPitch: e.target.checked })}
                  />
                  解決策を売り込まず、経験を聞きます
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={p.noLeading}
                    onChange={(e) => update({ noLeading: e.target.checked })}
                  />
                  回答を誘導せず、予想と違う話も受け止めます
                </label>
              </div>
              <Button type="submit" disabled={!canStart} className="start-button">
                面談をはじめる
                <Icon name="arrow" size={19} />
              </Button>
              <p className="start-caption">
                すべて聞けなくても大丈夫。途中でも保存して終了できます。
              </p>
            </section>
          </form>
          <aside className="preparation-aside">
            <div className="intention-card">
              <span className="aside-eyebrow">
                <span className="little-line" /> KIKU の約束
              </span>
              <div className="intention-art" aria-hidden="true">
                <svg width="150" height="130" viewBox="0 0 150 130" fill="none">
                  <path
                    d="M75 114V58M75 88C31 94 29 53 30 43c35-1 46 20 45 45ZM75 68c-2-34 18-50 47-50 0 28-15 50-47 50Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <path
                    d="m75 87-27-26m27 7 29-31M57 115h36"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                </svg>
              </div>
              <h2>
                説得するより、
                <br />
                理解するために。
              </h2>
              <p>
                「困っていない」も、
                <br />
                仮説と違う答えも。
                <br />
                そのまま受け取ることが、
                <br />
                次の発見につながります。
              </p>
              <span className="intention-foot">LISTEN. LEARN. RECONSIDER.</span>
            </div>
            <div className="card script-preview">
              <div className="aside-title">
                <Icon name="message" />
                <h2>声かけのひとこと</h2>
              </div>
              <p className="subtle">お願いするときは、短く、率直に。</p>
              <blockquote>
                「{selected.label === '飲食店の方' ? 'お店での' : '普段の'}ご経験について、
                {p.duration}
                分ほどお話を伺えますか。何かを販売するためのお話ではありません。難しければ、遠慮なくおっしゃってください。」
              </blockquote>
              <p className="script-foot">導入の台本は、開始後にも確認できます。</p>
            </div>
            <div className="permission-note">
              <Icon name="shield" size={18} />
              <p>
                施設や店舗の必要な許可を得て、相手の同意のもとで始めましょう。未成年者への直接調査は想定していません。
              </p>
            </div>
          </aside>
        </div>
      )}
      <section className="records-section" id="records">
        <div className="records-heading">
          <div>
            <span className="eyebrow">YOUR CONVERSATIONS</span>
            <h2>
              これまでの面談<span className="count-badge">{sessions.length}</span>
            </h2>
          </div>
          <Button variant="text danger" type="button" icon="trash" onClick={onDeleteAll}>
            全記録を削除
          </Button>
        </div>
        {!sessions.length ? (
          <div className="empty-records">
            <span className="empty-icon">
              <Icon name="book" size={26} />
            </span>
            <div>
              <h3>最初の対話を、ここから。</h3>
              <p>保存した面談はここに並びます。途中の面談も、続きから再開できます。</p>
            </div>
          </div>
        ) : (
          <div className="record-list">
            {sessions.map((s) => (
              <article className="record-row" key={s.id}>
                <span className="record-icon">
                  <Icon name={categories.find((c) => c.id === s.category).icon} />
                </span>
                <button className="record-open" onClick={() => onOpen(s.id)}>
                  <span className="record-meta">
                    <span>{s.mode === 'practice' ? '練習（架空）' : '実際の面談'}</span>
                    {formatDate(s.createdAt)}
                    <span className={`status-pill ${s.status === 'completed' ? 'complete' : ''}`}>
                      {s.status === 'completed'
                        ? '振り返り済み'
                        : s.phase === 'interview'
                          ? '面談途中'
                          : '振り返り途中'}
                    </span>
                  </span>
                  <strong>{s.originalHypothesis || s.topicLabel || '仮説未定の面談'}</strong>
                  <span className="subtle">
                    {categories.find((c) => c.id === s.category).label} · {s.duration}分
                  </span>
                </button>
                <Button variant="secondary small" onClick={() => onOpen(s.id)}>
                  {s.status === 'completed' ? '記録を見る' : '続きから'}
                  <Icon name="arrow" size={16} />
                </Button>
                <button
                  className="icon-button danger"
                  aria-label={`${formatDate(s.createdAt)}の面談を削除`}
                  onClick={() => onDelete(s.id)}
                >
                  <Icon name="trash" size={17} />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
