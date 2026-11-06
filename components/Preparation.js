'use client';
import { categories, helps } from '../lib/templates.js';
import { formatDate } from '../lib/session.js';
import { Button, Field, Icon, SectionTitle } from './ui.js';

export default function Preparation({
  preparation: p,
  onChange,
  onStart,
  sessions,
  onOpen,
  onDelete,
  onDeleteAll,
  recordsOnly,
  storageReady,
}) {
  const update = (patch) => onChange({ ...p, ...patch });
  const selected = categories.find((c) => c.id === p.category);
  const canStart = storageReady && p.hypothesis.trim() && p.noPitch && p.noLeading;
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
              <SectionTitle number="02" title="確かめたい仮説を1つ" />
              <Field
                id="hypothesis"
                label="面談前の仮説"
                hint="正解を探すのではなく、今の考えを書いてみましょう。"
                placeholder="例：受付では、親子連れに食事場所を案内するとき、営業情報の確認に時間がかかっている。"
                value={p.hypothesis}
                onChange={(hypothesis) => update({ hypothesis })}
                rows={3}
                required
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
                    {formatDate(s.createdAt)}
                    <span className={`status-pill ${s.status === 'completed' ? 'complete' : ''}`}>
                      {s.status === 'completed'
                        ? '振り返り済み'
                        : s.phase === 'interview'
                          ? '面談途中'
                          : '振り返り途中'}
                    </span>
                  </span>
                  <strong>{s.originalHypothesis}</strong>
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
