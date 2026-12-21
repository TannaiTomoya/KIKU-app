'use client';
import { useState } from 'react';
import { Icon, Button } from './ui.js';
import { formatDate } from '../lib/session.js';
import { audienceLabel, categories } from '../lib/templates.js';
import { noteKinds } from '../lib/record-kinds.js';
import { realSessions, summarize } from '../lib/comparison.js';

function status(s) {
  if (s.status === 'completed') return '振り返り済み';
  return s.phase === 'interview' ? '面談途中' : '振り返り途中';
}
function title(s) {
  return s.originalHypothesis || s.topicLabel || '仮説未定の面談';
}

function Example() {
  return (
    <details className="card compare-example">
      <summary>
        <Icon name="idea" />
        架空の比較例を見る
        <Icon name="chevron" size={16} />
      </summary>
      <p className="subtle">説明用の架空の例です。面談記録には保存されません。</p>
      <h3>予想　予約フォームが長いと、電話に切り替えるのでは？</h3>
      <div className="example-pair">
        <div>
          <strong>利用者 A</strong>
          <p>「入力しているうちに電車を降りる時間になって、あとで電話しました」</p>
        </div>
        <div>
          <strong>利用者 B</strong>
          <p>「子ども用の椅子があるか電話で聞きました。フォームは開いていません」</p>
        </div>
      </div>
      <p>
        同じ電話予約でも、Bさんは入力前に電話を選んでいます。項目を減らす前に、電話に至る経緯を聞き分けます。
      </p>
      <p className="example-next">次の一問　その日、電話をかける前に何を調べましたか？</p>
    </details>
  );
}

function Empty({ compare, onPrepare }) {
  return (
    <div className="card empty-records">
      <Icon name={compare ? 'compare' : 'note'} size={36} />
      <h2>{compare ? '実際の面談をここで比べられます' : '面談の記録はまだありません'}</h2>
      <p>
        {compare
          ? '1件目から、仮説とその根拠を振り返れます。'
          : '始めた面談はここに並びます。途中の面談も再開できます。'}
      </p>
      <Button icon="plus" onClick={onPrepare}>
        新しい面談を準備する
      </Button>
    </div>
  );
}

export function Records({ sessions, onOpen, onDelete, onPrepare, onCompare, onReuse }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const query = search.trim().normalize('NFKC').toLowerCase();
  const filtered = sessions.filter((s) => {
    if (filter === 'practice' && s.mode !== 'practice') return false;
    if (filter === 'real' && s.mode === 'practice') return false;
    if (filter === 'active' && s.status === 'completed') return false;
    if (!query) return true;
    const questions = [s, ...(s.issueCandidates || [])].flatMap((group) => [
      group.title,
      ...group.questions.flatMap((q) => [q.note, ...q.followUps.map((f) => f.note)]),
    ]);
    return [
      audienceLabel(s),
      s.topicLabel,
      s.originalHypothesis,
      ...Object.values(s.review),
      ...questions,
    ]
      .join(' ')
      .normalize('NFKC')
      .toLowerCase()
      .includes(query);
  });
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">INTERVIEW NOTES</div>
        <h1>面談の記録</h1>
        <p>途中から再開したり、振り返りで残した一問を次の面談に使えます。</p>
      </div>
      {sessions.length ? (
        <>
          <div className="library-tools">
            <div className="choice-chips">
              {[
                ['all', 'すべて'],
                ['real', '実際の面談'],
                ['practice', '練習'],
                ['active', '途中'],
              ].map(([id, label]) => (
                <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                  {label}
                </button>
              ))}
            </div>
            <label className="search">
              <Icon name="search" size={18} />
              <input
                type="search"
                placeholder="相手・テーマ・メモを検索"
                aria-label="記録を検索"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
          <div className="record-list">
            {filtered.map((s) => (
              <article className="card record-row" key={s.id}>
                <div className="record-main">
                  <span className="record-icon">
                    <Icon
                      name={
                        s.mode === 'practice'
                          ? 'play'
                          : categories.find((c) => c.id === s.category).icon
                      }
                      size={24}
                    />
                  </span>
                  <button className="record-open" onClick={() => onOpen(s.id)}>
                    <span className="record-meta">
                      <span>{s.mode === 'practice' ? '練習（架空）' : '実際の面談'}</span>
                      {formatDate(s.createdAt)}
                      <span
                        className={'status-pill ' + (s.status === 'completed' ? 'complete' : '')}
                      >
                        {status(s)}
                      </span>
                    </span>
                    <strong>{title(s)}</strong>
                    <span className="subtle">
                      {audienceLabel(s)} · {s.topicLabel} · {s.duration}分
                    </span>
                  </button>
                  <div className="record-actions">
                    <Button variant="secondary small" onClick={() => onOpen(s.id)}>
                      {s.status === 'completed' ? '記録を見る' : '続きから'}
                      <Icon name="arrow" size={16} />
                    </Button>
                    <button
                      className="icon-button danger"
                      aria-label={formatDate(s.createdAt) + 'の面談を削除'}
                      onClick={() => onDelete(s.id)}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </div>
                {s.mode !== 'practice' && s.review.nextQuestion.trim() && (
                  <div className="record-next">
                    <p>
                      <strong>次の一問</strong>
                      {s.review.nextQuestion}
                    </p>
                    <button className="text-button" onClick={() => onReuse(s)}>
                      この質問で準備
                      <Icon name="arrow" size={16} />
                    </button>
                  </div>
                )}
              </article>
            ))}
            {!filtered.length && <p role="status">条件に合う面談はありません。</p>}
          </div>
          {realSessions(sessions).length > 0 && (
            <Button icon="compare" onClick={onCompare}>
              実際の面談を比較する
            </Button>
          )}
        </>
      ) : (
        <Empty onPrepare={onPrepare} />
      )}
    </>
  );
}

function Notes({ summary: s, session, view }) {
  const notes = s.notes.filter((n) =>
    view === 'quote' ? n.kind === 'quote' : view === 'selected' ? n.selected : true,
  );
  const quote = view !== 'selected' && session.review.quote.trim();
  return (
    <>
      {quote && (
        <blockquote>
          <strong>振り返りに記入した本人の発言</strong>
          <p>{session.review.quote}</p>
        </blockquote>
      )}
      {notes.map((n) => (
        <div key={n.key} className="note-item">
          <div className="note-meta">
            <span>{noteKinds[n.kind]}</span>
            {n.selected && <b>選んだ根拠</b>}
          </div>
          <p>{n.text}</p>
          <details>
            <summary>{n.source}</summary>
            <p>{n.prompt}</p>
          </details>
        </div>
      ))}
      {!notes.length && !quote && <span className="subtle">メモなし</span>}
    </>
  );
}
function Field({ value }) {
  return value.trim() ? <p>{value}</p> : <span className="subtle">未記入</span>;
}
const rows = {
  hypothesis: '面談前の仮説',
  notes: '本人の発言と回答メモ',
  facts: '分かった事実',
  action: '実際にとった行動',
  contradiction: '予想と食い違ったこと',
  unknown: 'まだ確認できないこと',
  decision: '聞き手の判断',
  updated: '更新後の仮説',
  next: '次に聞く一問',
};
const views = {
  all: ['すべての項目', Object.keys(rows)],
  quote: ['本人の発言', ['notes']],
  selected: ['選んだ根拠', ['notes', 'decision']],
  changes: ['仮説の変化', ['hypothesis', 'contradiction', 'decision', 'updated']],
  next: ['次の一問', ['unknown', 'next']],
};
function ComparisonCard({ session, onOpen, onReuse, view }) {
  const s = summarize(session);
  if (!s) return null;
  return (
    <article className="card compare-column">
      <div className="compare-head">
        <div className="subtle">
          {formatDate(session.createdAt)} · {status(session)}
        </div>
        <h2>{audienceLabel(session)}</h2>
        <p>{session.topicLabel || 'テーマ未設定'}</p>
        <button className="text-button" onClick={() => onOpen(session.id)}>
          元の記録を開く
          <Icon name="arrow" size={16} />
        </button>
      </div>
      {views[view][1].map((key) => (
        <section key={key} className={'row-' + key}>
          <h3>
            {key === 'notes' && ['quote', 'selected'].includes(view) ? views[view][0] : rows[key]}
          </h3>
          {key === 'notes' ? (
            <Notes summary={s} session={session} view={view} />
          ) : (
            <Field value={s[key]} />
          )}
          {key === 'decision' && (
            <span className="subtle">
              選んだ根拠メモ {s.notes.filter((n) => n.selected).length} 件
            </span>
          )}
          {key === 'next' && s.next.trim() && (
            <Button variant="secondary small" icon="prepare" onClick={() => onReuse(session)}>
              この質問で準備
            </Button>
          )}
        </section>
      ))}
    </article>
  );
}
export function Compare({ sessions, onOpen, onReuse, onPrepare }) {
  const real = realSessions(sessions);
  const [view, setView] = useState('all');
  const [topic, setTopic] = useState('');
  const [ids, setIds] = useState(() => real.slice(0, 2).map((s) => s.id));
  const choices = real.filter((s) => !topic || s.topicLabel === topic);
  const selected = choices.filter((s) => ids.includes(s.id));
  return (
    <>
      <div className="page-intro">
        <div className="eyebrow">COMPARE INTERVIEWS</div>
        <h1>面談を比較</h1>
        <p>立場や状況によって答えが変わる場面を探してみましょう。練習は比較に含みません。</p>
      </div>
      {real.length === 0 ? (
        <Empty compare onPrepare={onPrepare} />
      ) : (
        <>
          <section className="card compare-select">
            <div className="compare-tools">
              <h2>
                比べる面談を選ぶ <small>最大3件</small>
              </h2>
              <select
                aria-label="テーマで絞り込む"
                value={topic}
                onChange={(e) => {
                  const value = e.target.value;
                  setTopic(value);
                  setIds(
                    real
                      .filter((s) => !value || s.topicLabel === value)
                      .slice(0, 2)
                      .map((s) => s.id),
                  );
                }}
              >
                <option value="">すべてのテーマ</option>
                {[...new Set(real.map((s) => s.topicLabel).filter(Boolean))].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="compare-options">
              {choices.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={ids.includes(s.id)}
                    disabled={ids.length >= 3 && !ids.includes(s.id)}
                    onChange={(e) =>
                      setIds(e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))
                    }
                  />
                  <span>
                    {formatDate(s.createdAt)} · {audienceLabel(s)} · {title(s)}
                  </span>
                </label>
              ))}
            </div>
            {selected.length === 0 && <p>比較したい面談にチェックを入れてください。</p>}
          </section>
          {selected.length === 1 && (
            <p className="subtle one-hint">もう1件選ぶと、違いを項目ごとに見比べられます。</p>
          )}
          {selected.length > 0 && (
            <div className="choice-chips compare-views" role="group" aria-label="比較する項目">
              {Object.entries(views).map(([id, [label]]) => (
                <button key={id} aria-pressed={id === view} onClick={() => setView(id)}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <div
            className="compare-grid"
            style={{ '--count': selected.length || 1, '--rows': views[view][1].length + 1 }}
          >
            {selected.map((s) => (
              <ComparisonCard
                key={s.id}
                view={view}
                session={s}
                onOpen={onOpen}
                onReuse={onReuse}
              />
            ))}
          </div>
        </>
      )}
      <Example />
    </>
  );
}
