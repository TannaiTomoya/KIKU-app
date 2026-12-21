'use client';
import { useState } from 'react';
import { answerStates } from '../lib/answer-states.js';
import { openingFor, topicsFor } from '../lib/topics.js';
import { categories, helps } from '../lib/templates.js';
import { Button, Icon, SectionTitle } from './ui.js';

function jumpTo(target) {
  const block = document.getElementById(target);
  block?.focus({ preventScroll: true });
  block?.scrollIntoView({ block: 'start' });
}

function FirstQuestion({ p, update }) {
  const [editing, setEditing] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const topic = openingFor(p);
  return (
    <section className="first-question" id="preview" tabIndex={-1}>
      <div className="question-label">
        <Icon name="message" size={21} />
        <h2>最初の質問</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="この質問をコピー"
          title="この質問をコピー"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(topic.first);
              setCopyStatus('コピーしました');
            } catch {
              setCopyStatus('manual');
            }
          }}
        >
          <Icon name={copyStatus && copyStatus !== 'manual' ? 'check' : 'copy'} size={19} />
        </button>
      </div>
      {editing ? (
        <textarea
          rows={4}
          aria-label="最初の質問を編集"
          autoFocus
          value={p.opening ?? topic.first}
          onChange={(e) => {
            update({ opening: e.target.value });
            setCopyStatus('');
          }}
        />
      ) : (
        <p className="preview-prompt" data-testid="first-question" aria-live="polite">
          {topic.first}
        </p>
      )}
      <div className="prompt-actions">
        <button
          type="button"
          className="text-button"
          onClick={() => {
            if (editing && !p.opening?.trim()) update({ opening: undefined });
            setEditing(!editing);
          }}
        >
          <Icon name={editing ? 'check' : 'pen'} size={15} />
          {editing ? '編集を終える' : '質問を編集'}
        </button>
        {p.opening !== undefined && (
          <button
            type="button"
            className="text-button"
            onClick={() => {
              update({ opening: undefined });
              setEditing(false);
              setCopyStatus('');
            }}
          >
            例文に戻す
          </button>
        )}
        {copyStatus && copyStatus !== 'manual' && <small role="status">{copyStatus}</small>}
      </div>
      {copyStatus === 'manual' && (
        <textarea
          readOnly
          aria-label="最初の質問のコピー用"
          value={topic.first}
          onFocus={(e) => e.target.select()}
        />
      )}
      <div className="first-tip">
        <Icon name="idea" size={18} />
        <p>「いつも」よりも「最後に」を聞くと、具体的な経験を引き出せます。</p>
      </div>
    </section>
  );
}
function Practice({ onPractice, disabled }) {
  const [scenario, setScenario] = useState('concrete');
  return (
    <section className="card practice-entry" id="practice" tabIndex={-1}>
      <div className="aside-title">
        <Icon name="play" size={21} />
        <h2>まずは練習してみる</h2>
      </div>
      <p className="subtle">架空の受付職員と、質問から振り返りまで試せます。</p>
      <label className="sr-only" htmlFor="practice-scenario">
        練習する回答
      </label>
      <select id="practice-scenario" value={scenario} onChange={(e) => setScenario(e.target.value)}>
        {answerStates.map((a) => (
          <option key={a.id} value={a.id}>
            {a.label}
          </option>
        ))}
      </select>
      <Button
        type="button"
        variant="secondary"
        disabled={disabled}
        onClick={() => onPractice(scenario)}
      >
        架空の面談を練習する <Icon name="arrow" size={17} />
      </Button>
    </section>
  );
}

export default function Preparation({
  preparation: p,
  onChange,
  onStart,
  onPractice,
  storageReady,
}) {
  const update = (patch) => onChange({ ...p, ...patch });
  const selected = categories.find((c) => c.id === p.category);
  const choices = topicsFor(p.category);
  const topic = openingFor(p);
  const canStart = storageReady && !!topic && p.noPitch && p.noLeading;
  const changeCategory = (category) => {
    if (category === p.category) return;
    const list = topicsFor(category);
    const next = list.find((t) => t.id === p.topic) || list[0];
    update({ category, topic: next.id });
  };
  const toggle = (key, value) => update({ [key]: value });
  return (
    <fieldset className="preparation-controls" disabled={!storageReady} aria-label="面談の準備">
      <div className="hero">
        <div>
          <div className="eyebrow">INTERVIEW SETUP</div>
          <h1>
            いい対話は、
            <wbr />
            聞く準備から<span>。</span>
          </h1>
          <p>聞いた言葉を記録し、面談を比べて、次の一問につなげます。</p>
          <button
            className="text-button practice-jump"
            type="button"
            onClick={() => jumpTo('practice')}
          >
            <Icon name="play" size={17} />
            練習から試す
          </button>
        </div>
        <img className="hero-art" src="/conversation.webp" alt="" fetchPriority="high" />
      </div>
      <form
        className="preparation-layout"
        onSubmit={(e) => {
          e.preventDefault();
          if (canStart) onStart();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.nativeEvent.isComposing)
            e.preventDefault();
        }}
      >
        <div className="card preparation-card">
          <section className="form-section">
            <SectionTitle number="01" title="誰に話を聞きますか？" />
            <div className="category-grid" role="group" aria-label="面談の相手">
              {categories
                .filter((c) => !c.place)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={p.category === c.id}
                    onClick={() => changeCategory(c.id)}
                  >
                    <Icon name={c.icon} size={29} />
                    {c.label}
                    {p.category === c.id && (
                      <span className="selection-dot">
                        <Icon name="check" size={12} />
                      </span>
                    )}
                  </button>
                ))}
            </div>
            {p.category === 'custom' && (
              <input
                aria-label="面談相手の役割"
                className="extra-field"
                value={p.audience || ''}
                onChange={(e) => toggle('audience', e.target.value)}
                placeholder="例）地域イベントの主催者（個人名は不要です）"
              />
            )}
            <div className="examples">
              <span>現場別の例</span>
              {categories
                .filter((c) => c.place)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label + '・' + c.place}
                    title={c.place}
                    aria-pressed={p.category === c.id}
                    onClick={() => changeCategory(c.id)}
                  >
                    {c.label}
                  </button>
                ))}
            </div>
            {selected.place && (
              <p className="context-note">
                {selected.place} · {selected.description}
              </p>
            )}
          </section>
          <section className="form-section">
            <SectionTitle number="02" title="何について知りたいですか？" />
            <div className="choice-chips" role="group" aria-label="調査テーマ">
              {choices.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  aria-pressed={topic?.id === t.id}
                  onClick={() => toggle('topic', t.id)}
                >
                  {t.id === 'custom' && <Icon name="plus" size={15} />}
                  {t.label}
                </button>
              ))}
            </div>
            {p.topic === 'custom' && (
              <input
                aria-label="調査テーマを入力"
                className="extra-field"
                value={p.customTopic || ''}
                onChange={(e) => toggle('customTopic', e.target.value)}
                placeholder="例）初めて参加した日のこと"
              />
            )}
            {p.opening?.trim() && (
              <p className="context-note">
                編集した最初の質問を使います。相手やテーマを変えても、この質問は残ります。
              </p>
            )}
            <button
              type="button"
              className="text-button preview-jump"
              onClick={() => jumpTo('preview')}
            >
              最初の質問を見る
              <Icon name="chevron" size={16} />
            </button>
          </section>
          <section className="form-section">
            <SectionTitle number="03" title="面談の時間はどれくらいですか？" />
            <div className="segmented" role="group" aria-label="面談時間">
              {[10, 15, 30].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-pressed={p.duration === n}
                  onClick={() => toggle('duration', n)}
                >
                  <Icon name="clock" size={18} />
                  <span>
                    <b>{n}</b> 分
                  </span>
                </button>
              ))}
            </div>
          </section>
          <section className="form-section">
            <SectionTitle number="04" title="面談前の仮説" optional />
            <textarea
              id="hypothesis"
              aria-label="面談前の仮説"
              placeholder={
                selected.placeholder || '例）案内のたびに最新の営業情報を調べているかもしれない。'
              }
              rows={3}
              value={p.hypothesis}
              onChange={(e) => toggle('hypothesis', e.target.value)}
            />
            <button
              type="button"
              className="text-button undecided"
              aria-pressed={!p.hypothesis.trim()}
              onClick={() => toggle('hypothesis', '')}
            >
              <Icon name={!p.hypothesis.trim() ? 'check' : 'close'} size={16} />
              仮説がまだ分からない
            </button>
          </section>
          <details className="form-section support-choice">
            <summary>
              <Icon name="leaf" size={18} />
              苦手な場面のサポート<span>{helps.find((h) => h.id === p.difficulty).label}</span>
              <Icon name="chevron" size={16} />
            </summary>
            <p className="subtle">面談中に、選んだ場面で使えるひとことを表示します。</p>
            <div className="choice-chips">
              {helps.slice(0, 6).map((h) => (
                <button
                  type="button"
                  key={h.id}
                  aria-pressed={p.difficulty === h.id}
                  onClick={() => toggle('difficulty', h.id)}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </details>
        </div>
        <aside className="preparation-aside">
          <div className="card start-card">
            <FirstQuestion
              key={p.category + ':' + p.topic + ':' + p.customTopic}
              p={p}
              update={update}
            />
            <section className="start-section">
              <h2>
                はじめる前に
                <span className="check-progress" aria-live="polite">
                  {Number(p.noPitch) + Number(p.noLeading)} / 2
                </span>
              </h2>
              <div className="checklist">
                <label>
                  <input
                    type="checkbox"
                    checked={p.noPitch}
                    onChange={(e) => toggle('noPitch', e.target.checked)}
                  />
                  <span>解決策を売り込まず、経験を聞きます</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={p.noLeading}
                    onChange={(e) => toggle('noLeading', e.target.checked)}
                  />
                  <span>回答を誘導せず、違う意見も聞きます</span>
                </label>
              </div>
              <Button type="submit" disabled={!canStart} className="start-button">
                面談をはじめる
                <Icon name="arrow" size={20} />
              </Button>
              <details className="invitation">
                <summary>
                  <Icon name="message" size={16} />
                  声かけの例を見る
                  <Icon name="chevron" size={15} />
                </summary>
                <p>
                  「普段のご経験について、{p.duration}
                  分ほどお話を伺えますか。何かを販売するためのお話ではありません。難しければ、遠慮なくおっしゃってください。」
                </p>
                <p>
                  相手の同意と、場所に応じて必要な許可を得てください。未成年者への直接調査は想定していません。
                </p>
              </details>
            </section>
          </div>
          <Practice onPractice={onPractice} disabled={!storageReady} />
        </aside>
      </form>
    </fieldset>
  );
}
